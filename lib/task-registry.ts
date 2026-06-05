// Server-side in-memory registry of A2A task IDs discovered by the scenario
// launcher. Lives for the lifetime of the Next.js process; route handlers in
// the same process share this module singleton.

import type { AgentId } from "./types";

export interface RegistryEntry {
  taskId: string;
  agent: AgentId;
  contextId?: string;
}

const MAX_TASKS = 100;
const registry = new Map<string, RegistryEntry>();

export function registerTask(
  taskId: string,
  agent: AgentId,
  contextId?: string
): void {
  if (registry.has(taskId)) return;
  if (registry.size >= MAX_TASKS) {
    const firstKey = registry.keys().next().value;
    if (firstKey) registry.delete(firstKey);
  }
  registry.set(taskId, { taskId, agent, contextId });
}

export function registeredTasks(): RegistryEntry[] {
  return Array.from(registry.values());
}
