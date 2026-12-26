# AgentHub AI — System Architecture

> Designed for a **3-day hackathon** using React, Vite, TypeScript, Tailwind CSS, Lucide React, and **zero backend services**, deployed publicly on **Vercel**.

---

## 1. High-Level Architecture

AgentHub AI serves two complementary roles from a single static Vite build:
1. **The Workbench App (React SPA):** Discovery registry, spec validator, runtime playground, agent-to-agent collaborator, execution trace viewer, and BYOK LLM settings.
2. **A Conforming Open Agentic Website:** Publishes `/agent-manifest.json`, `/agenthub.network.json`, `/links.json`, discovery files, and `/bridge/*` using the **official patched nsdeploy runtime** copied verbatim into `public/runtime/`.

```mermaid
flowchart TB
    subgraph Browser["Visitor's Browser (Static Vercel App — No Backend)"]
        direction TB
        UI["React + Vite + TypeScript UI\n(Tailwind CSS v4 + Lucide React)"]
        
        subgraph Pages["App Views (react-router-dom)"]
            Registry["Registry & Discovery\n(Zero-Key)"]
            Validator["Spec Validator\n(Zero-Key)"]
            Playground["Agent Playground\n& A2A Collab"]
            Logs["Activity & Trace Logs\n(TraceBus Viewer)"]
            Settings["LLM Settings\n(BYOK / OAuth PKCE)"]
        end

        subgraph Adapters["Typed TS Adapter Layer (src/lib/)"]
            RuntimeClient["runtimeClient.ts\n(Dynamic ESM wrapper + types)"]
            ValidatorEngine["specValidator.ts\n(S1–F1, R1 checks)"]
            RegistryStore["registryStore.ts\n(Curated seed + localStorage)"]
            SiteActions["hubActions.ts\n(local website_* tools)"]
        end

        subgraph OfficialRuntime["Official Reference Runtime (public/runtime/ — Unchanged)"]
            Engine["engine.js + runner.js"]
            Kernel["kernel.js + hocon.js\n+ generated/*.gen.mjs"]
            LLM["llm.js + byok.js\n+ openrouter/otari connect"]
            Remote["remote.js + mcp.js\n+ action-transport.js"]
            Trace["trace.js (TraceBus)"]
        end

        UI --> Pages
        Pages --> Adapters
        RuntimeClient --> Engine
        ValidatorEngine --> Kernel
        SiteActions --> Engine
        Engine --> Kernel
        Engine --> LLM
        Engine --> Remote
        Engine --> Trace
    end

    subgraph External["External Web (CORS + Consent Required)"]
        Peer["Peer Agentic Websites\n(agent-manifest.json,\n.network.json, bridge/)"]
        Provider["OpenAI-Compatible LLM Router\n(Otari / OpenRouter / OpenAI /\nAnthropic / Ollama)"]
        MCP["CORS-Enabled MCP Servers"]
    end

    Remote -- "GET (credentials: omit)\nafter Consent Card" --> Peer
    Remote -. "Hidden iframe / popup\n(nsdeploy-actions-v1)" .-> Peer
    LLM -- "POST /chat/completions\n(Bearer key only here)" --> Provider
    Remote -- "HTTP(S) after Consent" --> MCP
```

---

## 2. Reusable Assets from `agentic-web/`

Nothing in `agentic-web/` is edited. We **copy** the official runtime and generated files verbatim and reuse the CLI scripts for build-time verification.

