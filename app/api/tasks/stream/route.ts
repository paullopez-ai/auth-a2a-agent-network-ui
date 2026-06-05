import { AGENT_ENDPOINTS } from "@/lib/agent-client";
import { registeredTasks, registerTask } from "@/lib/task-registry";
import type { AgentId } from "@/lib/types";

// GET /api/tasks/stream
// Server-Sent Events relay. Instead of a global `/events` endpoint (which the
// A2A protocol does not provide), this relay polls each known task via
// `tasks/get` JSONRPC on the appropriate agent. Task IDs are seeded into the
// registry by the scenario launcher; payer task IDs are auto-discovered from
// provider task artifacts.

export const dynamic = "force-dynamic";

const POLL_INTERVAL_MS = 2000;
const HEARTBEAT_MS = 15000;

function sse(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

// Fetch a task by ID from the given agent via JSONRPC tasks/get.
async function fetchTask(
  agent: AgentId,
  taskId: string
): Promise<unknown | null> {
  const { url } = AGENT_ENDPOINTS[agent];
  try {
    const res = await fetch(`${url}/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tasks/get",
        params: { id: taskId, historyLength: 50 },
      }),
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { result?: unknown; error?: unknown };
    return json.result ?? null;
  } catch {
    return null;
  }
}

// Walk a provider task's artifacts to find a payerTaskId embedded by the
// Provider agent in its result artifact.
function extractPayerIds(
  task: unknown
): { payerTaskId: string; payerContextId?: string } | null {
  if (!task || typeof task !== "object") return null;
  const artifacts = (task as Record<string, unknown>).artifacts;
  if (!Array.isArray(artifacts)) return null;
  for (const artifact of artifacts) {
    const parts = (artifact as Record<string, unknown>)?.parts;
    if (!Array.isArray(parts)) continue;
    for (const part of parts) {
      const p = part as Record<string, unknown>;
      if (p.kind === "data" && p.data && typeof p.data === "object") {
        const d = p.data as Record<string, unknown>;
        if (typeof d.payerTaskId === "string") {
          return {
            payerTaskId: d.payerTaskId,
            payerContextId:
              typeof d.payerContextId === "string"
                ? d.payerContextId
                : undefined,
          };
        }
      }
    }
  }
  return null;
}

export async function GET(request: Request) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      let pollTimer: ReturnType<typeof setTimeout> | null = null;

      const enqueue = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
        }
      };

      const heartbeat = setInterval(() => enqueue(`: ping\n\n`), HEARTBEAT_MS);

      const cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        if (pollTimer) clearTimeout(pollTimer);
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };

      request.signal.addEventListener("abort", cleanup);

      const poll = async () => {
        if (closed || request.signal.aborted) return;

        const tasks = registeredTasks();

        for (const { taskId, agent } of tasks) {
          if (closed) break;
          const result = await fetchTask(agent, taskId);
          if (result) {
            enqueue(sse("task-update", { agent, task: result }));
            // Auto-discover payer task ID from provider task artifacts.
            if (agent === "provider") {
              const payer = extractPayerIds(result);
              if (payer) {
                registerTask(
                  payer.payerTaskId,
                  "payer",
                  payer.payerContextId
                );
              }
            }
          }
        }

        if (!closed) {
          pollTimer = setTimeout(() => void poll(), POLL_INTERVAL_MS);
        }
      };

      void poll();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
