import { HugeiconsIcon } from "@hugeicons/react";
import { AiBrain01Icon, UserIcon } from "@hugeicons/core-free-icons";
import { cn } from "@/lib/utils";
import type { UiMessage } from "@/lib/types";

// Visualizes one A2A task's message exchange. In A2A, the Provider speaks as
// `user` and the Payer responds as `agent`; we align and label accordingly.
export function MessageThread({ messages }: { messages: UiMessage[] }) {
  if (messages.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No messages exchanged yet on this task.
      </p>
    );
  }

  return (
    <ol className="space-y-3">
      {messages.map((message, index) => {
        const isAgent = message.role === "agent";
        return (
          <li
            key={message.messageId ?? index}
            className={cn("flex gap-3", isAgent ? "flex-row" : "flex-row-reverse")}
          >
            <div
              className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                isAgent ? "bg-primary/10 text-primary" : "bg-brand/10 text-brand"
              )}
            >
              <HugeiconsIcon
                icon={isAgent ? AiBrain01Icon : UserIcon}
                className="h-4 w-4"
              />
            </div>
            <div
              className={cn(
                "max-w-[80%] space-y-2 rounded-lg px-3 py-2",
                isAgent ? "bg-muted" : "bg-brand/5"
              )}
            >
              <p className="text-xs font-medium text-muted-foreground">
                {isAgent ? "Payer Agent" : "Provider Agent"}
              </p>
              {message.parts.map((part, partIndex) =>
                part.kind === "text" && part.text ? (
                  <p key={partIndex} className="text-sm whitespace-pre-wrap">
                    {part.text}
                  </p>
                ) : part.kind === "data" && part.data !== undefined ? (
                  <pre
                    key={partIndex}
                    className="overflow-x-auto rounded bg-background/60 p-2 font-mono text-xs"
                  >
                    {JSON.stringify(part.data, null, 2)}
                  </pre>
                ) : null
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
