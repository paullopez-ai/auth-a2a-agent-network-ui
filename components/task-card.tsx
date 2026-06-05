"use client";

import { useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowDown01Icon,
  ArrowRight01Icon,
  ArrowUpRight01Icon,
} from "@hugeicons/core-free-icons";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { MessageThread } from "@/components/message-thread";
import { TaskStateBadge } from "@/components/task-state-badge";
import { cn } from "@/lib/utils";
import type { UiTask } from "@/lib/types";

const AGENT_LABEL: Record<UiTask["agent"], string> = {
  provider: "Provider",
  payer: "Payer",
};

// A single A2A task in the stream: state badge, agent origin, timestamp, and an
// expandable message thread. Links out to the full detail and (when the task is
// awaiting input) the human review panel.
export function TaskCard({ task }: { task: UiTask }) {
  const [expanded, setExpanded] = useState(false);
  const needsReview = task.state === "input-required";

  return (
    <Card size="sm">
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <TaskStateBadge state={task.state} />
          <Badge variant="outline">{AGENT_LABEL[task.agent]}</Badge>
          <code className="font-mono text-xs text-muted-foreground">
            {task.id}
          </code>
          <span className="ml-auto text-xs text-muted-foreground">
            {new Date(task.updatedAt).toLocaleTimeString()}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setExpanded((v) => !v)}
          >
            <HugeiconsIcon
              icon={expanded ? ArrowDown01Icon : ArrowRight01Icon}
              className="h-4 w-4"
            />
            {task.messages.length} message{task.messages.length === 1 ? "" : "s"}
          </Button>

          <Link
            href={`/tasks/${task.id}`}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            Detail
            <HugeiconsIcon icon={ArrowUpRight01Icon} className="h-4 w-4" />
          </Link>

          {needsReview ? (
            <Link
              href={`/review/${task.id}`}
              className={cn(buttonVariants({ variant: "default", size: "sm" }))}
            >
              Review
            </Link>
          ) : null}
        </div>

        {expanded ? (
          <>
            <Separator />
            <MessageThread messages={task.messages} />
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
