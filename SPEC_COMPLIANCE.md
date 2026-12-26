# AgentHub AI — Open Agentic Web Specification Compliance

> Based on direct analysis of the official reference repository [`agentic-web/`](../agentic-web/) — **Minimum Viable Specification for a Worldwide Agentic Web, MVP Profile 0.3** (18 November 2026, Cognizant AI Lab).
>
> **Reference repo status:** Read-only. Nothing inside `agentic-web/` will be modified.

> **Conformance Status (2026-12-26):**
> - Official Stage 1 **File Checks (`S1`, `M1–M5`, `L1`, `N1–N12`, `F1`, `R1`)**: **21/21 PASS** (`S2` `WARN` locally on loopback HTTP — HTTPS required on Vercel).
> - Official `build_network.mjs --check` & `check_partner.mjs`: **PASS**.
> - Automated QA suite (`npm test`): **13/13 PASS**.
> - Official Stage 1 **Page Checks (`P1–P6`)**: **BLOCKED in sandbox** (Chrome crashpad failed to launch) — must be run outside sandbox before submission. See [`TESTING_REPORT.md`](TESTING_REPORT.md) and [`MANUAL_TESTING.md`](MANUAL_TESTING.md).

---

## 1. Specification Summary

The Open Agentic Web MVP Profile 0.3 defines **three core tenets** plus cross-cutting security/privacy rules using ordinary web technologies (HTTPS, CORS, ES modules, JSON, JSON Schema, MCP). No new transport protocol, central registry, or server-side agent runtime is required.

| Tenet | Core Requirement | Key Artifact / Mechanism |
| --- | --- | --- |
| **1. Common Multi-Agent Representation** (§2) | Declarative, data-only agent network following the Neuro SAN Agent Network HOCON model (JSON is a valid serialization). No local includes, `${...}` substitutions, or publisher-only file paths. | `<network>.network.json` (resolved from `.hocon`) |
| **2. Browser Execution & Site Composition** (§3) | Executable in a standard browser via JS. Validates before calling any model. Peer sites are loaded **fetch-and-run-locally** (NOT remote RPC) after visitor consent. | `agent-manifest.json`, `links.json`, browser runtime (`skills/agentify-website/runtime/`) |
| **3. Pluggable Inference** (§4) | Agent graph is decoupled from the LLM router. Supports publisher-funded default routers and/or visitor Bring-Your-Own-Key (BYOK). User key goes **only** to the selected router. | `llm_router` manifest block, OpenAI-compatible Chat Completions API |

---

## 2. Mandatory Public Files & Schemas

The spec does **not** ship a formal JSON Schema file for `agent-manifest.json`. Mandatory fields are defined normatively in MVP Spec §2–§5 and enforced by `agentic-web/conformance/manifest_rules.mjs` and `network_rules.mjs`.

### 2.1 `agent-manifest.json` (Mandatory, §3.3)

Served at the site base folder (e.g., `https://agenthub-ai.vercel.app/agent-manifest.json`) via public `GET` with `Access-Control-Allow-Origin: *`.

