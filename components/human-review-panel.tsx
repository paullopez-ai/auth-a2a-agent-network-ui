"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  CheckmarkCircle02Icon,
  CancelCircleIcon,
  HelpCircleIcon,
  Loading03Icon,
  AlertCircleIcon,
  ShieldKeyIcon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { MessageThread } from "@/components/message-thread";
import { cn } from "@/lib/utils";
import type { UiTask } from "@/lib/types";

type Decision = "approve" | "deny" | "request-more-info";

type Submission =
  | { kind: "success"; message: string }
  | { kind: "error"; message: string };

// The HumanReviewNode intercept panel (Scenario 3). Surfaces the ambiguous
// request + rationale + confidence and sends Approve / Deny / Request More Info
// back to the Payer Agent's A2A continuation endpoint.
export function HumanReviewPanel({ task }: { task: UiTask }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [pending, setPending] = useState<Decision | null>(null);
  const [submission, setSubmission] = useState<Submission | null>(null);

  const determination = task.determination;
  const confidencePct =
    typeof determination?.confidence === "number"
      ? Math.round(determination.confidence * 100)
      : null;

  const submit = async (decision: Decision) => {
    setPending(decision);
    setSubmission(null);
    try {
      const res = await fetch(`/api/review/${task.id}/decision`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision, note: note.trim() || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setSubmission({
          kind: "success",
          message: `Decision "${decision}" sent to the Payer Agent. The pipeline will resume.`,
        });
        // Give the agent a moment, then return to the live stream.
        setTimeout(() => router.push("/tasks"), 1500);
      } else {
        setSubmission({
          kind: "error",
          message: data.error ?? `Request failed (${res.status})`,
        });
      }
    } catch (err) {
      setSubmission({
        kind: "error",
        message: err instanceof Error ? err.message : "Network error",
      });
    } finally {
      setPending(null);
    }
  };

  const busy = pending !== null;

  return (
    <Card className="border-brand/40 ring-brand/20">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <HugeiconsIcon icon={ShieldKeyIcon} className="h-5 w-5 text-brand" />
            Human Review Required
          </CardTitle>
          {confidencePct !== null ? (
            <Badge variant="outline">Confidence {confidencePct}%</Badge>
          ) : null}
        </div>
        <CardDescription>
          The Payer pipeline intercepted this determination at the HumanReviewNode
          trust boundary. It cannot proceed without your decision.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {determination?.rationale ? (
          <div className="space-y-1">
            <p className="text-sm font-medium">Payer Rationale</p>
            <p className="text-sm text-muted-foreground whitespace-pre-wrap">
              {determination.rationale}
            </p>
          </div>
        ) : null}

        <div className="space-y-1">
          <p className="text-sm font-medium">Request Thread</p>
          <MessageThread messages={task.messages} />
        </div>

        <Separator />

        <div className="space-y-2">
          <Label htmlFor="review-note">Note (optional)</Label>
          <Textarea
            id="review-note"
            placeholder="Add context for your decision — required when requesting more info."
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={3}
            disabled={busy}
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={() => submit("approve")} disabled={busy}>
            <HugeiconsIcon
              icon={pending === "approve" ? Loading03Icon : CheckmarkCircle02Icon}
              className={cn("h-4 w-4", pending === "approve" && "animate-spin")}
            />
            Approve
          </Button>
          <Button variant="destructive" onClick={() => submit("deny")} disabled={busy}>
            <HugeiconsIcon
              icon={pending === "deny" ? Loading03Icon : CancelCircleIcon}
              className={cn("h-4 w-4", pending === "deny" && "animate-spin")}
            />
            Deny
          </Button>
          <Button
            variant="outline"
            onClick={() => submit("request-more-info")}
            disabled={busy}
          >
            <HugeiconsIcon
              icon={pending === "request-more-info" ? Loading03Icon : HelpCircleIcon}
              className={cn("h-4 w-4", pending === "request-more-info" && "animate-spin")}
            />
            Request More Info
          </Button>
        </div>

        {submission ? (
          <p
            className={cn(
              "flex items-start gap-2 text-sm",
              submission.kind === "error"
                ? "text-destructive"
                : "text-green-600 dark:text-green-500"
            )}
          >
            <HugeiconsIcon
              icon={submission.kind === "error" ? AlertCircleIcon : CheckmarkCircle02Icon}
              className="mt-0.5 h-4 w-4 shrink-0"
            />
            <span>{submission.message}</span>
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
