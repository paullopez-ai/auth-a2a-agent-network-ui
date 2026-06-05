"use client";

import { useEffect, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Activity01Icon, RefreshIcon } from "@hugeicons/core-free-icons";
import { AppNav } from "@/components/app-nav";
import { AgentStatusCard, type AgentStatusView } from "@/components/agent-status-card";
import { ScenarioLauncher } from "@/components/scenario-launcher";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useTaskStream } from "@/lib/sse-client";

const ACTIVE_STATES = new Set(["submitted", "working", "input-required"]);

// Network Dashboard: live status of both agents, active task count, and the
// scenario launcher. Agent health is polled every 5s; the task count is driven
// by the live SSE stream.
export default function DashboardPage() {
  const [agents, setAgents] = useState<AgentStatusView[]>([]);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const { tasks } = useTaskStream();

  const activeCount = tasks.filter((t) => ACTIVE_STATES.has(t.state)).length;

  useEffect(() => {
    let cancelled = false;

    const poll = async () => {
      try {
        const res = await fetch("/api/agents/status", { cache: "no-store" });
        const data = await res.json();
        if (!cancelled) {
          setAgents(data.agents ?? []);
          setCheckedAt(data.checkedAt ?? null);
        }
      } catch {
        // Network-level failure: keep the last known statuses; the cards still
        // render offline if the agents themselves were unreachable.
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    poll();
    const interval = setInterval(poll, 5000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  return (
    <div className="min-h-screen">
      <AppNav />
      <main className="mx-auto max-w-5xl space-y-8 px-6 py-8">
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-bold">Network Dashboard</h1>
          <p className="text-muted-foreground">
            Two agents negotiating prior-authorization decisions over the Google
            A2A protocol, in real time.
          </p>
        </div>

        <section className="grid gap-4 md:grid-cols-3">
          {(loading && agents.length === 0
            ? FALLBACK_AGENTS
            : agents
          ).map((agent) => (
            <AgentStatusCard key={agent.id} agent={agent} />
          ))}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HugeiconsIcon icon={Activity01Icon} className="h-5 w-5 text-muted-foreground" />
                Active Tasks
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-display text-4xl font-bold">{activeCount}</p>
              <p className="text-xs text-muted-foreground">
                submitted · working · input-required
              </p>
            </CardContent>
          </Card>
        </section>

        <ScenarioLauncher />

        {checkedAt ? (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <HugeiconsIcon icon={RefreshIcon} className="h-3 w-3" />
            Health checked {new Date(checkedAt).toLocaleTimeString()} · refreshes
            every 5s
          </p>
        ) : null}
      </main>
    </div>
  );
}

const FALLBACK_AGENTS: AgentStatusView[] = [
  { id: "provider", label: "Provider Agent", url: "http://localhost:4001", online: false },
  { id: "payer", label: "Payer Agent", url: "http://localhost:4002", online: false },
];
