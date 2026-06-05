import { getAllAgentStatuses } from "@/lib/agent-client";

// GET /api/agents/status
// Polls both agents' Agent Card endpoints and returns their online/offline
// status. The dashboard hits this every 5s. Never cached — health is live.
export async function GET() {
  const agents = await getAllAgentStatuses();
  return Response.json(
    { agents, checkedAt: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } }
  );
}
