# PRD: auth-a2a-agent-network
<!-- prd:version=2.0 -->
<!-- prd:status=draft -->
<!-- prd:author=Paul Lopez -->
<!-- prd:created=2026-06-04 -->
<!-- prd:updated=2026-06-04 -->
<!-- prd:repo=paullopez-ai/auth-a2a-agent-network -->
<!-- prd:ui-repo=~/MyNewSoftware/auth-a2a-agent-network-ui -->
<!-- prd:demo-track=synthetic -->
<!-- prd:hyperscaler-track=aws -->
<!-- prd:skills-primary=[3,4,5] -->
<!-- prd:skills-secondary=[1,6] -->

---

## SECTION 0: PRD METADATA

Hyperscaler track uses AWS. This prototype inherits from `prior-auth-radar`
(AWS + LangGraph TypeScript) and `payer-auth-intelligence` (AWS + LangGraph
TypeScript). AWS Bedrock multi-model routing is a secondary demo point.
IaC: Terraform is preferred for consistency with `prior-auth-radar`. CDK
is acceptable for Lambda-based components if introduced.

---

## SECTION 1: PURPOSE AND PORTFOLIO POSITIONING

### 1.1 One-Paragraph Description

`auth-a2a-agent-network` is a multi-agent prior authorization system where two
specialized agents (a Provider Agent and a Payer Agent) communicate over the
Google A2A (Agent-to-Agent) protocol to negotiate authorization decisions in
real time. The Provider Agent submits requests and documentation packages. The
Payer Agent evaluates them against clinical criteria and returns structured
determinations with rationale. Each runs as an independent A2A server. Neither
knows the internal implementation of the other. They communicate only through
the A2A protocol wire format, which is the entire architectural point.

### 1.2 Why This Prototype Exists

Two existing repos demonstrate each side of prior authorization in isolation:
`prior-auth-radar` (provider-side, AWS + LangGraph TypeScript) and
`payer-auth-intelligence` (payer-side, LangGraph pipeline with HumanReviewNode).
Those repos exist in separate namespaces and never communicate. This prototype
connects them through A2A, turning two standalone demos into a networked agent
system. The architectural upgrade is significant: the same domain knowledge is
now expressed as interoperable, discoverable agents rather than siloed
applications.

A2A is also a first-mover portfolio signal. The protocol has 150+ enterprise
adopters in 2026 and is now governed by the Linux Foundation. Most engineers
have read about it. Very few have built with it. A working TypeScript
implementation solving a real healthcare use case is a differentiating artifact.

### 1.3 Portfolio Narrative

This prototype completes the protocol trilogy in the post-Optum collection:
MCP for agent-to-tool access (`clinical-rules-mcp-server`), A2A for
agent-to-agent communication (this prototype), and LangGraph for orchestration
within each agent (both existing repos and this one). All three protocol layers
operating together in a single demo represent the full 2026 enterprise agent
stack.

This prototype also serves as the integration test for the entire collection:
it calls `clinical-rules-mcp-server` as an optional knowledge dependency,
inherits pipeline patterns from `prior-auth-radar` and `payer-auth-intelligence`,
and demonstrates what the full stack looks like when the components actually
talk to each other.

This prototype will be catalogued in a new collection index for post-Optum
prototypes to be created separately. It is not added to `provider-api-ai-poc-index`.

### 1.4 Demonstrated Skills (Primary)

| Skill | How Demonstrated |
|-------|-----------------|
| Skill 3: Multi-Agent Orchestration | Two independent LangGraph pipelines (Provider and Payer agents) coordinated through A2A protocol; five-node Provider pipeline and six-node Payer pipeline with conditional routing; parallel agent execution in Scenario 2 (multi-turn negotiation) |
| Skill 4: Failure Pattern Recognition | A2A task state machine (submitted / working / input-required / completed / failed) surfaces all failure modes; cascading failure containment via `return_exceptions` pattern; MCP server fallback to embedded criteria; SSE stream timeout handling |
| Skill 5: Trust and Security Design | HumanReviewNode interrupt-before pattern in Payer pipeline for confidence 0.5-0.8; trust boundary enforced by A2A protocol isolation (no direct imports between agent codebases); audit trail on every A2A task with confidence, rationale, and timestamp |

### 1.5 Demonstrated Skills (Secondary)

Skill 1 (Specification Precision): Agent Cards as machine-readable capability
specs at `/.well-known/agent-card.json`; typed A2A artifact schemas in
`src/shared/types/a2a-artifacts.ts`; versioned `.prd.md` with metadata markers.

Skill 6 (Context Architecture): `CriteriaLookupNode` retrieves from
`clinical-rules-mcp-server` if running, falls back to embedded synthetic
criteria if not; persistent vs. session context separation across agent runs.

---

## SECTION 2: ARCHITECTURE

### 2.1 System Context Diagram (ASCII)

```
┌──────────────────────────────────────────────────────────────┐
│                     auth-a2a-agent-network                       │
│                                                              │
│  Provider Agent (port 4001)        Payer Agent (port 4002)   │
│  ┌──────────────────────┐          ┌──────────────────────┐  │
│  │ RequestBuildNode     │          │ RequestParseNode      │  │
│  │ DocPackageNode       │          │ CriteriaLookupNode    │  │
│  │ A2ASubmitNode        │◄─A2A────►│ EvaluationNode       │  │
│  │ ResponseHandlerNode  │  HTTP/   │ DeterminationNode     │  │
│  │ AppealNode           │  SSE/    │ HumanReviewNode       │  │
│  │                      │  JSON-   │ ResponseNode          │  │
│  │ LangGraph StateGraph │  RPC 2.0 │ LangGraph StateGraph  │  │
│  │ Anthropic Claude     │          │ Anthropic Claude      │  │
│  └──────────────────────┘          └──────────┬───────────┘  │
│                                               │              │
│                                    ┌──────────▼───────────┐  │
│                                    │ clinical-rules-mcp-  │  │
│                                    │ server (port 3001)   │  │
│                                    │ [optional dependency]│  │
│                                    │ Fallback: embedded   │  │
│                                    │ synthetic criteria   │  │
│                                    └──────────────────────┘  │
│                                                              │
│  ┌───────────────────────────────────────────────────────┐   │
│  │  Orchestrator (optional): starts agents, seeds state  │   │
│  └───────────────────────────────────────────────────────┘   │
│                                                              │
│  ┌───────────────────────────────────────────────────────┐   │
│  │  Review UI (auth-a2a-agent-network-ui, bootstrapped)      │   │
│  │  / Network Dashboard  /tasks  /review/[taskId]        │   │
│  └───────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────┘
```

