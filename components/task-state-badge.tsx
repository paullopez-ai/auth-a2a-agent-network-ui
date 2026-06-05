import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { TaskState } from "@/lib/types";

// Single source of truth for the non-negotiable A2A task-state badge mapping
// (CLAUDE.md § Component Rules). Every screen renders task states through here.
const STATE_LABELS: Record<TaskState, string> = {
  submitted: "Submitted",
  working: "Working",
  "input-required": "Input Required",
  completed: "Completed",
  failed: "Failed",
  unknown: "Unknown",
};

export function TaskStateBadge({
  state,
  className,
}: {
  state: TaskState;
  className?: string;
}) {
  const label = STATE_LABELS[state];

  switch (state) {
    case "submitted":
      return <Badge variant="default" className={className}>{label}</Badge>;
    case "working":
      return <Badge variant="secondary" className={className}>{label}</Badge>;
    case "input-required":
      return <Badge variant="outline" className={className}>{label}</Badge>;
    case "completed":
      return (
        <Badge className={cn("bg-green-500 text-white", className)}>{label}</Badge>
      );
    case "failed":
      return <Badge variant="destructive" className={className}>{label}</Badge>;
    default:
      return <Badge variant="ghost" className={className}>{label}</Badge>;
  }
}
