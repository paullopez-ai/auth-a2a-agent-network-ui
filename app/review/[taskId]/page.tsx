"use client";

import { use } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { AppNav } from "@/components/app-nav";
import { HumanReviewPanel } from "@/components/human-review-panel";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useTaskStream } from "@/lib/sse-client";

// Human Review Panel screen (Scenario 3). Surfaces the task the Payer pipeline
// intercepted at the HumanReviewNode. The task is pulled from the live stream so
// the reviewer always sees the latest state before deciding.
export default function ReviewPage({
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

        <div className="space-y-2">
          <h1 className="font-display text-2xl font-bold">Human Review</h1>
          <p className="text-muted-foreground">
            HumanReviewNode interrupt-before gate for ambiguous determinations
            (confidence 0.5–0.8).
          </p>
        </div>

        {task ? (
          <HumanReviewPanel task={task} />
        ) : (
          <Card>
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              {status === "open"
                ? `No task with id ${taskId} awaiting review on the live stream yet. Launch Scenario 3 to trigger the HumanReviewNode intercept.`
                : "Connecting to the task stream…"}
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