**A2A Message Exchange Sequence:**
```
Provider Agent                              Payer Agent
     │  POST / (sendMessage)                     │
     │  task: { id, authRequest, clinDocs }      │
     │──────────────────────────────────────────►│ status: submitted → working
     │  GET /tasks/:id (SSE stream)              │
     │◄──────────────────────────────────────────│ event: working
     │                                           │
     │◄──────────────────────────────────────────│ [optional] input-required
     │  POST / (same taskId, appeal message)     │
     │──────────────────────────────────────────►│
     │◄──────────────────────────────────────────│ event: completed
     │  artifact: { determination, rationale,    │
     │              confidence, criteria }        │
```

**Mermaid Output Requirement:**
Claude Code must generate `docs/architecture.mermaid` as a Phase 1 build
artifact. Use `graph TD` layout for the component diagram and a separate
`sequenceDiagram` block for the A2A message exchange sequence. Both go in
the same file separated by a comment line. nano-banana renders this file
for the README.

### 2.2 Core Implementation

**Provider Agent** (`src/agents/provider/`)
- Runtime: Node.js / TypeScript (bun)
- A2A SDK: `@a2a-js/sdk` (official, `a2aproject/a2a-js`)
- Pipeline: LangGraph.js in-process StateGraph, five nodes
- Inherits domain logic patterns from `prior-auth-radar`
- Agent Card served at `/.well-known/agent-card.json` on port 4001

**Payer Agent** (`src/agents/payer/`)
- Same runtime and SDK as Provider
- Pipeline: LangGraph.js StateGraph, six nodes including `HumanReviewNode`
- Inherits pipeline patterns from `payer-auth-intelligence`
- Agent Card served on port 4002

**Agent Cards** advertise capabilities and are discovered via
`ClientFactory.createFromUrl()`. Provider discovers Payer at startup.
Agent isolation rule: Provider must never import from `src/agents/payer/`
and vice versa. Shared types live only in `src/shared/types/`.

**A2A Task Lifecycle States:** `submitted`, `working`, `input-required`,
`completed`, `failed`.

### 2.3 Data Architecture

All clinical criteria are synthetic or sourced from public domain CMS data.

| Source | Content | Provenance |
|--------|---------|-----------|
| Embedded synthetic criteria | `src/shared/criteria/embedded-synthetic.ts` | Authored for demo; clearly labeled |
| clinical-rules-mcp-server | Coverage policy + auth requirements | Optional; public domain CMS + synthetic |

No proprietary or PHI data is used anywhere in this prototype.

`src/shared/mock-llm.ts` provides deterministic LLM responses keyed to
scenario ID for Track 1 (MOCK_LLM=true).

### 2.4 Key Design Decisions

**Decision 1: A2A over direct function calls**
Rationale: A2A externalizes the contract to the protocol. Agent Cards are
the interface; neither agent needs to know the other's implementation.
The same pattern scales to heterogeneous agent networks across different
clouds, models, and teams. Trade-off: A2A adds a protocol hop vs. in-process
calls; acceptable for a demo prototype.

**Decision 2: TypeScript over Python**
Rationale: Portfolio consistency with `prior-auth-radar` and
`payer-auth-intelligence`. The official `@a2a-js/sdk` from `a2aproject/a2a-js`
supports TypeScript natively. LangGraph TypeScript patterns carry over directly.
No GCP dependency required. Trade-off: Python has the reference A2A SDK from
Google; TypeScript SDK is the community-official counterpart.

**Decision 3: Agent isolation as a hard rule**
Rationale: The A2A demo loses its core architectural argument if agents share
code. The protocol is the only communication channel. Trade-off: some
duplication in shared type definitions (mitigated by `src/shared/types/`).

**Decision 4: MCP server as soft dependency**
Rationale: `CriteriaLookupNode` calls `clinical-rules-mcp-server` if running
on port 3001; falls back to embedded synthetic criteria if not. This keeps
the A2A demo runnable without requiring a separate repo to be running.
Trade-off: the full three-protocol-layer demo (A2A + MCP + LangGraph) requires
both repos running simultaneously.

---

## SECTION 3: DEMO TRACK (SYNTHETIC DATA)

### 3.1 Mock Data Strategy

Three scenario seed scripts in `demo/scenarios/` each seed both agents with
the appropriate synthetic auth request context and drive the full A2A exchange.
Synthetic criteria for three payer profiles are embedded in
`src/shared/criteria/embedded-synthetic.ts`.

### 3.2 Mock LLM Mode

Set `MOCK_LLM=true` in `.env`. `src/shared/mock-llm.ts` returns deterministic
responses keyed to scenario ID. MOCK_LLM=true is required for all tests.
Never call real Claude in the test suite.

### 3.3 Demo Scenarios

**Scenario 1: Clean Approval**
Name: `scenario-1-clean-approval`
Input: CPT 99213 (office visit), ICD-10 J06.9, commercial plan, complete notes
Expected path: Provider submits → Payer evaluates → confidence 0.91 →
approve → completed in one round trip
Demonstrates: Skill 3 (basic A2A message lifecycle), Skill 5 (trust boundary
routing, autonomous path)
Interview value: Validates the happy path; useful as baseline before Scenario 2

