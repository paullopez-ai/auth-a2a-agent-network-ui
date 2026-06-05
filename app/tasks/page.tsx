import { AppNav } from "@/components/app-nav";
import { TaskStreamList } from "@/components/task-stream-list";

// Task Stream: the live, scrollable list of every A2A task across both agents.
export default function TasksPage() {
  return (
    <div className="min-h-screen">
      <AppNav />
      <main className="mx-auto max-w-5xl space-y-6 px-6 py-8">
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-bold">Task Stream</h1>
          <p className="text-muted-foreground">
            Every A2A task, streamed live from both agents. Expand a task to see
            the message exchange.
          </p>
        </div>
        <TaskStreamList />
      </main>
    </div>
  );
}
