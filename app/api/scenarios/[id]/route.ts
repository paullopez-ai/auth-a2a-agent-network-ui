import { randomUUID } from "node:crypto";
import { AGENT_ENDPOINTS } from "@/lib/agent-client";
import { registerTask } from "@/lib/task-registry";

// POST /api/scenarios/[id]
// Triggers a demo scenario by calling the Provider Agent's message/stream
// endpoint directly. Reads SSE events until we have the provider task ID,
// then aborts the upstream connection and returns 202. The task-registry now
// holds the ID; the SSE relay polls it via tasks/get.

interface ScenarioConfig {
  name: string;
  requestId: string;
  patientRef: string;
  cptCode: string;
  cptDescription: string;
  icd10Code: string;
  icd10Description: string;
  planType: string;
  payerProfile: string;
  clinicalNotes: string;
  documents: Array<{ kind: string; title: string; content: string }>;
  scenarioId: string;
}

const SCENARIOS: Record<string, ScenarioConfig> = {
  "1": {
    name: "Clean Approval",
    requestId: "req-s1-officevisit",
    patientRef: "synthetic-patient-001",
    cptCode: "99213",
    cptDescription: "Office/outpatient visit, established patient",
    icd10Code: "J06.9",
    icd10Description: "Acute upper respiratory infection, unspecified",
    planType: "commercial",
    payerProfile: "commercial-default",
    clinicalNotes:
      "Established patient presenting with URI symptoms. Exam and plan documented.",
    documents: [
      {
        kind: "office-note",
        title: "Office Visit Note",
        content:
          "Complete encounter note with history, exam, assessment, and plan.",
      },
    ],
    scenarioId: "scenario-1-clean-approval",
  },
  "2": {
    name: "Denial with Appeal",
    requestId: "req-s2-knee",
    patientRef: "synthetic-patient-002",
    cptCode: "27447",
    cptDescription: "Total knee arthroplasty",
    icd10Code: "M17.11",
    icd10Description: "Unilateral primary osteoarthritis, right knee",
    planType: "medicare-advantage",
    payerProfile: "ma-default",
    clinicalNotes:
      "Severe right knee osteoarthritis with functional impairment limiting ADLs.",
    documents: [
      {
        kind: "office-note",
        title: "Orthopedic Office Note",
        content: "Functional impairment documented; candidate for arthroplasty.",
      },
      {
        kind: "imaging-report",
        title: "Knee Radiograph",
        content: "Kellgren-Lawrence grade 4 osteoarthritis, bone-on-bone.",
      },
    ],
    scenarioId: "scenario-2-denial-appeal",
  },
  "3": {
    name: "Human Review Intercept",
    requestId: "req-s3-egd",
    patientRef: "synthetic-patient-003",
    cptCode: "43239",
    cptDescription: "Upper GI endoscopy with biopsy",
    icd10Code: "K21.0",
    icd10Description:
      "Gastro-esophageal reflux disease with esophagitis",
    planType: "commercial",
    payerProfile: "commercial-default",
    clinicalNotes:
      "Reflux symptoms; documentation ambiguous on duration of prior PPI therapy.",
    documents: [
      {
        kind: "office-note",
        title: "GI Office Note",
        content:
          "Persistent reflux. PPI trial mentioned but duration not clearly stated.",
      },
    ],
    scenarioId: "scenario-3-human-review",
  },
};

// Parse SSE data lines and return the JSON payload, or null.
function parseSseLine(raw: string): unknown | null {
  const dataLines = raw
    .split("\n")
    .filter((l) => l.startsWith("data:"))
    .map((l) => l.slice(5).trimStart());
  if (!dataLines.length) return null;
  try {
    return JSON.parse(dataLines.join("\n"));
  } catch {
    return null;
  }
}

// Read the upstream SSE body and return the provider task ID as soon as we see
// the first `kind: "task"` event. Stops reading after that (the task registry
// + polling handles the rest).
async function readProviderTaskId(
  body: ReadableStream<Uint8Array>,
  abortController: AbortController
): Promise<{ taskId: string; contextId?: string } | null> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let boundary: number;
      while ((boundary = buffer.indexOf("\n\n")) !== -1) {
        const rawEvent = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);

        const envelope = parseSseLine(rawEvent) as {
          result?: { kind?: string; id?: string; contextId?: string };
        } | null;

        if (envelope?.result?.kind === "task" && envelope.result.id) {
          abortController.abort(); // stop reading; polling takes over
          return {
            taskId: envelope.result.id,
            contextId: envelope.result.contextId,
          };
        }
      }
    }
  } catch {
    // AbortError from abortController.abort() is expected.
  } finally {
    reader.releaseLock();
  }
  return null;
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const scenario = SCENARIOS[id];

  if (!scenario) {
    return Response.json(
      { error: `Unknown scenario id "${id}". Valid ids are 1, 2, 3.` },
      { status: 400 }
    );
  }

  const { url } = AGENT_ENDPOINTS.provider;

  const message = {
    kind: "message",
    role: "user",
    messageId: randomUUID(),
    parts: [
      { kind: "text", text: `Authorize CPT ${scenario.cptCode}` },
      {
        kind: "data",
        data: {
          kind: "auth-request",
          request: {
            requestId: scenario.requestId,
            patientRef: scenario.patientRef,
            cptCode: scenario.cptCode,
            cptDescription: scenario.cptDescription,
            icd10Code: scenario.icd10Code,
            icd10Description: scenario.icd10Description,
            planType: scenario.planType,
            payerProfile: scenario.payerProfile,
            clinicalNotes: scenario.clinicalNotes,
            documents: scenario.documents,
            scenarioId: scenario.scenarioId,
          },
        },
      },
    ],
  };

  const abortController = new AbortController();
  // Safety timeout: abort if we haven't got a task ID within 10s.
  const safetyTimer = setTimeout(() => abortController.abort(), 10_000);

  try {
    const res = await fetch(`${url}/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "message/stream",
        params: { message },
      }),
      signal: abortController.signal,
      cache: "no-store",
    });

    clearTimeout(safetyTimer);

    if (!res.ok || !res.body) {
      return Response.json(
        { error: `Provider Agent responded ${res.status}` },
        { status: 502 }
      );
    }

    const result = await readProviderTaskId(res.body, abortController);
    clearTimeout(safetyTimer);

    if (!result) {
      return Response.json(
        { error: "Provider Agent did not return a task ID." },
        { status: 502 }
      );
    }

    registerTask(result.taskId, "provider", result.contextId);

    return Response.json(
      {
        ok: true,
        scenario: scenario.name,
        providerTaskId: result.taskId,
        message: `Scenario ${id} (${scenario.name}) launched. Watch the Task Stream.`,
      },
      { status: 202 }
    );
  } catch (err) {
    clearTimeout(safetyTimer);
    const msg = err instanceof Error ? err.message : "Unknown error";
    return Response.json(
      { error: `Failed to launch scenario: ${msg}` },
      { status: 502 }
    );
  }
}