**Scenario 2: Denial with Appeal (primary interview scenario)**
Name: `scenario-2-denial-appeal`
Input: CPT 27447 (total knee replacement), ICD-10 M17.11, Medicare Advantage,
clinical notes missing conservative treatment history
Expected path: Provider submits → Payer returns `input-required` → Provider
`AppealNode` constructs supplemental package → Payer re-evaluates → approve
Demonstrates: Skill 3 (multi-turn A2A, input-required state, AppealNode),
Skill 4 (cascading failure containment, graceful degradation)
Interview value: This is the scenario to run in every interview. Two terminal
windows, SSE streaming, a task negotiated across `submitted → working →
input-required → completed` is visually unambiguous and technically specific.

**Scenario 3: Human Review Intercept**
Name: `scenario-3-human-review`
Input: CPT 43239 (upper GI endoscopy), ICD-10 K21.0, commercial plan,
ambiguous medical necessity documentation
Expected path: Payer EvaluationNode produces confidence 0.65 →
HumanReviewNode fires interrupt-before → surfaces in Review UI → human
approves → completed
Demonstrates: Skill 5 (HumanReviewNode trust boundary, human-in-the-loop),
Skill 3 (interrupt-before integration within LangGraph inside A2A)
Interview value: Shows the three-layer interaction: A2A protocol + LangGraph
interrupt + Review UI in a single demo

### 3.4 Demo Track Run Instructions

```bash
# Clone and install
git clone https://github.com/paullopez-ai/auth-a2a-agent-network
cd auth-a2a-agent-network
bun install

# Terminal 1: start Payer Agent
MOCK_LLM=true bun run src/agents/payer/server.ts
# Payer Agent running at http://localhost:4002

# Terminal 2: start Provider Agent
MOCK_LLM=true bun run src/agents/provider/server.ts
# Provider Agent running at http://localhost:4001

# Terminal 3: run Scenario 2 (primary demo)
bun run demo/scenarios/scenario-2-denial-appeal.ts
# Expected: SSE stream events in terminals; final determination printed in ~15s
```

---

## SECTION 4: HYPERSCALER TRACK (AWS)

### 4.1 Hyperscaler Services Used

| Service | Purpose | Notes |
|---------|---------|-------|
| Amazon Bedrock (Claude) | LLM inference for both agent pipelines | Replaces direct Anthropic API; set USE_BEDROCK=true |
| AWS ECS Fargate | Container hosting for both agent servers | One task per agent; separate services |
| Amazon ECS Service Connect | Service-to-service discovery between agents | Replaces localhost URLs in production |
| AWS Application Load Balancer | Ingress for both agent endpoints | HTTPS termination |
| AWS Secrets Manager | ANTHROPIC_API_KEY and other secrets | Never in source |

### 4.2 Infrastructure as Code

**IaC tool: Terraform** (consistent with `prior-auth-radar`)

Resources provisioned:
- VPC with public and private subnets
- ECS cluster with two Fargate services (provider-agent, payer-agent)
- ALB with two target groups and listener rules
- Secrets Manager secret for Anthropic API key
- IAM roles for ECS task execution and Bedrock access
- CloudWatch log groups for both agent services

Estimated monthly cost at demo scale (2 Fargate tasks, 0.25 vCPU / 0.5 GB
each, ~4 hours/day): approximately $8-15/month.

### 4.3 Deployment Instructions

```bash
# Prerequisites: AWS CLI configured, Docker running

# Build and push container images
docker build -t auth-agent-provider src/agents/provider/
docker build -t auth-agent-payer src/agents/payer/
# Push to ECR (see infra/terraform/ecr.tf for registry URLs)

# Provision infrastructure
cd infra/terraform
terraform init
terraform plan
terraform apply

# Verify both agents are reachable
curl https://[provider-alb-dns]/.well-known/agent-card.json
curl https://[payer-alb-dns]/.well-known/agent-card.json

# Run Scenario 2 against live endpoints
PROVIDER_URL=https://[provider-alb-dns] \
PAYER_URL=https://[payer-alb-dns] \
bun run demo/scenarios/scenario-2-denial-appeal.ts
```

### 4.4 Cost Guardrails

After demo, run `terraform destroy` to remove all provisioned resources.
Estimated cost for a single 2-hour demo session: < $1.00.
Set a $20/month AWS budget alert on the account to catch runaway charges.

---

## SECTION 5: SKILL BUILD INTENT

<!-- PERSONAL USE ONLY — this section does not appear in the README,
     in any public output, or in any file committed to the repo.
     It is authoring guidance and personal interview prep material only. -->

### Skill 3: Task Decomposition and Multi-Agent Orchestration
**Strength Target:** Strong

**Evidence to Build:**
- `src/agents/provider/pipeline/graph.ts`: five-node LangGraph StateGraph
  with typed state; `A2ASubmitNode` uses `client.sendMessage()` and subscribes
  to SSE stream; `AppealNode` sends follow-up message on same task ID
- `src/agents/payer/pipeline/graph.ts`: six-node StateGraph with conditional
  edges off `DeterminationNode` routing to `HumanReviewNode` or `ResponseNode`
- `src/agents/payer/pipeline/nodes/criteria-lookup.ts`: fallback pattern;
  calls MCP server if available, else uses embedded synthetic criteria
- `demo/scenarios/scenario-2-denial-appeal.ts`: drives full multi-turn
  exchange; one task ID tracks the entire negotiation

**README Narrative:**
The two LangGraph pipelines each decompose the prior authorization workflow
into agent-sized steps. The Provider pipeline breaks submission into five
distinct responsibilities: building the request, packaging documentation,
submitting via A2A, handling the response, and constructing appeals when
needed. The Payer pipeline mirrors the real-world review process: parse the
request, retrieve the relevant criteria, evaluate against clinical notes,
make a determination, and either route to human review or return a response.
The multi-turn negotiation in Scenario 2 (the primary interview scenario)
shows that A2A tasks are not single request/response pairs but stateful
conversations: one task ID tracks the entire appeal lifecycle from initial
submission to final determination.

