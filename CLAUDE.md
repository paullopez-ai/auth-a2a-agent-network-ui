@AGENTS.md

# CLAUDE.md — auth-a2a-agent-network-ui

## Project Identity
Next.js Review UI for the auth-a2a-agent-network Track 3 demo.
Visualizes A2A agent communication in real time and surfaces the
HumanReviewNode intercept panel for Scenario 3.

## Bootstrap Origin
Scaffolded with Paul's /bootstrap command. The following files are from the
bootstrap and must NOT be modified or regenerated under any circumstances:
- components/theme-provider.tsx
- components/theme-toggle.tsx
- lib/utils.ts
- app/globals.css (add new tokens below the existing base layer only)

## Stack (pre-installed by bootstrap — do not reinstall or override)
- Next.js 16+ (App Router, TypeScript, Tailwind v4, Turbopack)
- shadcn/ui base-vega; 14 components available: alert, alert-dialog, badge,
  button, card, combobox, dropdown-menu, field, input, label, scroll-area,
  select, separator, textarea
- @hugeicons/react: use HugeiconsIcon wrapper for ALL icons
- Framer Motion: use AnimatePresence for task list enter/exit transitions
- next-themes: ThemeProvider already wired in layout.tsx
- OKLCH tokens: --brand (amber), --primary (blue), full semantic system

## Component Rules (non-negotiable)
- ALL icon usage: <HugeiconsIcon icon={XxxIcon} className="h-4 w-4" />
- NEVER import from lucide-react
- Use cn() from lib/utils for all conditional className merging
- Card / CardHeader / CardContent for all panel containers
- Badge variants for A2A task states:
    submitted   → variant="default"
    working     → variant="secondary"
    input-req   → variant="outline"
    completed   → className="bg-green-500 text-white"
    failed      → variant="destructive"
- No <form> HTML elements anywhere; use onClick / onChange handlers
- Framer Motion AnimatePresence for task card enter/exit in the stream list

## Screens
app/page.tsx                   — Network Dashboard (both agents status + scenario launcher)
app/tasks/page.tsx             — Task Stream (SSE-driven live list)
app/tasks/[taskId]/page.tsx    — Task Detail (full message thread + determination)
app/review/[taskId]/page.tsx   — Human Review Panel (HumanReviewNode intercept)

## API Routes
GET  app/api/agents/status/route.ts              — poll both agent health endpoints
POST app/api/scenarios/[id]/route.ts             — trigger scenario server-side
GET  app/api/tasks/stream/route.ts               — SSE relay from both agents
POST app/api/review/[taskId]/decision/route.ts   — send human decision to Payer

## Data Flow
- SSE relay forwards events from both agents via /api/tasks/stream
- lib/sse-client.ts provides useTaskStream() React hook
- Agent status polled every 5s via /api/agents/status
- Human review decision POSTed to /api/review/[taskId]/decision which calls
  Payer Agent's A2A task continuation endpoint
- Do not mock agent connections; show real connection errors clearly

## Active Work
[x] agent-status-card.tsx + scenario-launcher.tsx
[x] app/page.tsx Network Dashboard
[x] task-card.tsx + task-stream-list.tsx
[x] app/tasks/page.tsx Task Stream
[x] message-thread.tsx + determination-card.tsx
[x] app/tasks/[taskId]/page.tsx Task Detail
[x] human-review-panel.tsx
[x] app/review/[taskId]/page.tsx Human Review
[x] All four API routes
[x] lib/agent-client.ts + lib/sse-client.ts
[x] lib/types.ts (UiTask normalization) + task-state-badge.tsx + app-nav.tsx (additive helpers)

## Notes
- Build verified: `next build` green, `tsc --noEmit` clean, eslint clean on app/components/lib.
- Bootstrap-required native fix: this repo was bootstrapped on macOS, so the
  linux native binaries for lightningcss and @tailwindcss/oxide had to be
  installed to build on linux-x64-gnu.
