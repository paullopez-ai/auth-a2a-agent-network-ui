# auth-a2a-agent-network-ui

## Professional Context and IP Notice

This prototype is a reference design built to demonstrate the type of
work I do as an AI architect in healthcare and enterprise contexts. It
does not contain proprietary information, client data, trade secrets,
internal systems knowledge, or confidential materials from any current
or former employer or their clients. All data is synthetic, all
architecture patterns are based on publicly available technologies and
standards, and all code was written independently on personal equipment
outside of employment obligations.

The scenarios and domain context (prior authorization, denial
management, payer operations) reflect publicly understood healthcare
industry problems, not any specific client engagement or internal system.

---

The real-time Review UI for [`auth-a2a-agent-network`](https://github.com/paullopez-ai/auth-a2a-agent-network) — two AI agents negotiating a prior-authorization decision over the Google A2A protocol.

This Next.js app visualizes the A2A message exchange between the **Provider Agent** (port 4001) and the **Payer Agent** (port 4002) as it happens, and surfaces the **HumanReviewNode** intercept panel when the Payer pipeline needs a human decision (Scenario 3).

> Each agent is fully independent: separate Express server, separate LangGraph pipeline, separate port. They share no code. The only thing they exchange is A2A messages. This UI is a read-only observer plus a single write path — the human review decision — that goes back to the Payer Agent through the same protocol.

## What this UI does

This companion app does **not** implement any agent, pipeline, or protocol logic. Its only connection to the agent network is over HTTP: it polls the agents' health endpoints, relays their Server-Sent Events to the browser, and posts a human reviewer's decision to the Payer Agent's A2A task continuation endpoint. If an agent is down, the UI shows the real connection error — nothing is mocked.

### Screens

| Route | Screen | Purpose |
| ----- | ------ | ------- |
| `/` | **Network Dashboard** | Live online/offline status of both agents (polled every 5s), active task count, and a launcher for the three pre-built scenarios. |
| `/tasks` | **Task Stream** | Scrollable, SSE-driven list of all A2A tasks with state badges and expandable message threads. New tasks animate in via Framer Motion. |
| `/tasks/[taskId]` | **Task Detail** | Full message thread for one task plus the Payer determination — confidence score, rationale, criteria met/failed, and final outcome. |
| `/review/[taskId]` | **Human Review Panel** | Surfaces when the HumanReviewNode fires (Scenario 3, confidence 0.5–0.8). Shows the ambiguous request and offers Approve / Deny / Request More Info, sent back to the Payer Agent. |

### API routes (server-side bridge to the agents)

| Route | Purpose |
| ----- | ------- |
| `GET /api/agents/status` | Polls both agents' `/.well-known/agent-card.json` and returns online/offline. |
| `POST /api/scenarios/[id]` | Launches a demo scenario (id `1`/`2`/`3`) server-side in the sibling agent repo. |
| `GET /api/tasks/stream` | SSE relay that fans in task events from both agents; powers `useTaskStream()`. |
| `POST /api/review/[taskId]/decision` | Sends a human decision to the Payer Agent's A2A task continuation endpoint. |

## A2A task states

Task state badges follow a fixed mapping across every screen:

| State | Meaning |
| ----- | ------- |
| `submitted` | Provider has sent the request; Payer has accepted it. |
| `working` | Payer is evaluating against clinical criteria. |
| `input-required` | Payer needs more documentation (or a human decision) — the multi-turn point. |
| `completed` | Final determination returned. |
| `failed` | Explicit failure — never a silent or plausible-but-wrong result. |

## Getting started

This UI is most interesting with both agents running. In the sibling `auth-a2a-agent-network` repo:

```bash
# Terminal 1 — Payer Agent
MOCK_LLM=true bun run src/agents/payer/server.ts      # http://localhost:4002

# Terminal 2 — Provider Agent
MOCK_LLM=true bun run src/agents/provider/server.ts    # http://localhost:4001
```

Then run this UI:

```bash
bun install        # if not already installed by the bootstrap
bun dev            # http://localhost:3000
```

Open the dashboard, confirm both agents show **Online**, and launch **Scenario 2 — Denial with Appeal** (the primary interview scenario) to watch a task negotiate across `submitted → working → input-required → completed` live in the Task Stream. Launch **Scenario 3** to trigger the Human Review Panel.

### Configuration

All settings are optional; defaults target the local Demo track. See [`.env.example`](.env.example):

| Variable | Default | Purpose |
| -------- | ------- | ------- |
| `PROVIDER_AGENT_URL` | `http://localhost:4001` | Provider Agent base URL. |
| `PAYER_AGENT_URL` | `http://localhost:4002` | Payer Agent base URL. |
| `AGENT_STREAM_PATH` | `/events` | Per-agent SSE endpoint the relay subscribes to. |
| `AGENT_REPO_PATH` | `../auth-a2a-agent-network` | Sibling repo that owns the scenario scripts. |

## Stack

Next.js 16 (App Router, Turbopack) · React 19 · Tailwind CSS v4 · shadcn/ui (base-vega, Base UI) · Hugeicons · Framer Motion · next-themes. Scaffolded with Paul's `/bootstrap` command.