**Interview Talking Point:**
Situation: `prior-auth-radar` and `payer-auth-intelligence` each solve half
of prior authorization in isolation with no way to connect them.
Task: Design a networked agent system where the two sides negotiate over
a real inter-agent protocol without sharing code or internal state.
Action: I built two independent LangGraph pipelines (five nodes for the
provider, six for the payer) that communicate exclusively through the A2A
protocol. The multi-turn exchange uses A2A's `input-required` task state
so the Provider agent's AppealNode can respond to the Payer's documentation
request on the same task ID, and the Payer resumes evaluation from that
state rather than starting over.
Result: Two standalone repos became a networked agent system with a
clearly defined protocol boundary. The appeal round trip in Scenario 2
demonstrates that A2A handles stateful negotiation, not just
request/response. [needs metric from Paul: cycle-time of Scenario 2 end-to-end]

---

### Skill 4: Failure Pattern Recognition
**Strength Target:** Strong

**Evidence to Build:**
- `src/agents/provider/pipeline/nodes/a2a-submit.ts`: SSE stream timeout
  handling; retry with exponential backoff on connection failure;
  `return_exceptions` pattern on `Promise.all` for parallel tool calls
- `src/agents/payer/pipeline/nodes/criteria-lookup.ts`: fallback to embedded
  synthetic criteria when MCP server is unavailable; never hard-fails
- `src/agents/payer/pipeline/nodes/evaluation.ts`: confidence score gates
  the routing decision; low-confidence results route to HumanReviewNode
  rather than failing silently
- `src/shared/mock-llm.ts`: deterministic mock prevents silent failure in
  tests from fluent-but-wrong LLM responses
- A2A task state machine: `failed` state is explicit; agent never returns
  a plausible-but-wrong determination as `completed`

**README Narrative:**
Prior authorization is a high-stakes workflow where silent failure (the AI
returning a plausible but incorrect determination) causes direct patient
harm. Several layers of failure protection are built into the Payer pipeline.
Confidence routing prevents low-signal determinations from reaching
`completed` status: decisions with confidence below 0.8 are intercepted by
`HumanReviewNode`. The `CriteriaLookupNode` falls back to embedded criteria
if the MCP server is unavailable, so the pipeline degrades gracefully rather
than cascading. SSE stream handling in the Provider agent includes timeout
detection and retry logic so a slow Payer response does not silently drop
the task. Every `failed` state is explicit and logged; no task can
silently disappear.

**Interview Talking Point:**
Situation: In healthcare AI, the most dangerous failure is a plausible but
wrong determination that reaches a clinician or billing system without
triggering any alert.
Task: Build failure defenses into the agent pipeline before a single
production request is processed.
Action: I implemented confidence-based routing that intercepts ambiguous
determinations before they reach `completed` status, a fallback pattern in
the criteria lookup node so the pipeline never hard-fails on a missing
dependency, SSE stream timeout handling in the Provider agent, and a mock
LLM mode keyed to scenario IDs so tests never pass on fluent-but-wrong
LLM output.
Result: The pipeline fails safe and surfaces evidence for every claim.
The `failed` A2A task state is explicit; no determination silently
disappears. [needs metric from Paul: detection rate of low-confidence
decisions in Scenario 3 testing]

---

### Skill 5: Trust and Security Design
**Strength Target:** Strong

**Evidence to Build:**
- `src/agents/payer/pipeline/nodes/human-review.ts`: interrupt-before
  implementation; fires for confidence 0.5-0.8; pipeline does not continue
  until human decision is received via the Review UI
- `src/agents/payer/executor.ts`: every A2A task response includes
  `confidence`, `rationale`, `criteria_evaluated`, and `timestamp` in the
  artifact; full audit trail on every determination
- `src/shared/types/a2a-artifacts.ts`: typed artifact schema; trust boundary
  classification field (Autonomous / Supervised / Restricted) on every
  determination
- Agent isolation enforced by build: `src/agents/provider/` and
  `src/agents/payer/` have no cross-imports; only `src/shared/` is shared;
  enforced by TypeScript path aliases

**README Narrative:**
Every determination produced by the Payer agent carries a trust boundary
classification: Autonomous for high-confidence approvals (> 0.8), Supervised
for the human review intercept range (0.5-0.8), and Restricted is reserved
for cases that fall below the minimum confidence threshold. The
`HumanReviewNode` interrupt-before pattern means the pipeline physically
cannot proceed past an ambiguous determination without a human decision.
The audit trail on every A2A task artifact includes the confidence score,
the criteria evaluated, the rationale, and a timestamp. No determination
is returned without attribution. The agent isolation rule (no cross-imports
between provider and payer code) mirrors the real-world boundary between
these organizations: they communicate only through the shared protocol.

**Interview Talking Point:**
Situation: Healthcare AI deployments in regulated environments require
demonstrable governance: where does the AI have authority, where does a
human retain final decision, and what is the audit trail for every
AI-influenced outcome?
Task: Design a trust boundary architecture for a two-agent authorization
system where the stakes of a wrong determination include clinical harm.
Action: I implemented three trust tiers (Autonomous, Supervised, Restricted)
as a field on every determination artifact, built `HumanReviewNode` as a
genuine interrupt-before gate (not just a UI flag), and structured the A2A
task response to include confidence, rationale, criteria evaluated, and
timestamp on every determination. The agent isolation rule enforces the
organizational boundary in code: provider and payer code share no modules.
Result: Every determination is attributable to either the AI (with a
confidence score and criteria citation) or a named human reviewer.
[needs metric from Paul: percentage of determinations intercepted by
HumanReviewNode in Scenario 3 testing]

---

### Skill 1: Specification Precision (Secondary)
**Strength Target:** Moderate

**Evidence to Build:**
- Agent Cards at `src/agents/provider/agent-card.ts` and
  `src/agents/payer/agent-card.ts`: typed `AgentCard` objects with skill
  definitions, input/output modes, and versioned protocol declarations
