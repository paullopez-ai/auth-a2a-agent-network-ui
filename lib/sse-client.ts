"use client";

// useTaskStream() — the React hook every live screen subscribes to.
//
// It opens a single EventSource against `/api/tasks/stream` (the server-side
// relay that fans in events from both agents) and keeps a normalized, de-duped
// map of tasks keyed by task id. Connection problems with either agent are kept
// in `agentErrors` so the UI can show real failures instead of silently stalling.

import { useEffect, useRef, useState } from "react";
import {
  normalizeTask,
  type AgentId,
  type UiTask,
} from "@/lib/types";

export type StreamStatus = "connecting" | "open" | "error";

export interface TaskStream {
  tasks: UiTask[];
  status: StreamStatus;
  agentErrors: Partial<Record<AgentId, string>>;
  clear: () => void;
}

export function useTaskStream(): TaskStream {
  const [tasks, setTasks] = useState<Map<string, UiTask>>(() => new Map());
  const [status, setStatus] = useState<StreamStatus>("connecting");
  const [agentErrors, setAgentErrors] = useState<
    Partial<Record<AgentId, string>>
  >({});
  const sourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    const source = new EventSource("/api/tasks/stream");
    sourceRef.current = source;

    source.onopen = () => setStatus("open");
    source.onerror = () => setStatus("error");

    source.addEventListener("task-update", (event) => {
      try {
        const { agent, task } = JSON.parse((event as MessageEvent).data) as {
          agent: AgentId;
          task: unknown;
        };
        const normalized = normalizeTask(agent, task);
        if (!normalized) return;
        setTasks((prev) => {
          const next = new Map(prev);
          next.set(normalized.id, normalized);
          return next;
        });
        // A fresh task event clears any prior error for that agent.
        setAgentErrors((prev) => {
          if (!prev[agent]) return prev;
          const next = { ...prev };
          delete next[agent];
          return next;
        });
      } catch {
        // Ignore malformed frames rather than tearing down the stream.
      }
    });

    source.addEventListener("connection-open", (event) => {
      try {
        const { agent } = JSON.parse((event as MessageEvent).data) as {
          agent: AgentId;
        };
        setAgentErrors((prev) => {
          if (!prev[agent]) return prev;
          const next = { ...prev };
          delete next[agent];
          return next;
        });
      } catch {
        /* ignore */
      }
    });

    source.addEventListener("connection-error", (event) => {
      try {
        const { agent, message } = JSON.parse(
          (event as MessageEvent).data
        ) as { agent: AgentId; message: string };
        setAgentErrors((prev) => ({ ...prev, [agent]: message }));
      } catch {
        /* ignore */
      }
    });

    return () => {
      source.close();
      sourceRef.current = null;
    };
  }, []);

  return {
    tasks: [...tasks.values()].sort((a, b) => b.updatedAt - a.updatedAt),
    status,
    agentErrors,
    clear: () => setTasks(new Map()),
  };
}