| Field | Required | Format / Rules | Purpose |
| --- | --- | --- | --- |
| `networks` | **Yes** | Non-empty array (max 20 in Stage 1 checker). Unique `name`. | Lists published networks on this origin/subpath. |
| `networks[].name` | **Yes** | Non-empty string. Use ASCII `[A-Za-z0-9._-]` for runtime safety (R1). | Exact lookup key for URL-based peer resolution. |
| `networks[].front_man` | **Yes** | Non-empty string matching an **agent** (not coded/toolbox tool) in the network. | Public entry point agent. |
| `networks[].hocon` | **Yes** | Relative path (e.g., `./agenthub.network.json`) or HTTPS URL. | Location of the resolved network definition. |
| `networks[].description` | Recommended | Single sentence shown to visitors before a key is set. | Human-readable summary. |
| `networks[].sample_queries` | Recommended | `string[]` | Public metadata for discovery/directories. |
| `brand` | Recommended | String | Display name in chat UI & consent prompts. |
| `llm_router` | **Yes*** | `{ base_url, byok_router, mock, publisher_funded? }` | Default or BYOK inference path (*if absent, M4 is `REVIEW`, settled by page check P1). |
| `allowed_peers` / `peer_policy` | **Yes*** | `allowed_peers: string[]` (exact origins); `peer_policy: { mode: "closed" \| "open", deny_origins: [] }` | Outbound origin policy (*if absent, M5 is `REVIEW`, settled by page check P5). |
| `actions` | Optional (needed for site tools) | `{ version: 1, module: "./site-actions.js", bridge: "./bridge/action-bridge.html", agentTools: string[] }` | Registers local `website_<name>` tools & cross-origin bridge. |
| `linking` | Optional | `{ protocol: "nsdeploy-link/v1", exports: [...], imports: [], link_updates: { mode: "browser-local" } }` | Exported network metadata & aliases. |
| `agent_mcp` | Optional | `{ protocol: "nsdeploy-agent-mcp/v1", network, front_man, available: false, reason }` | Declares whether a server-side MCP facade exists. |
| `deployment` | Recommended | `{ mode: "static", self_contained_runtime: true, browser_mock: false, direct_byok: true, direct_mcp_requires_cors: true, public_mcp_facade: false }` | Static hosting flags. |
| `theme` | Optional | `{ primary: "#hex" }` | Sets `--ns-primary` in reference runtime UI. |

> **Important (Spec vs. Reference Runtime):**
> - The reference runtime checks `allowed_peers` (top-level array of exact origins) unless `peer_policy.mode === "open"`. Wildcards like `https://*.github.io` trigger warnings (M5) because matching is exact.
> - `llm_router.publisher_funded: true` tells the runtime to send **no** `Authorization` header to `base_url`, and never send a visitor's key there; adding a key switches to `byok_router` (must be a different URL).
> - Never use `actions.agentTools` objects — the reference runtime only converts **strings** in `actions.agentTools` into `website_<name>` tools (R1).

### 2.2 `<network>.network.json` (Mandatory, §2.1–§2.2, §3.3)

Canonical data model: Neuro SAN Agent Network HOCON reference, serialized as resolved JSON.

| Field | Required | Rules |
| --- | --- | --- |
| `metadata.description` | Recommended | Short network summary (plus optional `sample_queries`). |
| `llm_config.model_name` | Recommended | Hint only (e.g., `alibaba/qwen3.8-flash` for hosted Otari). Caller's active router/model policy overrides it when run as a peer. |
| `max_steps` | Recommended | Integer step cap per invocation (runtime default: `12`). |
| `cruse` | Optional | `{ version: 1 }` enables `render_cruse` generative UI tool. |
| `link_labels` | Required if calling peers | Map of exact peer network URL → human-readable label for consent cards. |
| `commondefs.replacement_strings` | Optional | Reusable `{placeholder}` strings. Single-pass expansion only (no nested placeholders). |
| `tools` | **Yes** | Non-empty array of agents, coded tools (`class`), and toolbox tools (`toolbox`). Must contain **at least 1 agent** with `instructions` (N5, N7). |
| `tools[].name` | **Yes** | Unique within this network. |
| `tools[].function.description` | Recommended | Tool/agent description used by callers/LLM (warns if missing, N5). |
| `tools[].function.parameters` | Recommended | JSON Schema describing inputs (standard pattern: `{ type: "object", properties: { request: { type: "string" } }, required: ["request"] }`). |
| `tools[].instructions` | **Yes** (for LLM agents) | Public prompt instructions. **Never place secrets or confidential logic here.** |
| `tools[].tools` | Optional | Array of references: local agent name, toolbox/coded tool name, `website_<action>`, full peer network URL string, `links.json` symbolic name, or MCP descriptor object `{ url, tools? }`. |
| `tools[].allow` | Optional | Private context (`sly_data`) rules: `to_downstream.sly_data`, `to_upstream.sly_data`, `from_downstream.sly_data`, or plain `sly_data`. Values **must** be `string[]`, `{ field: true\|false\|"rename" }`, or `false`. `true` and `"*"` **FAIL** (N11). |