- `src/shared/types/a2a-artifacts.ts`: typed artifact schemas for all
  A2A task responses
- This PRD: versioned `.prd.md` with HTML comment metadata markers

### Skill 6: Context Architecture (Secondary)
**Strength Target:** Moderate

**Evidence to Build:**
- `src/agents/payer/pipeline/nodes/criteria-lookup.ts`: persistent criteria
  knowledge in embedded-synthetic or MCP server vs. per-request session
  context from the A2A task payload; these are never mixed
- Optional `clinical-rules-mcp-server` integration demonstrates semantic
  retrieval as the context layer

---

## SECTION 6: REPO STRUCTURE

### 6.1 Agent Repo

```
paullopez-ai/auth-a2a-agent-network/
├── README.md                               # Public-facing; see Section 8
├── CLAUDE.md                               # Project bible; see Section 7.1   [Skill 1]
├── package.json                            # bun workspaces
├── tsconfig.json
├── .env.example
├── docs/
│   ├── architecture.mermaid               # Build artifact; graph TD + sequenceDiagram [Skill 3]
│   ├── a2a-primer.md                      # Short A2A protocol explanation for README
│   ├── protocol-layers.md                 # How A2A + MCP + LangGraph compose
│   └── interview-demo-guide.md            # 5-minute walkthrough
├── src/
│   ├── agents/
│   │   ├── provider/
│   │   │   ├── server.ts                  # A2A Express server, route mounting
│   │   │   ├── agent-card.ts             # AgentCard definition               [Skill 1]
│   │   │   ├── executor.ts               # AgentExecutor (A2A SDK)
│   │   │   └── pipeline/
│   │   │       ├── graph.ts              # LangGraph StateGraph (5 nodes)      [Skill 3]
│   │   │       ├── state.ts              # Typed LangGraph state
│   │   │       └── nodes/
│   │   │           ├── request-build.ts
│   │   │           ├── documentation-package.ts
│   │   │           ├── a2a-submit.ts     # sendMessage + SSE subscription      [Skill 4]
│   │   │           ├── response-handler.ts
│   │   │           └── appeal.ts         # Multi-turn A2A continuation          [Skill 3]
│   │   └── payer/
│   │       ├── server.ts
│   │       ├── agent-card.ts             # [Skill 1]
│   │       ├── executor.ts               # Audit trail on every response        [Skill 5]
│   │       └── pipeline/
│   │           ├── graph.ts              # LangGraph StateGraph (6 nodes)       [Skill 3]
│   │           ├── state.ts
│   │           └── nodes/
│   │               ├── request-parse.ts
│   │               ├── criteria-lookup.ts # MCP fallback to embedded synthetic  [Skill 4, 6]
│   │               ├── evaluation.ts      # Confidence score + rationale        [Skill 5]
│   │               ├── determination.ts   # Conditional routing                 [Skill 3, 5]
│   │               ├── human-review.ts    # interrupt-before node               [Skill 5]
│   │               └── response.ts        # Typed A2A artifact output           [Skill 1]
│   ├── shared/
│   │   ├── types/
│   │   │   ├── auth-request.ts
│   │   │   ├── determination.ts          # TrustBoundaryClassification enum     [Skill 5]
│   │   │   └── a2a-artifacts.ts          # Typed artifact schemas               [Skill 1]
│   │   ├── criteria/
│   │   │   └── embedded-synthetic.ts     # Fallback criteria (no MCP required)  [Skill 4]
│   │   └── mock-llm.ts                   # Deterministic responses by scenario  [Skill 4]
│   └── orchestrator/
│       └── index.ts                      # Optional: starts both agents
├── demo/
│   ├── scenarios/
│   │   ├── scenario-1-clean-approval.ts
│   │   ├── scenario-2-denial-appeal.ts   # Primary interview scenario
│   │   └── scenario-3-human-review.ts
├── infra/
│   └── terraform/                        # AWS ECS + ALB + Secrets Manager
├── tests/
│   ├── agents/
│   │   ├── provider.test.ts
│   │   └── payer.test.ts
│   ├── a2a/
│   │   └── message-exchange.test.ts      # Full A2A round trip
│   └── scenarios/
│       └── scenario-2.test.ts            # End-to-end Scenario 2 automated
```

### 6.2 UI Companion Repo

```
auth-a2a-agent-network-ui/                  # ~/MyNewSoftware/auth-a2a-agent-network-ui
├── app/
│   ├── page.tsx                        # Network Dashboard
│   ├── tasks/
│   │   ├── page.tsx                    # Task Stream list
│   │   └── [taskId]/page.tsx           # Task Detail
│   ├── review/[taskId]/page.tsx        # Human Review Panel
│   ├── api/
│   │   ├── agents/status/route.ts      # Poll both agent health endpoints
│   │   ├── scenarios/[id]/route.ts     # Trigger scenario server-side
│   │   ├── tasks/stream/route.ts       # SSE relay from both agents
│   │   └── review/[taskId]/decision/route.ts  # POST human decision to Payer
│   ├── layout.tsx                      # ThemeProvider [bootstrap - do not modify]
│   └── globals.css                     # OKLCH tokens [bootstrap - do not modify base]
├── components/
│   ├── theme-provider.tsx              # [bootstrap - do not modify]
│   ├── theme-toggle.tsx                # [bootstrap - do not modify]
│   ├── agent-status-card.tsx           # Online/offline badge card
│   ├── scenario-launcher.tsx           # Dropdown + trigger button
│   ├── task-stream-list.tsx            # Scrollable SSE-driven list
│   ├── task-card.tsx                   # Task with status badge + expand
│   ├── message-thread.tsx              # A2A message exchange visualization
│   ├── determination-card.tsx          # Outcome with confidence + rationale
│   └── human-review-panel.tsx          # Intercept panel with action buttons
├── lib/
│   ├── utils.ts                        # cn() helper [bootstrap - do not modify]
│   ├── agent-client.ts                 # Fetch helpers for agent status
│   └── sse-client.ts                   # useTaskStream() React hook
└── CLAUDE.md                           # UI project bible; see Section 7.2
```

