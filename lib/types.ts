// Shared UI-side types for the A2A agent network.
//
// These mirror the wire shapes produced by the two A2A agents (Provider on
// 4001, Payer on 4002) but are intentionally permissive: the UI never owns the
// protocol contract, it only renders whatever the agents stream. `normalizeTask`
// collapses the raw A2A Task object into the flat shape the screens consume.

export type AgentId = "provider" | "payer";

// The five A2A task lifecycle states. `unknown` is a UI-only fallback for
// anything the agents send that we don't recognise.
export type TaskState =
  | "submitted"
  | "working"
  | "input-required"
  | "completed"
  | "failed"
  | "unknown";

export const TASK_STATES: TaskState[] = [
  "submitted",
  "working",
  "input-required",
  "completed",
  "failed",
];

export interface UiMessagePart {
  kind: "text" | "data";
  text?: string;
  data?: unknown;
}

export interface UiMessage {
  role: "user" | "agent" | string;
  parts: UiMessagePart[];
  messageId?: string;
}

// The structured artifact a Payer determination carries: confidence, rationale,
// the criteria it evaluated, and the trust-boundary classification.
export interface UiDetermination {
  determination?: string;
  rationale?: string;
  confidence?: number;
  trustBoundary?: string;
  criteria?: UiCriterion[];
  raw?: unknown;
}

export interface UiCriterion {
  label: string;
  met: boolean;
  detail?: string;
}

export interface UiTask {
  id: string;
  agent: AgentId;
  state: TaskState;
  contextId?: string;
  updatedAt: number;
  messages: UiMessage[];
  determination?: UiDetermination;
}

// The events our SSE relay (`/api/tasks/stream`) forwards to the browser.
export type TaskStreamEvent =
  | { type: "task-update"; agent: AgentId; task: unknown }
  | { type: "connection-error"; agent: AgentId; message: string }
  | { type: "connection-open"; agent: AgentId };

function asString(v: unknown): string | undefined {
  return typeof v === "string" ? v : undefined;
}

function coerceState(v: unknown): TaskState {
  return TASK_STATES.includes(v as TaskState) ? (v as TaskState) : "unknown";
}

function normalizeMessages(raw: unknown): UiMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((m) => {
    const msg = (m ?? {}) as Record<string, unknown>;
    const parts = Array.isArray(msg.parts) ? msg.parts : [];
    return {
      role: asString(msg.role) ?? "agent",
      messageId: asString(msg.messageId),
      parts: parts.map((p) => {
        const part = (p ?? {}) as Record<string, unknown>;
        return {
          kind: part.kind === "data" ? "data" : "text",
          text: asString(part.text),
          data: part.data,
        } satisfies UiMessagePart;
      }),
    } satisfies UiMessage;
  });
}

function normalizeCriteria(raw: unknown): UiCriterion[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw.map((c, i) => {
    if (typeof c === "string") return { label: c, met: true };
    const crit = (c ?? {}) as Record<string, unknown>;
    return {
      label: asString(crit.label) ?? asString(crit.name) ?? `Criterion ${i + 1}`,
      met: Boolean(crit.met ?? crit.passed ?? crit.satisfied),
      detail: asString(crit.detail) ?? asString(crit.reason),
    } satisfies UiCriterion;
  });
}

// Pull a determination artifact out of an A2A task's `artifacts` array. The
// Payer agent attaches its structured determination as a data part.
function extractDetermination(task: Record<string, unknown>): UiDetermination | undefined {
  const artifacts = Array.isArray(task.artifacts) ? task.artifacts : [];
  for (const artifact of artifacts) {
    const parts = Array.isArray((artifact as Record<string, unknown>)?.parts)
      ? ((artifact as Record<string, unknown>).parts as unknown[])
      : [];
    for (const part of parts) {
      const p = (part ?? {}) as Record<string, unknown>;
      if (p.kind === "data" && p.data && typeof p.data === "object") {
        const data = p.data as Record<string, unknown>;
        const confidence =
          typeof data.confidence === "number" ? data.confidence : undefined;
        return {
          determination: asString(data.determination) ?? asString(data.decision),
          rationale: asString(data.rationale),
          confidence,
          trustBoundary:
            asString(data.trustBoundary) ??
            asString(data.trust_boundary) ??
            asString(data.classification),
          criteria:
            normalizeCriteria(data.criteria) ??
            normalizeCriteria(data.criteria_evaluated),
          raw: data,
        } satisfies UiDetermination;
      }
    }
  }
  return undefined;
}

// Collapse a raw A2A Task (as streamed by an agent) into a flat `UiTask`.
export function normalizeTask(agent: AgentId, raw: unknown): UiTask | null {
  if (!raw || typeof raw !== "object") return null;
  const task = raw as Record<string, unknown>;

  const id =
    asString(task.id) ??
    asString(task.taskId) ??
    asString((task.status as Record<string, unknown>)?.taskId);
  if (!id) return null;

  const status = (task.status ?? {}) as Record<string, unknown>;
  const state = coerceState(status.state ?? task.state);
  const timestamp = asString(status.timestamp);

  return {
    id,
    agent,
    state,
    contextId: asString(task.contextId),
    updatedAt: timestamp ? Date.parse(timestamp) || Date.now() : Date.now(),
    messages: normalizeMessages(task.history),
    determination: extractDetermination(task),
  };
}