**Toolbox Agent Requirement (Reference Runtime):**
When using the current `skills/agentify-website/runtime/`, every `website_<action>` referenced in an agent's `tools` array **must also** have a corresponding toolbox entry in top-level `tools`:
```json
{ "name": "website_list_agents", "toolbox": "website_list_agents" }
```
`build_network.mjs` generates these automatically from the `.hocon` source.

> **Compatibility caveat:** Older runtimes (prior to toolbox agents) throw `"Duplicate website tool"` if a network lists shared bridge actions this way. Any peer calling AgentHub AI should use the current patched runtime.

### 2.3 `links.json` (Optional, §3.3)

Publisher-owned default map binding symbolic names to concrete peer network URLs:
```json
{
  "version": 1,
  "networks": {
    "agenthub": {
      "example_alias": "https://peer.example/peer_network"
    }
  }
}
```
Visitor overrides are strictly browser-local (`localStorage`), never written back to the published file.

### 2.4 Generated Optional Discovery & Bridge Files

Built automatically by `skills/agentify-website/scripts/build_network.mjs`:

| File | Purpose | CORS Needed? |
| --- | --- | --- |
| `agent-mcp.json` | Copy of manifest `agent_mcp` metadata | Yes (`*`) |
| `.well-known/nsdeploy.json` | Copy of manifest `linking` metadata | Yes (`*`) |
| `.well-known/nsdeploy-agent.json` | Copy of manifest `agent_mcp` metadata | Yes (`*`) |
| `bridge/action-bridge.html` | Loaded by peer callers inside a hidden `<iframe>` | No, **must allow framing** (no `X-Frame-Options` / restrictive `frame-ancestors`) |
| `bridge/agent-manifest.json` | Points bridge frame at `./bridge-actions.js` | Same-origin only |
| `bridge/bridge-actions.js` | Optional read-only actions shared with peers (`availability: "bridge"`, `callerOrigins: [...]`) | Same-origin only |

> **A2A note:** Spec §3.3 permits an optional `/.well-known/agent-card.json` for A2A clients, but the reference runtime does **not** consume it. We do not need to invent or require it for MVP conformance.

---

## 3. Discovery & Communication Protocols

### 3.1 Agent Discovery (No Central Registry Required)