---

## SECTION 7: CLAUDE.md FILES

### 7.1 Agent Repo CLAUDE.md

```markdown
# CLAUDE.md — auth-a2a-agent-network

## Project Identity
Two-agent prior authorization system demonstrating the Google A2A protocol.
Provider Agent and Payer Agent communicate exclusively over A2A (HTTP/SSE/JSON-RPC).
Each agent runs as an independent Express server using @a2a-js/sdk.
A2A is the only communication channel between them; no direct imports between agent code.

## Stack
- Runtime: Node.js / TypeScript (bun)
- A2A SDK: @a2a-js/sdk (official, from a2aproject/a2a-js)
- Agent framework: LangGraph.js (TypeScript, in-process StateGraph)
- LLM: Anthropic Claude via @anthropic-ai/sdk (direct API or Bedrock)
- HTTP server: Express (peer dependency of @a2a-js/sdk)
- Testing: Vitest

## Critical Constraints
- Agents communicate ONLY via A2A protocol; no direct imports between
  src/agents/provider/ and src/agents/payer/
- Shared types live in src/shared/types/ only
- Each agent must be startable independently
- MOCK_LLM=true for all tests; never call real Claude in the test suite
- No proprietary or PHI data anywhere in this repo

## Architecture Principles
A2A is the protocol; LangGraph is the orchestration inside each agent;
Claude is the reasoning layer; MCP is the optional knowledge retrieval layer.
All four layers active simultaneously is the full 2026 enterprise agent stack.
Neither agent layer is sufficient alone; the protocol boundary is the point.

## A2A SDK Patterns
- Server: A2AExpressApp + AgentExecutor from @a2a-js/sdk/server
- Client: ClientFactory.createFromUrl() from @a2a-js/sdk/client
- Agent Cards: defined in agent-card.ts, mounted at /.well-known/agent-card.json
- Task state machine: submitted → working → input-required | completed | failed
- SSE: use sendTaskSubscribe for Provider to track Payer task progress

## LangGraph Patterns (match existing repos)
- StateGraph with TypeScript typed state
- Each node: (state: TypedState) => Partial<TypedState>
- interrupt-before for HumanReviewNode in Payer pipeline
- Conditional edges off DeterminationNode for trust boundary routing

## Mock LLM Mode
- MOCK_LLM=true in .env for Demo track (no API key needed)
- src/shared/mock-llm.ts returns deterministic responses keyed to scenario ID
- NEVER call real Claude in tests

## MCP Server Integration (optional)
- If clinical-rules-mcp-server is running on localhost:3001, CriteriaLookupNode
  calls it for coverage policy and auth requirements
- If not running, falls back to src/shared/criteria/embedded-synthetic.ts
- Never make MCP server a hard dependency; pipeline must run without it

## Environment Variables
PROVIDER_PORT=4001
PAYER_PORT=4002
ANTHROPIC_API_KEY=         # required for Track 2+
MOCK_LLM=true              # set false for Track 2+; true for all tests
MCP_SERVER_URL=            # optional: http://localhost:3001
USE_BEDROCK=false          # set true to route through AWS Bedrock

## Mermaid Diagram Output
Generate docs/architecture.mermaid as a Phase 1 build artifact.
Include graph TD (component diagram) and sequenceDiagram (A2A message exchange)
separated by a comment line. This file is not optional.

## Build Priority Order
1. Payer Agent: server.ts + agent-card.ts + bare Express (validates A2A SDK)
2. Provider Agent: server.ts + agent-card.ts + ClientFactory discovery
3. Payer pipeline: all six nodes + mock LLM + unit tests
4. Provider pipeline: all five nodes + mock LLM + unit tests
5. Scenario 2 script + integration test
6. Scenario 1 and 3 scripts
7. README + docs/architecture.mermaid + interview-demo-guide.md
8. AWS Terraform (Hyperscaler track)
9. Review UI (separate Claude Code session in auth-a2a-agent-network-ui)

## Active Work
[ ] Phase 1: Payer server.ts + agent-card.ts; generate docs/architecture.mermaid
[ ] Phase 1: Provider server.ts + agent-card.ts; ClientFactory discovery confirmed
[ ] Phase 2: Payer LangGraph pipeline (6 nodes + HumanReviewNode)
[ ] Phase 3: Provider LangGraph pipeline (5 nodes + AppealNode)
[ ] Phase 4: Scenario 2 script + integration test
[ ] Phase 4: Scenario 1 and 3 scripts
[ ] Phase 4: README + interview-demo-guide.md
[ ] Phase 5: AWS Terraform infra
[ ] Phase 6: Review UI (separate session)
```

### 7.2 UI Companion Repo CLAUDE.md

```markdown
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
[ ] agent-status-card.tsx + scenario-launcher.tsx
[ ] app/page.tsx Network Dashboard
[ ] task-card.tsx + task-stream-list.tsx
[ ] app/tasks/page.tsx Task Stream
[ ] message-thread.tsx + determination-card.tsx
[ ] app/tasks/[taskId]/page.tsx Task Detail
[ ] human-review-panel.tsx
[ ] app/review/[taskId]/page.tsx Human Review
[ ] All four API routes
[ ] lib/agent-client.ts + lib/sse-client.ts
```

---

## SECTION 8: README NARRATIVE

### 8.1 Header Block

