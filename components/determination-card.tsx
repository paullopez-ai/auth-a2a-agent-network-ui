import { HugeiconsIcon } from "@hugeicons/react";
import {
  CheckmarkCircle02Icon,
  CancelCircleIcon,
  ShieldKeyIcon,
} from "@hugeicons/core-free-icons";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import type { UiDetermination } from "@/lib/types";

// Renders a Payer determination artifact: the outcome, confidence score, the
// rationale, the criteria met/failed breakdown, and the trust-boundary tier.
export function DeterminationCard({
  determination,
}: {
  determination: UiDetermination;
}) {
  const confidencePct =
    typeof determination.confidence === "number"
      ? Math.round(determination.confidence * 100)
      : null;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            Determination
            {determination.determination ? (
              <Badge
                className={cn(
                  isApproval(determination.determination)
                    ? "bg-green-500 text-white"
                    : undefined
                )}
                variant={
                  isApproval(determination.determination) ? undefined : "destructive"
                }
              >
                {determination.determination}
              </Badge>
            ) : null}
          </CardTitle>
          {determination.trustBoundary ? (
            <Badge variant="outline">
              <HugeiconsIcon icon={ShieldKeyIcon} className="h-3 w-3" />
              {determination.trustBoundary}
            </Badge>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {confidencePct !== null ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Confidence</span>
              <span className="font-mono font-medium">{confidencePct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full",
                  confidencePct >= 80
                    ? "bg-green-500"
                    : confidencePct >= 50
                      ? "bg-brand"
                      : "bg-destructive"
                )}
                style={{ width: `${confidencePct}%` }}
              />
            </div>
          </div>
        ) : null}

        {determination.rationale ? (
          <div className="space-y-1">
            <p className="text-sm font-medium">Rationale</p>
            <p className="text-sm text-muted-foreground whitespace-pre-wrap">
              {determination.rationale}
            </p>
          </div>
        ) : null}

        {determination.criteria && determination.criteria.length > 0 ? (
          <>
            <Separator />
            <div className="space-y-2">
              <p className="text-sm font-medium">Criteria Evaluated</p>
              <ul className="space-y-1.5">
                {determination.criteria.map((criterion, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm">
                    <HugeiconsIcon
                      icon={criterion.met ? CheckmarkCircle02Icon : CancelCircleIcon}
                      className={cn(
                        "mt-0.5 h-4 w-4 shrink-0",
                        criterion.met ? "text-green-500" : "text-destructive"
                      )}
                    />
                    <span>
                      {criterion.label}
                      {criterion.detail ? (
                        <span className="text-muted-foreground"> — {criterion.detail}</span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}

function isApproval(value: string): boolean {
  return /approv|grant|accept/i.test(value);
}
