// Server-side fetch helpers for the two A2A agents.
//
// Both agents publish an Agent Card at `/.well-known/agent-card.json`. We treat
// a reachable, parseable card as "online". These helpers run only inside Route
// Handlers — never import them into a Client Component.

import type { AgentId } from "@/lib/types";

interface AgentEndpoint {
  label: string;
  url: string;
}

// Base URLs are configurable via env so the same UI can point at localhost in
// the Demo track or at ALB DNS names in the Hyperscaler (AWS) track.
export const AGENT_ENDPOINTS: Record<AgentId, AgentEndpoint> = {
  provider: {
    label: "Provider Agent",
    url: process.env.PROVIDER_AGENT_URL ?? "http://localhost:4001",
  },
  payer: {
    label: "Payer Agent",
    url: process.env.PAYER_AGENT_URL ?? "http://localhost:4002",
  },
};

export interface AgentStatus {
  id: AgentId;
  label: string;
  url: string;
  online: boolean;
  name?: string;
  version?: string;
  description?: string;
  error?: string;
}

const HEALTH_TIMEOUT_MS = 4000;

// Fetch and parse one agent's Agent Card. Any network error, timeout, non-2xx
// response, or invalid JSON is surfaced as `online: false` with the real error
// message — we never fabricate a healthy status.
export async function getAgentStatus(id: AgentId): Promise<AgentStatus> {
  const { label, url } = AGENT_ENDPOINTS[id];
  const base: AgentStatus = { id, label, url, online: false };

  try {
    const res = await fetch(`${url}/.well-known/agent-card.json`, {
      signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
      cache: "no-store",
      headers: { accept: "application/json" },
    });

    if (!res.ok) {
      return { ...base, error: `Agent card responded ${res.status}` };
    }

    const card = (await res.json()) as Record<string, unknown>;
    return {
      ...base,
      online: true,
      name: typeof card.name === "string" ? card.name : undefined,
      version: typeof card.version === "string" ? card.version : undefined,
      description:
        typeof card.description === "string" ? card.description : undefined,
    };
  } catch (err) {
    return { ...base, error: describeFetchError(err) };
  }
}

export async function getAllAgentStatuses(): Promise<AgentStatus[]> {
  return Promise.all([getAgentStatus("provider"), getAgentStatus("payer")]);
}

function describeFetchError(err: unknown): string {
  if (err instanceof DOMException && err.name === "TimeoutError") {
    return "Connection timed out — agent not reachable";
  }
  if (err instanceof Error) {
    // Node fetch wraps ECONNREFUSED in a generic "fetch failed"; expose the cause.
    const cause = (err as { cause?: { code?: string } }).cause;
    if (cause?.code) return `${err.message} (${cause.code})`;
    return err.message;
  }
  return "Unknown connection error";
}