```markdown
# auth-a2a-agent-network

Two AI agents negotiating a prior authorization decision over the Google A2A
protocol, in real time.

`prior-auth-radar` and `payer-auth-intelligence` each solve half of prior
authorization in isolation. In real healthcare operations, these two sides
exchange hundreds of messages per patient encounter through a combination of
fax, portal uploads, and phone calls. The protocol is chaos. This prototype
replaces that chaos with A2A: a structured, discoverable, typed protocol for
agent-to-agent communication that works the same way regardless of which
cloud or framework either agent runs on.

**Demo Track:** Two terminals, zero API keys, `MOCK_LLM=true`
**Hyperscaler Track:** AWS (ECS Fargate + Bedrock)
**Related Repos:** [prior-auth-radar](https://github.com/paullopez-ai/prior-auth-radar) · [payer-auth-intelligence](https://github.com/paullopez-ai/payer-auth-intelligence) · [clinical-rules-mcp-server](https://github.com/paullopez-ai/clinical-rules-mcp-server)
```

### 8.2 Architecture Section

Reproduce the ASCII diagrams from Section 2.1 (component and message exchange).

Follow with this paragraph:

Each agent is fully independent: separate Express server, separate LangGraph
pipeline, separate port. They share no code. The only thing they exchange is
A2A messages. Think of them as specialists from two different organizations
who have never met but share a common professional language: the Provider
Agent knows how to build an authorization package; the Payer Agent knows how
to evaluate one. A2A gives them the vocabulary to negotiate without either
side knowing how the other works internally.

<!-- DIAGRAM: insert rendered architecture.mermaid image here -->

### 8.3 Demonstrated Capabilities

```markdown
### Multi-Agent Orchestration

> *From the Architect:* The multi-turn exchange in Scenario 2 is the
> most important pattern in this prototype. A real authorization is not a
> single request/response; it is a negotiation. The payer asks for more
> documentation, the provider responds, the payer re-evaluates. A2A
> models this naturally through the `input-required` task state and
> multi-turn messaging on the same task ID. One task ID tracks the
> entire appeal lifecycle from initial submission to final determination.
> The five-node Provider pipeline and six-node Payer pipeline each break
> the workflow into agent-sized responsibilities with clear handoff logic.

**Key implementation:** [`demo/scenarios/scenario-2-denial-appeal.ts`](demo/scenarios/scenario-2-denial-appeal.ts) — multi-turn A2A negotiation across `submitted → input-required → completed`

---

### Failure Pattern Recognition

> *From the Architect:* In healthcare AI, the most dangerous failure is
> a plausible but wrong determination that reaches a clinician without
> triggering any alert. Confidence routing prevents this: Payer
> determinations with confidence below 0.8 are intercepted by
> HumanReviewNode rather than returned as `completed`. The criteria
> lookup falls back to embedded synthetic criteria if the MCP server is
> unavailable so the pipeline degrades gracefully. SSE stream handling
> in the Provider agent includes timeout detection so a slow Payer
> response never silently drops the task. Every `failed` state is
> explicit and logged.

**Key implementation:** [`src/agents/payer/pipeline/nodes/criteria-lookup.ts`](src/agents/payer/pipeline/nodes/criteria-lookup.ts) — MCP fallback to embedded criteria; [`src/agents/payer/pipeline/nodes/determination.ts`](src/agents/payer/pipeline/nodes/determination.ts) — confidence-based routing

---

### Trust and Security Design

> *From the Architect:* Every determination produced by the Payer agent
> carries a trust boundary classification: Autonomous for high-confidence
> approvals, Supervised for the human review intercept range. The
> HumanReviewNode interrupt-before pattern means the pipeline physically
> cannot proceed past an ambiguous determination without a human decision.
> Every A2A task artifact includes confidence score, criteria evaluated,
> rationale, and timestamp. No determination is returned without
> attribution. The agent isolation rule (no cross-imports between provider
> and payer code) mirrors the real-world boundary between these
> organizations: they communicate only through the shared protocol.

**Key implementation:** [`src/agents/payer/pipeline/nodes/human-review.ts`](src/agents/payer/pipeline/nodes/human-review.ts) — interrupt-before trust boundary; [`src/shared/types/determination.ts`](src/shared/types/determination.ts) — TrustBoundaryClassification enum
```

### 8.4 Demo Track Setup

Reproduce the exact commands from Section 3.4.

### 8.5 Hyperscaler Track Setup

Reproduce the exact commands from Section 4.3, with the cost guardrail
reminder from Section 4.4.

### 8.6 Interview Demo Guide

Content lives in `docs/interview-demo-guide.md`. The guide covers five scenarios:
1. Track 1 Scenario 2 (8 minutes): open three terminals, start both agents,
   run Scenario 2, narrate the SSE stream events as they appear.
2. Architecture walkthrough (3 minutes): ASCII diagram, explain each agent's
   role, explain A2A vs. direct API call, explain the protocol stack.
3. Scenario 3 with Review UI (5 minutes): run Scenario 3, show HumanReviewNode
   firing, approve in the UI, show task completing.
4. Design decision questions: A2A vs. direct API, why TypeScript not Python,
   agent isolation rule.
5. Production path question: what changes to go to production (OAuth on
   endpoints, real criteria source, ECS deployment).

---

## SECTION 9: BUILD SEQUENCE

### Phase 1: Foundation (Days 1-2)
- Scaffold repo; configure bun workspaces, TypeScript strict, Vitest
- Install `@a2a-js/sdk`, Express, LangGraph, Anthropic SDK, zod, uuid
- Implement Payer Agent Card and bare Express server (Agent Card at `/.well-known/agent-card.json`)
- Implement Provider Agent Card; confirm ClientFactory discovers Payer at startup
- Generate `docs/architecture.mermaid` (graph TD + sequenceDiagram blocks); commit

### Phase 2: Payer Pipeline (Days 3-4)
- Implement `src/shared/types/` and `src/shared/criteria/embedded-synthetic.ts`
- Implement `src/shared/mock-llm.ts`
- Implement all six Payer nodes including HumanReviewNode (interrupt-before)
- Unit tests for all six Payer nodes (MOCK_LLM=true)