| Official Asset | Where Used in AgentHub AI | Reuse Strategy |
| --- | --- | --- |
| `skills/agentify-website/runtime/` | `public/runtime/` | Copy verbatim (Apache 2.0, patched nsdeploy commit `53a787c`). Loaded via runtime native ESM dynamic import so Vite does not bundle/alter `sandbox-worker.js` or relative imports. |
| `runtime/hocon.js` (`parseHocon`) | Validator + Runtime | Parse both JSON and HOCON network definitions using the exact browser parser. |
| `runtime/kernel.js` (`AgentNetwork`, `validateNetwork`, `filterConfig`, `allowedDownstreamSly`, etc.) | Validator + Runtime | Same graph compilation, front-man detection, missing-ref detection, and `sly_data` filter rules as the reference runtime. |
| `runtime/engine.js` (`Engine`, `manifestAllowsPeer`, `selectTopRouter`) | Playground & A2A Collab | Orchestrates local + peer networks, deadline clock, budgets, consent/confirmation callbacks. |
| `runtime/trace.js` (`TraceBus`) | Activity & Execution Logs | Subscribed via `EventTarget` (`"event"`) to stream live spans + export redacted JSON traces ("HAR for agents"). |
| `runtime/byok.js`, `openrouter-connect.js`, `otari-connect.js` | LLM Settings | Official BYOK storage + OAuth PKCE sign-in buttons (no app registration required). |
| `runtime/remote.js` (`RemoteRegistry`, `fetchManifest`) | Discovery + Peer Loading | Exact URL-to-`(folder, name)` resolution & cycle/depth checking (`maxDepth: 5`). |
| `runtime/action-transport.js` + `templates/bridge/action-bridge.html` | `public/bridge/` | Standard cross-origin bridge so other hackathon sites can query AgentHub AI. |
| `scripts/build_network.mjs` | Build script / validation step | Compiles `agenthub.hocon` → `public/agenthub.network.json`, `agent-mcp.json`, `.well-known/*`, `bridge/*`, and validates with `--check`. |
| `conformance/check_site.mjs` | QA / Final Verification | Run locally and against live Vercel URL before submission (`--local-site` + live HTTPS check). |
| `docs/agentic_websites.md` & `examples/*_agentified/` | Curated Registry seed | Real, verified URLs (Marrow Point examples + selected public hackathon sites). |

---

## 3. Repository & Directory Structure

```text
agenthub-ai/
├── agenthub.hocon                  # Source of truth for AgentHub AI's own 2-agent network
├── vercel.json                     # CORS headers, worker CSP, bridge framing, SPA rewrites
├── index.html
├── vite.config.ts                  # Add @tailwindcss/vite plugin
├── package.json                    # Existing deps: react, router, tailwind v4, lucide, ajv
├── public/                         # Served verbatim by Vite & Vercel (NOT bundled)
│   ├── agent-manifest.json         # Official manifest (front_man: agenthub_assistant)
│   ├── agenthub.network.json       # Generated by build_network.mjs
│   ├── links.json                  # Default named peer links (empty or verified peers)
│   ├── agent-mcp.json              # Generated by build_network.mjs
│   ├── .well-known/
│   │   ├── nsdeploy.json           # Generated discovery metadata
│   │   └── nsdeploy-agent.json     # Generated MCP capability metadata
│   ├── bridge/
│   │   ├── action-bridge.html      # Generated by build_network.mjs (frameable!)
│   │   ├── agent-manifest.json     # Generated bridge manifest
│   │   └── bridge-actions.js       # Read-only public hub actions (callerOrigins: ["*"])
│   └── runtime/                    # Verbatim copy of agentic-web/skills/agentify-website/runtime/
├── src/
│   ├── main.tsx
│   ├── index.css                   # Tailwind v4 (@import "tailwindcss";) + design tokens
│   ├── App.tsx                     # Router shell + global providers (Runtime, Registry, Trace, Settings)
│   ├── types/
│   │   ├── agentic.ts              # Manifest, Network, ValidationReport, RegistryEntry, TraceEvent types
│   │   └── runtime.d.ts            # TypeScript ambient signatures for /runtime/*.js
│   ├── data/
│   │   └── seedRegistry.ts         # Curated verified agentic sites (with source attribution)
│   ├── lib/
│   │   ├── runtimeLoader.ts        # Dynamic import("/runtime/index.js") wrapper (browser-only)
│   │   ├── specValidator.ts        # Pure TS validator implementing Stage 1 rules (M1–M5, L1, N1–N12, F1, R1)
│   │   ├── secretScanner.ts        # Key/bearer regex scan matching conformance/secret_scan.mjs patterns
│   │   ├── registryStore.ts        # Seed data + localStorage CRUD + URL import/export
│   │   ├── discoveryFetcher.ts     # Safe GET with credentials: "omit", timeout, URL normalization
│   │   ├── hubActions.ts           # Registers AgentHub AI's own website_* tools + bridge-safe helpers
│   │   └── traceFormatter.ts       # Secret-scrubbing + structured span grouping + JSON export
│   ├── context/
│   │   └── AgentHubContext.tsx     # Shared state: active Engine, TraceBus events, Registry, BYOK status, pending dialogs
│   ├── components/
│   │   ├── Layout.tsx              # Sidebar/topbar shell, live LLM status pill, navigation
│   │   ├── ConsentModal.tsx        # Custom onConsent card (full scheme/host, full request, PII notice)
│   │   ├── ConfirmActionModal.tsx  # Custom onActionConfirm dialog for irreversible actions
│   │   ├── StatusBadge.tsx         # PASS / WARN / REVIEW / FAIL / INFO badges
│   │   └── JsonCodeView.tsx        # Readable formatted JSON/HOCON viewer with copy button
│   └── pages/
│       ├── RegistryPage.tsx        # Browse, search, filter, inspect, import URL, launch in Playground
│       ├── ValidatorPage.tsx       # Validate by URL or pasted JSON/HOCON (zero-key!)
│       ├── PlaygroundPage.tsx      # Interactive chat + A2A peer target switcher + tool/action panel
│       ├── LogsPage.tsx            # Live TraceBus timeline, filter by kind/status, JSON export
│       └── SettingsPage.tsx        # BYOK provider presets, Otari/OpenRouter OAuth, Delete Setup
├── PROJECT_PLAN.md
├── ARCHITECTURE.md
└── SPEC_COMPLIANCE.md
```

