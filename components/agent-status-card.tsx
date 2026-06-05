"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import {
  ServerStack01Icon,
  CheckmarkCircle02Icon,
  AlertCircleIcon,
} from "@hugeicons/core-free-icons";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface AgentStatusView {
  id: "provider" | "payer";
  label: string;
  url: string;
  online: boolean;
  name?: string;
  version?: string;
  error?: string;
}

// One agent's live health, shown on the Network Dashboard. Online/offline is a
// real reachability check — when offline we surface the actual connection error.
export function AgentStatusCard({ agent }: { agent: AgentStatusView }) {
  return (
    <Card className={cn(agent.online ? "ring-foreground/10" : "ring-destructive/30")}>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <HugeiconsIcon icon={ServerStack01Icon} className="h-5 w-5 text-muted-foreground" />
            {agent.label}
          </CardTitle>
          {agent.online ? (
            <Badge className="bg-green-500 text-white">
              <HugeiconsIcon icon={CheckmarkCircle02Icon} className="h-3 w-3" />
              Online
            </Badge>
          ) : (
            <Badge variant="destructive">
              <HugeiconsIcon icon={AlertCircleIcon} className="h-3 w-3" />
              Offline
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-1.5">
        <p className="font-mono text-xs text-muted-foreground">{agent.url}</p>
        {agent.online ? (
          <p className="text-sm">
            {agent.name ?? "Agent Card resolved"}
            {agent.version ? (
              <span className="text-muted-foreground"> · v{agent.version}</span>
            ) : null}
          </p>
        ) : (
          <p className="text-sm text-destructive">
            {agent.error ?? "Not reachable"}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