### Phase 3: Provider Pipeline (Days 5-6)
- Implement all five Provider nodes including AppealNode
- Implement `A2ASubmitNode`: `client.sendMessage()` + SSE subscription
- Unit tests for all five Provider nodes (MOCK_LLM=true)

### Phase 4: Scenarios + Integration (Days 7-8)
- Write all three scenario scripts
- Integration test: scenario-2 end-to-end (MOCK_LLM=true, full round trip)
- Confirm Demo Track: two terminals, Scenario 2 completes cleanly
- Write `docs/interview-demo-guide.md`
- README complete; push to GitHub

### Phase 5: Hyperscaler Track (Days 9-11)
- Write Terraform: VPC, ECS cluster, Fargate services, ALB, Secrets Manager
- Build and push container images to ECR
- Deploy and validate Scenario 2 against live ECS endpoints with Bedrock

### Phase 6: Review UI (Days 12-14, separate Claude Code session)
- Manual pre-condition: `/bootstrap auth-a2a-agent-network-ui` in `~/MyNewSoftware`
- New Claude Code session in `~/MyNewSoftware/auth-a2a-agent-network-ui`
- Build all four screens and four API routes per Sections 6.2 and 7.2
- Validate Scenario 3 HumanReviewNode fires and completes through the UI

### Estimated Total Build Time: 14 focused days

---

## SECTION 10: SUCCESS CRITERIA

| Criterion | Definition of Done |
|-----------|-------------------|
| Both agents boot | Agent Cards served at correct ports; curl both `/.well-known/agent-card.json` returns valid JSON |
| ClientFactory discovery | Provider agent resolves Payer Agent Card at startup |
| Demo track: Scenario 1 | Completes in one round trip, MOCK_LLM=true, < 30 seconds |
| Demo track: Scenario 2 | Multi-turn exchange completes with input-required + appeal round trip, MOCK_LLM=true |
| A2A task lifecycle | All five states (submitted, working, input-required, completed, failed) demonstrated |
| HumanReviewNode | Scenario 3 triggers interrupt-before; human decision resumes pipeline |
| Hyperscaler track | Scenario 2 completes against ECS endpoints with Bedrock; terraform destroy cleans up fully |
| Review UI | Network Dashboard shows both agents online; Task Stream shows SSE events; Human Review panel fires and completes Scenario 3 |
| `docs/architecture.mermaid` | Valid Mermaid syntax with graph TD and sequenceDiagram; renders in nano-banana |
| Test coverage | Unit tests for all 11 pipeline nodes passing; scenario-2 integration test passing |
| README quality | Any senior engineer can clone and run Scenario 2 in two terminals in under 15 minutes |

---

## SECTION 11: DEPENDENCIES

### 11.1 Agent Repo Dependencies
| Dependency | Version | Purpose |
|-----------|---------|---------|
| @a2a-js/sdk | latest | Official A2A TypeScript SDK; server + client |
| express | ^4.x | Peer dependency of @a2a-js/sdk/server |
| @langchain/langgraph | latest | Agent orchestration pipelines |
| @anthropic-ai/sdk | latest | Claude API for node reasoning |
| zod | ^3.x | Request/response schema validation |
| uuid | ^9.x | Task ID generation |
| vitest | latest | Unit and integration testing |
| tsx | latest | TypeScript execution |

### 11.2 UI Companion Dependencies (pre-installed by bootstrap — do not reinstall)
| Dependency | Notes |
|-----------|-------|
| next 16+ | App Router, Turbopack |
| typescript | Strict mode |
| tailwindcss v4 | tw-animate-css included |
| shadcn/ui (base-vega) | 14 components pre-added |
| @hugeicons/react | HugeiconsIcon wrapper only; never lucide-react |
| framer-motion | AnimatePresence for task list |
| next-themes | ThemeProvider wired in layout.tsx |
| clsx + tailwind-merge | Via cn() in lib/utils |
| @base-ui/react | Headless primitives |

**External accounts required:**
- Demo track: none
- Track 2 (live LLM): Anthropic API key
- Hyperscaler track: AWS account; Bedrock access for Claude model

---

## SECTION 12: CONSTRAINTS

**Always applicable:**
- No proprietary, PHI, or real patient data at any stage of development
- All clinical criteria must be synthetic or public domain CMS sources
- All development on personal equipment only
- Healthcare vertical not referenced in Skygile public materials until after UHG departure
- No `<form>` HTML elements in any UI repo; use onClick / onChange handlers
- No lucide-react icons; use HugeiconsIcon wrapper from @hugeicons/react
- This prototype is a portfolio and interview asset; not intended for production deployment
- Do not add this prototype to `provider-api-ai-poc-index`; it will be catalogued in a new collection index to be created separately

**Prototype-specific:**
- Agent communication must go through A2A protocol exclusively; no direct imports between `src/agents/provider/` and `src/agents/payer/`
- No GCP dependency; A2A is infrastructure-agnostic over standard HTTP

---

## SECTION 13: RELATIONSHIP TO EXISTING REPOS

| Repo | Relationship |
|------|-------------|
| `prior-auth-radar` | Provider Agent inherits domain model and denial risk signal patterns |
| `payer-auth-intelligence` | Payer Agent inherits four-node pipeline structure, HumanReviewNode interrupt-before pattern, and determination logic |
| `clinical-rules-mcp-server` | Optional MCP dependency for CriteriaLookupNode; prototype runs without it |

Note: This prototype is not added to `provider-api-ai-poc-index`. A new
collection index for post-Optum prototypes will be created separately.

---

## SECTION 14: OPEN QUESTIONS

| # | Question | Owner | Status |
|---|---------|-------|-------|
| 1 | Should the Hyperscaler track include an AWS CDK stack for the Bedrock Lambda invocation layer, or is ECS + Terraform sufficient? | Paul | Open — see Section 4.2 |
| 2 | Should Scenario 3 (Human Review) be demonstrable without the Review UI (e.g., a CLI prompt), so Track 2 can show HumanReviewNode without needing the bootstrap UI? | Paul | Open |
