"use client";

import { AnimatePresence, motion } from "framer-motion";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  WifiConnected01Icon,
  WifiDisconnected01Icon,
  AlertCircleIcon,
  InboxIcon,
} from "@hugeicons/core-free-icons";
import { ScrollArea } from "@/components/ui/scroll-area";
import { TaskCard } from "@/components/task-card";
import { cn } from "@/lib/utils";
import { useTaskStream } from "@/lib/sse-client";

// The live, SSE-driven list of A2A tasks. New tasks animate in/out via
// AnimatePresence. Stream and per-agent connection problems are shown inline so
// outages are never silent.
export function TaskStreamList() {
  const { tasks, status, agentErrors } = useTaskStream();
  const errors = Object.entries(agentErrors);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-sm">
        <HugeiconsIcon
          icon={status === "open" ? WifiConnected01Icon : WifiDisconnected01Icon}
          className={cn(
            "h-4 w-4",
            status === "open" ? "text-green-500" : "text-destructive"
          )}
        />
        <span className="text-muted-foreground">
          {status === "open"
            ? "Stream connected"
            : status === "connecting"
              ? "Connecting to relay…"
              : "Relay disconnected"}
        </span>
        <span className="ml-auto text-muted-foreground">{tasks.length} tasks</span>
      </div>

      {errors.length > 0 ? (
        <div className="space-y-1.5">
          {errors.map(([agent, message]) => (
            <p
              key={agent}
              className="flex items-start gap-2 text-sm text-destructive"
            >
              <HugeiconsIcon icon={AlertCircleIcon} className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                <span className="font-medium capitalize">{agent} Agent:</span>{" "}
                {message}
              </span>
            </p>
          ))}
        </div>
      ) : null}

      {tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed py-16 text-center">
          <HugeiconsIcon icon={InboxIcon} className="h-8 w-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            No tasks yet. Launch a scenario from the dashboard to see live A2A
            exchanges.
          </p>
        </div>
      ) : (
        <ScrollArea className="h-[calc(100vh-18rem)] pr-3">
          <ul className="space-y-3">
            <AnimatePresence initial={false}>
              {tasks.map((task) => (
                <motion.li
                  key={task.id}
                  layout
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  transition={{ duration: 0.2 }}
                >
                  <TaskCard task={task} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </ScrollArea>
      )}
    </div>
  );
}
