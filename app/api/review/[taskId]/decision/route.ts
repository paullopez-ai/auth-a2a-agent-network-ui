import { randomUUID } from "node:crypto";
import { AGENT_ENDPOINTS } from "@/lib/agent-client";

// POST /api/review/[taskId]/decision
// Receives a human reviewer's decision from the Human Review Panel and forwards
// it to the Payer Agent's A2A task continuation endpoint as a new message on the
// SAME task id. This resumes the interrupted HumanReviewNode in the Payer
// pipeline (Scenario 3).

type Decision = "approve" | "deny" | "request-more-info";

const DECISIONS: Decision[] = ["approve", "deny", "request-more-info"];

interface DecisionBody {
  decision?: Decision;
  note?: string;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  const { taskId } = await params;

  let body: DecisionBody;
  try {
    body = (await request.json()) as DecisionBody;
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.decision || !DECISIONS.includes(body.decision)) {
    return Response.json(
      { error: `decision must be one of: ${DECISIONS.join(", ")}` },
      { status: 400 }
    );
  }

  // A2A continuation: a `message/send` JSON-RPC call carrying the human decision
  // as a user message bound to the existing taskId.
  const text = body.note
    ? `Human review decision: ${body.decision}. Note: ${body.note}`
    : `Human review decision: ${body.decision}`;

  const rpc = {
    jsonrpc: "2.0",
    id: randomUUID(),
    method: "message/send",
    params: {
      message: {
        role: "user",
        kind: "message",
        messageId: randomUUID(),
        taskId,
        parts: [
          { kind: "text", text },
          {
            kind: "data",
            data: {
              type: "human-review-decision",
              decision: body.decision,
              note: body.note ?? null,
              reviewedAt: new Date().toISOString(),
            },
          },
        ],
      },
    },
  };

  try {
    const res = await fetch(AGENT_ENDPOINTS.payer.url + "/", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(rpc),
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });

    const payload = await res.json().catch(() => null);

    if (!res.ok) {
      return Response.json(
        { error: `Payer Agent responded ${res.status}`, detail: payload },
        { status: 502 }
      );
    }

    return Response.json({ ok: true, taskId, decision: body.decision, result: payload });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    const cause = (err as { cause?: { code?: string } }).cause;
    return Response.json(
      {
        error: `Could not reach Payer Agent at ${AGENT_ENDPOINTS.payer.url}: ${message}${
          cause?.code ? ` (${cause.code})` : ""
        }`,
      },
      { status: 502 }
    );
  }
}