> **Why `public/runtime/` loaded via native ESM dynamic import (`import(/* @vite-ignore */ "/runtime/index.js")`)?**
> 1. Keeps the official runtime **100% unchanged** and auditable.
> 2. Ensures `sandbox-worker.js` is served at `/runtime/sandbox-worker.js` with its dedicated CSP header.
> 3. Avoids Vite/Rollup bundling issues with dynamic imports inside `engine.js` and `action-transport.js`.
> 4. Allows `conformance/check_site.mjs` and external tools to verify the exact runtime layout.

---

## 4. AgentHub AI's Own Agent Network (`agenthub.hocon`)

To satisfy MVP Spec §6 (multi-agent network + grounded capability + irreversible confirmation) and pass Stage 1 conformance, AgentHub AI publishes its own **3-agent network** (implemented in `agenthub.hocon` → `public/agenthub.network.json`):

- **Network name:** `agenthub`
- **Front agent (`front_man`):** `task_coordinator` — interprets tasks, delegates catalog/URL discovery to `discovery_agent`, delegates auditing/stats to `validation_agent`, calls `website_get_hub_state`, and calls `website_register_agent` (`irreversible`, asks visitor first).
- **Specialist 1:** `discovery_agent` — calls `website_search_registry`, `website_get_network_details`, and `website_discover_network`.
- **Specialist 2:** `validation_agent` — calls `website_validate_spec` (powered by official `parseHocon` + `AgentNetwork` + `validateNetwork`) and `website_get_execution_summary`.
- **Registered Local Site Actions (`actions.agentTools`):**

| Action Name | Effect | Description | Bridge-Shared? |
| --- | --- | --- | --- |
| `get_hub_state` | `read` | Returns catalog summary, counts, and platform limits (public data only). | Yes (`callerOrigins: ["*"]`) |
| `search_registry` | `read` | Searches registered agents by keyword, capability, tag, or status. | Yes (`callerOrigins: ["*"]`) |
| `get_network_details` | `read` | Retrieves stored metadata for a registered network. | Yes (`callerOrigins: ["*"]`) |
| `discover_network` | `read` | Fetches and parses a public HTTPS manifest/network (`credentials: "omit"`). | No (local-only) |
| `validate_spec` | `read` | Runs deterministic MVP Profile 0.3 validation via official runtime modules. | Yes (`callerOrigins: ["*"]`) |
| `get_execution_summary` | `read` | Returns non-sensitive activity log counts (never exposes API keys). | No (local-only) |
| `register_agent` | `irreversible` | Saves a user-provided agent network URL into browser-local registry storage. **Requires confirmation dialog** (`P4 page.asks`). | No (local-only) |

> **Why make `register_agent` `irreversible`?** Requiring explicit visitor confirmation ensures AgentHub AI demonstrates user-owned writes (`§3.1`, `§5`) and passes Stage 1 `P4 page.asks` deterministically.

---

## 5. Key Data Flows & Design Decisions

### 5.1 Zero-Key vs. BYOK Flows

- **Zero-key (immediate value, no key required):**
  - Registry & Discovery (browse curated sites, inspect fetched manifests/networks/graphs).
  - Spec Validator (paste JSON/HOCON or fetch a CORS-enabled URL → instant structured report + check codes + fix tips).
  - Activity Logs (records discovery & validation events even before any LLM call).
- **BYOK (optional, user-controlled):**
  - Default router preset: **Hosted Otari** (`https://api.otari.ai/api/v1`, model `alibaba/qwen3.8-flash`), matching the official reference repository.
  - Also supports **OpenRouter** (including free `:free` models & OAuth PKCE), **OpenAI**, **Anthropic** (browser opt-in header handled by `runtime/llm.js`), **LiteLLM**, and local **Ollama** (dev only).
  - **Delete Setup** button clears `localStorage` profiles and loopback cookies cleanly.