1. **URL Convention (§3.2):** `https://<host>/<path>/<network_name>` → strip final path segment to get `<base>` → `GET <base>/agent-manifest.json` with `credentials: "omit"` → match `networks[].name === <network_name>` **exactly** (fail closed if missing) → resolve `hocon` relative to `<base>` → fetch & validate.
2. **HTML Discovery Fallback (conformance S1):** `<link rel="agent-manifest" href="...">` on the same origin, or links to `agent-manifest.json` inside/below the page folder.
3. **Named Links (§3.3):** Resolved via `links.json` (publisher defaults) or caller-origin `localStorage` overrides.
4. **Community Lists:** [`agentic-web/docs/agentic_websites.md`](../agentic-web/docs/agentic_websites.md) (PR-based directory of ~60+ live hackathon sites) and optional [NANDA Index](https://nandaindex.org/).

### 3.2 Agent-to-Agent Communication (Fetch-and-Run-Locally, §3.2)

- **Not remote RPC:** Calling a peer fetches its `agent-manifest.json`, `.network.json`, and `links.json`, compiles them in the **caller's browser**, and runs the peer's front agent using the **caller's active LLM router, model, key, and step limits**.
- **Consent Gate:** Before any third-party fetch or call, the runtime triggers `onConsent` showing peer label, host, and request preview (first 140 chars). Declining sends nothing.
- **Peer Isolation:**
  - The peer **never** receives the visitor's API key.
  - The peer **never** receives the caller's chat history.
  - The peer **never** receives `sly_data` unless explicitly allowed by name on both sides (`to_downstream` / `to_upstream` / `from_downstream`).
  - The peer **never** gets the caller page's local site actions.
- **Hard Execution Limits (`runtime/engine.js`, `runner.js`, `remote.js`):**
  - Max nesting depth: `5` (including caller site)
  - Max partner calls per user turn: `4`
  - Max calls to the same partner per turn: `1`
  - Max internal agent calls per turn: `24`
  - Turn wall-clock deadline: `90s` (`DeadlineClock`, paused while visitor dialogs/consent cards are open)
  - Default `max_steps` per agent: `12`

### 3.3 Cross-Origin Site Actions (`nsdeploy-actions-v1`, Extension §7)

Implemented in `runtime/action-transport.js`:
- **Read actions** shared via `bridge/bridge-actions.js` execute in a hidden sandboxed `<iframe sandbox="allow-scripts allow-same-origin">` on the **partner's origin** using `window.postMessage` handshake + dedicated `MessageChannel`.
- **Write / irreversible actions** shared via `bridge/` open a popup window on the **partner's origin** where the partner's own form/confirmation runs (`confirmsInWindow: true`), with a 180s timeout.
- **Security:** `callerOrigins` is checked against the top page's origin (where the browser runs the runtime). Never share write actions with `"*"`.

### 3.4 Inference Protocol (OpenAI-Compatible, §4)

- `POST <router>/chat/completions` (streaming SSE, `Authorization: Bearer <key>` unless `publisher_funded: true`)
- `GET <router>/models` (used for model verification)
- Anthropic direct browser calls add header `anthropic-dangerous-direct-browser-access: true` (handled by `runtime/llm.js`).
- Browser-friendly OAuth PKCE helpers in runtime: `OpenRouterConnect` (`openrouter-connect.js`) and `OtariConnect` (`otari-connect.js`).
- Supported CORS-enabled providers documented in `docs/providers/providers.md`: Hosted Otari (`https://api.otari.ai/api/v1`, EU `https://eu.api.otari.ai/api/v1`, default model `alibaba/qwen3.8-flash`), OpenAI (`https://api.openai.com/v1`), OpenRouter (`https://openrouter.ai/api/v1`), Anthropic (`https://api.anthropic.com/v1`), self-hosted LiteLLM, local Ollama (`http://127.0.0.1:11434/v1`).

### 3.5 MCP Protocol (§3.1, §3.4)

- Baseline tool/data protocol via HTTP(S) (`runtime/mcp.js`).
- Requires visitor consent before discovery/call on third-party origins.
- `mcp.js` refuses HTTP redirects (fail closed) so peer-policy origin checks cannot be bypassed.
- Requires CORS headers on the MCP endpoint for direct browser calls.

---

## 4. Official Conformance Checks (Stage 1 — All 28 Checks)

From `agentic-web/conformance/criteria.mjs`:

| Code | ID | Spec | Basis | What It Verifies | AgentHub AI Strategy |
| --- | --- | --- | --- | --- | --- |
| **S1** | `site.url` | §3.2, §3.3 | spec | URL leads to `agent-manifest.json` | Serve `/agent-manifest.json` at root |
| **S2** | `site.https` | §3.2, §3.3 | spec | HTTPS in production (loopback HTTP allowed locally) | Vercel HTTPS deployment |
| **M1** | `manifest.read` | §3.3 | spec | Manifest is valid public JSON object | Static file in `public/agent-manifest.json` |
| **M2** | `manifest.cors` | §3.2, §3.3 | spec | `Access-Control-Allow-Origin: *` on manifest | Configured in `vercel.json` headers |
| **M3** | `manifest.networks` | §3.3 | spec | `networks[]` has unique `name`, `front_man`, `hocon` | Single network `agenthub` (extensible) |
| **M4** | `manifest.router` | §3.3, §4 | relaxed | Default or BYOK `llm_router` declared | `base_url` + `byok_router` set to hosted Otari |
| **M5** | `manifest.peer_policy` | §3.3 | spec | `allowed_peers` / `peer_policy` declared | `mode: "open"` (registry/discovery tool) OR curated `allowed_peers` + deny list* |
| **L1** | `links.read` | §3.3 | spec | `links.json` is valid JSON with CORS | Static `public/links.json` with CORS header |
| **N1** | `network.read` | §3.3 | spec | `hocon` URL returns 200 HTTPS | `public/agenthub.network.json` |
| **N2** | `network.cors` | §3.2, §3.3 | spec | CORS `*` on network JSON | Configured in `vercel.json` headers |
| **N3** | `network.parse` | §2, §3.3 | spec | Valid JSON or HOCON object | Generated by `build_network.mjs` |
| **N4** | `network.data_only` | §2, §2.2 | spec | No `${...}` substitutions or local file paths | Verified by `build_network.mjs --check` |
| **N5** | `network.agents` | §2.1, §6 | relaxed | ≥1 agent with unique name (2+ ideal per §6) | **PASS** — **3 agents:** `task_coordinator` (`front_man`) + `discovery_agent` + `validation_agent` |
| **N6** | `network.front_agent` | §1.2, §3.1, §3.3 | spec | `front_man` is an agent (not tool) | **PASS** — `task_coordinator` has `instructions`, no `class`/`toolbox` |
| **N7** | `network.model` | §2.1, §6 | spec | ≥1 agent has `instructions` | Both agents have grounded instructions |
| **N8** | `network.references` | §2.1, §3.1 | relaxed | All tool refs resolve | Local agent + toolbox `website_*` tools |
| **N9** | `network.peers` | §3.2 | relaxed | Peer URLs use HTTPS & end in network name | Any pre-linked peer URLs verified via `check_partner.mjs` |
| **N10** | `network.grounded` | §6 | relaxed | Grounded capability declared | `actions.agentTools` + `website_*` tools |
| **N11** | `network.private_context` | §2.1, §3.2, §5 | spec | `sly_data` rules name explicit fields (no `true` / `"*"`) | Explicit `false` or named field lists |
| **N12** | `network.coded_tools` | §2.2, §5 | spec | Coded tools require `coded_tools.bundle` | No coded tools used (pure declarative + site actions) |
| **F1** | `files.secrets` | §4 | spec | Zero API keys / bearer tokens in public files | No secrets committed or published |
| **R1** | `runtime.reference` | — | reference | Reference runtime loads & starts at `front_man` | Exact reuse of official `runtime/` + `build_network.mjs` |
| **P1** | `page.runs` | §3, §6 | spec | Browser sends model request with published agent instructions | Live Playground runs official `Engine` + `data-agent-check` marks |
| **P2** | `page.model` | §3, §6 | spec | Real model accepts page request | Standard OpenAI-compatible payload via `runtime/llm.js` |
| **P3** | `page.grounded` | §6 | relaxed | Agent invokes offered capability | Read/write/irreversible `website_*` actions registered on load |
| **P4** | `page.asks` | §3.1 | relaxed | Irreversible actions ask visitor first & abort on decline | Custom confirmation modal wired to `engine.onActionConfirm` |
| **P5** | `page.partner` | §3.2, §4 | relaxed | Consent prompt before contacting partner, aborts on decline | Custom consent card wired to `engine.onConsent` |
| **P6** | `page.key` | §4 | spec | Visitor key sent ONLY to selected LLM router | Handled directly by official `runtime/llm.js` & `byok.js` |

> *Design decision for M5: We recommend `peer_policy: { mode: "closed", deny_origins: [] }` by default with verified hackathon demo peers in `allowed_peers` (or explicitly documented `mode: "open"` if arbitrary user-submitted URLs need to be invoked from the chat agent without reloading — see `ARCHITECTURE.md` §5). Note that the **Validator / Inspector UI** fetches public manifests directly as a zero-key diagnostic tool with `credentials: "omit"` and user-initiated URL submission, separate from autonomous agent tool calls.

---

## 5. How AgentHub AI Differentiates in the Existing Ecosystem

Analysis of `agentic-web/docs/agentic_websites.md` shows existing community projects already cover individual pieces (e.g., *Agent Atlas*, *TrustDesk*, *Gatehouse*, *Pinned*, *Rayo*, *Knot Verified* for directories/auditing/pinning).

**AgentHub AI's value proposition** for a 3-day hackathon build is **one cohesive, developer-friendly open-source workbench** combining:
1. **Zero-key Discovery Registry** (browse & search curated official + live community sites, import custom URLs).
2. **Deterministic In-Browser Spec Validator** (checks M1–M5, L1, N1–N12, F1, R1 with exact codes & fix hints, powered directly by official `kernel.js` + `hocon.js`).
3. **Interactive Agent Playground** (runs **any** valid local or CORS-enabled remote agent network in the visitor's browser using the official patched nsdeploy runtime).
4. **Live Agent-to-Agent Collaboration** (demonstrates consent-gated peer delegation, `sly_data` isolation, and origin boundary enforcement).
5. **Structured Execution Trace ("HAR for Agents")** (real-time view & JSON export of `TraceBus` spans, consent decisions, tool calls, and errors — with zero secret leakage).
6. **Spec-Compliant Self-Hosting** (AgentHub AI itself passes Stage 1 checks and exposes read-only public registry/validation actions via its own `bridge/`).

---

## 6. Browser Security, CORS & Interoperability Limitations

Every constraint below comes directly from MVP Profile 0.3 or `agentic-web/skills/agentify-website/`:

1. **Browser CORS opacity:** Client-side `fetch()` cannot inspect `Access-Control-Allow-Origin` headers on blocked responses — failures surface as opaque `TypeError: Failed to fetch`. Therefore, AgentHub AI's in-browser validator **cannot** fully replace `node conformance/check_site.mjs` for CORS header diagnostics, HTTP downgrade redirects, `X-Frame-Options` detection, or headless Chrome page checks (`P1–P6`). The UI must clearly label browser-checkable vs. CLI-only checks.
2. **Mixed content:** HTTPS deployments (Vercel) cannot fetch `http://` peers, MCP servers, or local LLM servers (Ollama) except loopback in local browsers that permit it.
3. **Loopback key cookie sharing:** `runtime/byok.js` mirrors BYOK keys into a host cookie for 180 days on `localhost`, `127.0.0.1`, and `[::1]`. Any local page on the same hostname (any port) can read it. Local multi-site testing MUST use distinct hostnames (`127.0.0.1`, `localhost`, `[::1]`).
4. **Origin-level XSS boundary:** Stored `localStorage` BYOK keys are readable by any JS on the same origin. Mitigation: zero unnecessary third-party scripts, strict CSP where possible, and compatibility with Trusted Types (`agentify-website` policy).
5. **No timeout on peer artifact fetches:** `runtime/remote.js` does not set an `AbortController` timeout on `fetchManifest`/`fetchText`. A hanging partner server stalls the turn until reload. (We can surface a clear warning/stop hint in our Playground UI and optionally abort at the UI layer.)
6. **`write` vs. `irreversible` confirmation gap:** `runtime/runner.js` runs `effect: "write"` tools **without** asking the user (only `effect: "irreversible"` opens the confirmation dialog). Spec §3.1 recommends confirmation before writes as well. AgentHub AI marks any persistent/export/mutating registry action as `irreversible` and documents this runtime behavior explicitly.
7. **Consent card limitations:** Reference consent UI previews only the first **140 characters** of a delegated request, omits the URL scheme, and underestimates token cost (~200 est. vs ~2,500 actual in multi-step runs). `"Always allow"` covers the host until page reload. We will build a richer custom `onConsent` card in React that shows full scheme + origin, **full** request text (expandable), explicit PII reminder, and realistic cost note.
8. **Untrusted peer instructions:** Declarative JSON prevents code execution, but peer `instructions` can still contain indirect prompt injection. Schema validation ≠ trust.
9. **Private context (`sly_data`) vs. request text:** `sly_data` is deny-by-default and never enters LLM payloads, **but** the natural-language request string written by an agent *is* sent to the peer and is not automatically scrubbed by the runtime.
10. **Framing requirement for bridges:** `/bridge/action-bridge.html` must NOT send `X-Frame-Options: DENY/SAMEORIGIN` or restrictive `frame-ancestors`. If a partner blocks framing, `ActionBridgeClient` waits 10s then falls back to a popup window (120s timeout).
11. **MCP redirects blocked:** `runtime/mcp.js` refuses redirects (fail closed).
12. **Static deployment routing:** Vercel SPA rewrites must **exclude** `/agent-manifest.json`, `/*.network.json`, `/links.json`, `/agent-mcp.json`, `/.well-known/*`, `/bridge/*`, and `/runtime/*` so raw JSON/JS assets are served directly with exact MIME types and headers.
13. **Tab-scoped execution:** Agents live only while the tab is open — no background scheduling or durable queues.
