# Claude Code Directing Prompt
# auth-a2a-agent-network-ui — UI Companion Session

## Pre-conditions (complete these BEFORE opening Claude Code)

1. Run bootstrap in ~/MyNewSoftware:
   /bootstrap auth-a2a-agent-network-ui

2. Drop this file AND the PRD into the bootstrapped folder:
   ~/MyNewSoftware/auth-a2a-agent-network-ui/auth-a2a-agent-network-prd.md

3. Confirm both agents are accessible in the sibling repo:
   ~/MyNewSoftware/auth-a2a-agent-network/ (Provider on port 4001, Payer on port 4002)

4. Open Claude Code in ~/MyNewSoftware/auth-a2a-agent-network-ui
   with --dangerously-skip-permissions

---

## Paste this prompt to Claude Code at session open:

---

This folder (`auth-a2a-agent-network-ui`) is the Next.js UI companion for
`auth-a2a-agent-network`. It has already been scaffolded with Paul's
`/bootstrap` command. The following bootstrap-provided files must NOT be
modified or regenerated under any circumstances:
- `components/theme-provider.tsx`
- `components/theme-toggle.tsx`
- `lib/utils.ts`
- `app/globals.css` (you may add new tokens below the existing base layer only)

The core application (`auth-a2a-agent-network`) is a separate repo at
`~/MyNewSoftware/auth-a2a-agent-network`. It contains two independent A2A
agent servers: the Provider Agent (port 4001) and the Payer Agent (port 4002).
Do NOT scaffold, create, or modify anything in that repo from this session.
Do NOT generate any A2A server code, LangGraph pipeline code, agent card
definitions, TypeScript agent node files, or scenario scripts here. The only
connection to the core repo is via fetch calls and SSE subscriptions to the
running agent endpoints.

**Your first task is to create `CLAUDE.md` in this folder** using the exact
content from Section 7.2 of the PRD file `auth-a2a-agent-network-prd.md`.
Write the file now and confirm it exists before proceeding to any component code.

Once `CLAUDE.md` is confirmed, build the UI companion following this order:

1. **Repo structure:** Section 6.2 — the exact file and folder layout to create
2. **Component rules and stack constraints:** Section 7.2 (the CLAUDE.md you
   just created) — these are non-negotiable for every component written
3. **Screens and API routes:** Section 4, Track 3 section — four screens and
   four API routes as specified below
4. **README context:** Sections 8.2 and 8.3 — what the UI is doing and why,
   for the README update

**Four screens to build (from Section 6.2):**
- `app/page.tsx` — Network Dashboard: live status of both agents (online/offline
  badges), active task count, and a scenario launcher dropdown to trigger any
  of the three pre-built scenarios. Updates via SSE relay.
- `app/tasks/page.tsx` — Task Stream: scrollable SSE-driven list of all A2A
  tasks with status badges, timestamps, and expandable message threads showing
  each A2A exchange.
- `app/tasks/[taskId]/page.tsx` — Task Detail: full message thread for a single
  task. Shows request payload, Payer evaluation rationale, confidence score,
  criteria met/failed breakdown, and final determination.
- `app/review/[taskId]/page.tsx` — Human Review Panel: surfaces when
  HumanReviewNode fires (Scenario 3, confidence 0.5-0.8). Shows the ambiguous
  request, rationale, confidence score, and Approve / Deny / Request More Info
  action buttons. On action, sends the decision back to the Payer Agent via the
  A2A task continuation endpoint.

**Four API routes to build (from Section 6.2):**
- `GET app/api/agents/status/route.ts` — polls both agent health endpoints
  (localhost:4001 and localhost:4002) and returns online/offline status
- `POST app/api/scenarios/[id]/route.ts` — triggers a scenario script
  server-side; scenario IDs are 1, 2, 3
- `GET app/api/tasks/stream/route.ts` — SSE relay that forwards task update
  events from both agents to the UI; powers the useTaskStream() hook
- `POST app/api/review/[taskId]/decision/route.ts` — receives human review
  decision (approve/deny/request-more-info) and POSTs it to the Payer Agent's
  A2A task continuation endpoint

**Two lib files to build (from Section 6.2):**
- `lib/agent-client.ts` — fetch helpers for agent status endpoints
- `lib/sse-client.ts` — useTaskStream() React hook for the SSE relay

**Badge variants for A2A task states (non-negotiable, from Section 7.2):**
- `submitted` → `variant="default"`
- `working` → `variant="secondary"`
- `input-required` → `variant="outline"`
- `completed` → `className="bg-green-500 text-white"`
- `failed` → `variant="destructive"`

**Data flow (from Section 7.2):**
- SSE relay at `/api/tasks/stream` forwards events from both agents
- `lib/sse-client.ts` provides `useTaskStream()` React hook
- Agent status polled every 5 seconds via `/api/agents/status`
- Human review decision POSTed to `/api/review/[taskId]/decision` which calls
  the Payer Agent's A2A task continuation endpoint
- Do not mock agent connections; show real connection errors clearly in the UI

**Before writing any component code:** confirm you have read CLAUDE.md and
list the four screens and four API routes you are about to build.

The PRD file is `auth-a2a-agent-network-prd.md` in this directory.

---

## Quick reference: ports and endpoints

Provider Agent:     http://localhost:4001
                    GET  /.well-known/agent-card.json
                    POST /  (A2A sendMessage)
                    GET  /tasks/:id  (SSE stream)

Payer Agent:        http://localhost:4002
                    GET  /.well-known/agent-card.json
                    POST /  (A2A sendMessage)
                    GET  /tasks/:id  (SSE stream)

MCP Server:         http://localhost:3001 (optional, for full three-protocol demo)

Scenario scripts:   ~/MyNewSoftware/auth-a2a-agent-network/demo/scenarios/
                    scenario-1-clean-approval.ts
                    scenario-2-denial-appeal.ts   ← primary interview scenario
                    scenario-3-human-review.ts    ← triggers HumanReviewNode
