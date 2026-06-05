"use client";

import { use } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { AppNav } from "@/components/app-nav";
import { MessageThread } from "@/components/message-thread";
import { DeterminationCard } from "@/components/determination-card";
import { TaskStateBadge } from "@/components/task-state-badge";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useTaskStream } from "@/lib/sse-client";

// Task Detail: full message thread + determination for a single task. The task
// is selected from the live SSE stream by id, so it updates as the negotiation
// progresses.
export default function TaskDetailPage({
  params,
}: {
  params: Promise<{ taskId: string }>;
}) {
  const { taskId } = use(params);
  const { tasks, status } = useTaskStream();
  const task = tasks.find((t) => t.id === taskId);

  return (
    <div className="min-h-screen">
      <AppNav />
      <main className="mx-auto max-w-3xl space-y-6 px-6 py-8">
        <Link
          href="/tasks"
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-2")}
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} className="h-4 w-4" />
          Back to Task Stream
        </Link>

        {!task ? (
          <Card>
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              {status === "open"
                ? `No task with id ${taskId} on the live stream yet. It may have completed before this session, or the scenario hasn't been launched.`
                : "Connecting to the task stream…"}
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <TaskStateBadge state={task.state} />
                <Badge variant="outline" className="capitalize">
                  {task.agent} Agent
                </Badge>
                {task.state === "input-required" ? (
                  <Link
                    href={`/review/${task.id}`}
                    className={cn(buttonVariants({ size: "sm" }), "ml-auto")}
                  >
                    Open Review Panel
                  </Link>
                ) : null}
              </div>
              <h1 className="font-display text-2xl font-bold break-all">
                Task {task.id}
              </h1>
              {task.contextId ? (
                <p className="font-mono text-xs text-muted-foreground">
                  context: {task.contextId}
                </p>
              ) : null}
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Message Thread</CardTitle>
              </CardHeader>
              <CardContent>
                <MessageThread messages={task.messages} />
              </CardContent>
            </Card>

            {task.determination ? (
              <DeterminationCard determination={task.determination} />
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}