### 5.2 Custom Consent & Confirmation Callbacks (Spec §3.1, §3.2, §5)

Instead of relying on the bare DOM `mountApp` UI, React binds directly to the official `Engine` instance:
- `engine.onConsent = (info) => openConsentModal(info)`
  - Displays full scheme + origin (not just host), peer label, **full request text** (highlighting the first 140 chars for parity with standard cards), estimated cost disclaimer, and PII warning.
  - Buttons: **Allow once** (`"allow"`), **Allow for this session** (`"always"`), **Decline** (`"decline"`).
  - Initial focus goes to the modal heading (never a confirm button) to prevent accidental Enter approval.
- `engine.onActionConfirm = (items) => openConfirmModal(items)`
  - Displays action name, origin, effect (`irreversible`), human-readable summary, and expandable raw JSON arguments.
  - Initial focus goes to the heading; Escape resolves `false` (cancelled).

### 5.3 Conformance Testability (`data-agent-check`)

Per `agentic-web/conformance/how_it_works.md`, our Playground & Settings controls include explicit `data-agent-check` attributes so `check_site.mjs` reliably discovers them regardless of custom React/Tailwind styling:
- `data-agent-check="key"` on the API key input
- `data-agent-check="key-save"` on the Save / Apply button
- `data-agent-check="input"` on the chat message textarea
- `data-agent-check="send"` on the Send button

*(Key input and Save button are also reachable with clear labels and no login wall.)*

### 5.4 Peer Execution Mode in Playground

Two simple modes inside **Playground** (no complex visual DAG builder needed for 3 days):
1. **Hub Assistant Mode (default):** Runs AgentHub AI's own `agenthub` network (`agenthub_assistant` → `spec_inspector` + `website_*` actions + optional peer hand-off to approved sites).
2. **External Peer Runner Mode:** User picks any validated site from the Registry and boots a fresh `Engine({ originUrl: peerBase, ... })` pointed at that peer's manifest (using the **visitor's** active router/key, never leaking the key to the peer!). Shows clear consent banner before loading a third-party network and surfaces runtime errors/cycles/depth limits cleanly.

> **Decision on `peer_policy` for `agenthub.network.json`:** Start with `mode: "closed"` and a small list of verified CORS-enabled hackathon peers in `allowed_peers` (e.g., if linked during Day 2). The **External Peer Runner Mode** in the UI is explicitly user-initiated with a Consent Modal for *any* HTTPS peer URL in the Registry — this satisfies both strict default `peer_policy` compliance (M5) and open collaboration across any site on the web!

### 5.5 Vercel Deployment Configuration (`vercel.json`)

```json
{
  "headers": [
    {
      "source": "/(agent-manifest\\.json|agenthub\\.network\\.json|links\\.json|agent-mcp\\.json)",
      "headers": [{ "key": "Access-Control-Allow-Origin", "value": "*" }]
    },
    {
      "source": "/.well-known/(nsdeploy\\.json|nsdeploy-agent\\.json)",
      "headers": [{ "key": "Access-Control-Allow-Origin", "value": "*" }]
    },
    {
      "source": "/runtime/sandbox-worker.js",
      "headers": [
        {
          "key": "Content-Security-Policy",
          "value": "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'"
        }
      ]
    }
  ],
  "rewrites": [
    {
      "source": "/((?!agent-manifest\\.json|agenthub\\.network\\.json|links\\.json|agent-mcp\\.json|\\.well-known/|bridge/|runtime/|assets/).*)",
      "destination": "/index.html"
    }
  ]
}
```

> **Note:** Check on deploy that `/bridge/action-bridge.html` has **no** `X-Frame-Options` or `frame-ancestors` header so peer sites can frame it. Also verify `vite build` does not drop `.well-known/` dotfiles from `public/` (Vite copies dotfiles, confirm in `dist/`).

---

## 6. Explicit Non-Goals (Out of Scope for 3 Days)

- No backend server, database, or user authentication.
- No custom server-side CORS proxy (honest reporting of browser CORS limits instead).
- No drag-and-drop visual workflow DAG editor.
- No fabricated or non-spec protocols, custom manifest schemas, or server-side agent execution.
- No third-party analytics or tracking scripts (protects visitor BYOK keys).
- No automatic scraping of arbitrary sites.
