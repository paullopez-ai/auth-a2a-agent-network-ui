"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  PlayIcon,
  Loading03Icon,
  AlertCircleIcon,
  CheckmarkCircle02Icon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

const SCENARIOS = [
  { id: "1", label: "Scenario 1 — Clean Approval" },
  { id: "2", label: "Scenario 2 — Denial with Appeal" },
  { id: "3", label: "Scenario 3 — Human Review Intercept" },
];

const SCENARIO_LABELS: Record<string, string> = Object.fromEntries(
  SCENARIOS.map((s) => [s.id, s.label])
);

type Result =
  | { kind: "success"; message: string }
  | { kind: "error"; message: string };

// Dropdown + trigger button that launches a demo scenario server-side via
// POST /api/scenarios/[id]. Resulting task events arrive through the SSE stream.
export function ScenarioLauncher() {
  const router = useRouter();
  const [selected, setSelected] = useState<string | null>(null);
  const [launching, setLaunching] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  const launch = async () => {
    if (!selected) return;
    setLaunching(true);
    setResult(null);
    try {
      const res = await fetch(`/api/scenarios/${selected}`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        router.push("/tasks");
      } else {
        setResult({
          kind: "error",
          message: data.error ?? `Request failed (${res.status})`,
        });
      }
    } catch (err) {
      setResult({
        kind: "error",
        message: err instanceof Error ? err.message : "Network error",
      });
    } finally {
      setLaunching(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Scenario Launcher</CardTitle>
        <CardDescription>
          Trigger a pre-built A2A negotiation between the two agents.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row">
          <Select
            items={SCENARIO_LABELS}
            value={selected}
            onValueChange={(value) => setSelected(value as string | null)}
          >
            <SelectTrigger className="w-full sm:flex-1">
              <SelectValue placeholder="Choose a scenario…" />
            </SelectTrigger>
            <SelectContent>
              {SCENARIOS.map((scenario) => (
                <SelectItem key={scenario.id} value={scenario.id}>
                  {scenario.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button onClick={launch} disabled={!selected || launching}>
            {launching ? (
              <HugeiconsIcon icon={Loading03Icon} className="h-4 w-4 animate-spin" />
            ) : (
              <HugeiconsIcon icon={PlayIcon} className="h-4 w-4" />
            )}
            {launching ? "Launching…" : "Launch"}
          </Button>
        </div>

        {result ? (
          <p
            className={cn(
              "flex items-start gap-2 text-sm",
              result.kind === "error" ? "text-destructive" : "text-green-600 dark:text-green-500"
            )}
          >
            <HugeiconsIcon
              icon={result.kind === "error" ? AlertCircleIcon : CheckmarkCircle02Icon}
              className="mt-0.5 h-4 w-4 shrink-0"
            />
            <span>{result.message}</span>
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
