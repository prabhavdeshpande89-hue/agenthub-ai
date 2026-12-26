# AgentHub AI — 3-Day Hackathon Implementation Plan

> **Goal:** Ship a polished, open-source, spec-compliant **AgentHub AI** web app deployed on Vercel within 3 days — reusing the official `agentic-web` browser runtime verbatim, requiring zero backend services, and passing Stage 1 conformance checks.
>
> **Status:** Runtime integration complete — see [`RUNTIME_INTEGRATION.md`](RUNTIME_INTEGRATION.md) and [`TESTING_REPORT.md`](TESTING_REPORT.md). Ready for manual Chrome Stage 1 test & Vercel deployment.

---

## 0. Current Starter State

Already installed in `agenthub-ai/package.json`:
- `react` 19.3.1, `react-dom` 19.3.1, `react-router-dom` 7.18.8
- `vite` 8.4.5, `typescript` ~7.1.2, `oxlint` 1.98.0
- `tailwindcss` 4.3.5, `@tailwindcss/vite` 4.3.5 *(not yet wired into `vite.config.ts` / `src/index.css`)*
- `lucide-react` 1.96.0
- `ajv` 8.20.0 *(available for validating tool input/output JSON Schemas inside the Spec Validator)*

Reference environment verified:
- Node.js `v24.14.0` (satisfies `agentic-web`'s Node.js 22+ requirement)
- npm `11.9.0`

---

## 1. Feature Scope & Prioritization

| Priority | Feature | Zero-Key? | Rationale |
| --- | --- | --- | --- |
| **P0 (Must)** | Spec-compliant self-hosting (`agent-manifest.json`, `agenthub.network.json`, `links.json`, `bridge/`, `public/runtime/`, `vercel.json`) | N/A | Core hackathon judging requirement (Stage 1 conformance). |
| **P0 (Must)** | **Agent Discovery & Registry** (curated seed list + search/filter + manifest inspector + add custom URL + `localStorage` persistence) | Yes | Immediate landing experience; zero key needed for judges. |
| **P0 (Must)** | **Agent Specification Validator** (URL fetch or paste JSON/HOCON; checks M1–M5, L1, N1–N12, F1, R1 via official `kernel.js` + `hocon.js` + `ajv`; fix hints + CLI command copy) | Yes | High utility, directly demonstrates deep spec mastery. |
| **P0 (Must)** | **Browser-Based Agent Runtime & Interactive Playground** (official `Engine` running AgentHub AI's 2-agent network + External Peer Runner mode) | Needs BYOK | Demonstrates live execution & pluggable inference. |
| **P0 (Must)** | **Optional LLM Configuration (BYOK)** (Otari US/EU, OpenRouter, OpenAI, Anthropic, custom OpenAI-compatible URL, OAuth PKCE connect links, Delete Setup) | — | Tenet 3 compliance (`P6 page.key`). |
| **P1 (Should)** | **Agent-to-Agent Communication** (custom Consent Modal, `sly_data` boundary panel, live peer call from Playground to a verified CORS-enabled partner) | Needs BYOK | Highlights Tenet 2 cross-site composition. |
| **P1 (Should)** | **Activity & Execution Logs** (live `TraceBus` event timeline, filter by agent/tool/status/error, secret-redacted JSON export) | Partial (logs validation + runtime) | Great demo observability ("HAR for agents"). |
| **P2 (Nice)** | Bridge read-only sharing (`bridge-actions.js`) so other sites can query AgentHub AI's registry & validator | Yes | Bonus interoperability for other hackathon teams. |
| **P2 (Nice)** | Downloadable/copyable conformance report JSON & quick-start `agent-manifest.json` snippets | Yes | Extra polish if ahead of schedule. |

---

## 2. Phase-Wise 3-Day Execution Plan

### Day 1 — Foundation, Official Runtime Integration & Zero-Key Core

**Phase 1.1: Project Setup & Spec Artifacts (~2 hrs)**
- Wire `@tailwindcss/vite` into `vite.config.ts` and replace boilerplate `src/index.css` / `src/App.css` with a clean design system (dark/light neutral developer theme, strong contrast, accessible focus states).
- Copy `agentic-web/skills/agentify-website/runtime/` verbatim into `agenthub-ai/public/runtime/`.
- Author `agenthub.hocon` (2 agents: `agenthub_assistant` + `spec_inspector`), `public/agent-manifest.json`, and `public/links.json`.
- Run `node ../agentic-web/skills/agentify-website/scripts/build_network.mjs` to generate `public/agenthub.network.json`, `public/agent-mcp.json`, `public/.well-known/*`, and `public/bridge/*`, and verify with `--check`.
- Add `vercel.json` (CORS headers, `sandbox-worker.js` CSP, bridge-safe framing, SPA rewrites).
- Add `src/types/agentic.ts` and `src/types/runtime.d.ts`.

**Phase 1.2: App Shell, Context & Navigation (~2 hrs)**
- Build `Layout.tsx` with clean navigation: **Registry**, **Validator**, **Playground**, **Logs**, **Settings**.
- Add persistent header status pill showing current inference mode (*No key — zero-key tools ready* vs. *Provider / Model connected*).
- Build `AgentHubContext.tsx` managing Registry state, TraceBus event stream, BYOK status, and shared runtime loader (`src/lib/runtimeLoader.ts`).
- Build global `ConsentModal.tsx` and `ConfirmActionModal.tsx` (accessible focus-on-heading, Escape-to-decline).

**Phase 1.3: Discovery & Registry View (~2.5 hrs)**
- Create `src/data/seedRegistry.ts` with verified entries from `agentic-web` (examples + select live CORS-friendly hackathon sites — clearly marked as seed entries).
- Create `src/lib/registryStore.ts` (`localStorage` CRUD, dedupe by normalized network URL, JSON export/import).
- Create `src/lib/discoveryFetcher.ts` (safe `GET` with `credentials: "omit"`, timeout via `AbortController`, exact `name` matching per §3.2).
- Build `RegistryPage.tsx`: search/filter by tag/status, card grid, detail drawer inspecting agents/tools/router/peer policy/raw JSON, **Add Agent URL** form, **Validate** shortcut, and **Run in Playground** shortcut.

**Day 1 Checkpoint:** App compiles cleanly (`npm run build`), `public/` passes `build_network.mjs --check`, and Registry works fully with zero API key.

---

### Day 2 — Spec Validator, Browser Runtime Playground, BYOK & A2A

**Phase 2.1: Deterministic Specification Validator (~2.5 hrs)**
- Implement `src/lib/secretScanner.ts` (regex detection aligned with `conformance/secret_scan.mjs` without printing secret values).
- Implement `src/lib/specValidator.ts` reusing `parseHocon` (`runtime/hocon.js`) and `validateNetwork` / `AgentNetwork` (`runtime/kernel.js`) plus `ajv` for tool `function.parameters` JSON Schema checks.
  - Checks: `S2`, `M1`, `M3–M5`, `L1`, `N1`, `N3–N12`, `F1`, `R1`, plus **honest notes** labeling `M2`/`N2` (CORS headers), HTTP downgrade redirects, `X-Frame-Options`, and `P1–P6` as **CLI-only** (`node conformance/check_site.mjs <url>`).
- Build `ValidatorPage.tsx`:
  - Mode A: Validate Live URL (fetches `agent-manifest.json`, `links.json`, and declared network JSON).
  - Mode B: Paste Manifest / Network (JSON or HOCON) for instant offline auditing.
  - Render grouped findings with `PASS / WARN / REVIEW / FAIL / INFO` badges, spec section links, exact fix suggestions, downloadable JSON report, and copyable official `check_site.mjs` CLI command.

**Phase 2.2: LLM Settings (BYOK) (~1.5 hrs)**
- Build `SettingsPage.tsx` integrating `runtime/byok.js`, `openrouter-connect.js`, and `otari-connect.js` (when on HTTPS or `localhost`).
- Provider presets: Hosted Otari (US/EU), OpenRouter, OpenAI, Anthropic, Custom OpenAI-compatible URL.
- Model input + optional `GET /models` check, masked key field (`data-agent-check="key"`), Save & Apply (`data-agent-check="key-save"`), warning note about loopback cookies & origin-level XSS, and **Delete Setup** button.
- Ensure keys are **never** stored in URLs, traces, logs, exports, or React debug dumps.

**Phase 2.3: Browser Runtime, Local Actions & Playground (~3 hrs)**
- Implement `src/lib/hubActions.ts` registering `get_hub_state` (`read`), `search_registry` (`read`), `validate_network_spec` (`read`), and `add_registry_entry` (`irreversible`).
- Wire `Engine` in `AgentHubContext.tsx` with:
  - `onConsent` → `ConsentModal`
  - `onActionConfirm` → `ConfirmActionModal`
  - `TraceBus` subscription → live event list in context (scrubbing secrets).
- Build `PlaygroundPage.tsx`:
  - Mode switcher: **Hub Assistant** (`agenthub` network) vs. **External Peer Runner** (any selected Registry network URL, run locally on visitor's key).
  - Chat UI with streaming indicator, tool-call/agent-handoff chips, `data-agent-check="input"` and `data-agent-check="send"`, sample query chips, New Chat button, and stop/cancel control.
  - Side panel showing active network metadata, connected `website_*` tools (marking `(asks you first)` for irreversible), `sly_data` isolation status, and budget/limit summary (5 depth, 4 peer calls, 24 agent calls, 90s clock).

**Day 2 Checkpoint:** Full end-to-end validation works zero-key; Hub Assistant runs with a BYOK key, invokes `website_*` tools, delegates to `spec_inspector`, and asks confirmation before `add_registry_entry`.

---

### Day 3 — A2A Polish, Execution Logs, Conformance Testing & Vercel Launch

**Phase 3.1: Activity & Execution Logs (~1.5 hrs)**
- Implement `src/lib/traceFormatter.ts` (maps `TraceBus` start/update/end/fail/note spans, groups parent/child calls, strips any authorization/key strings).
- Build `LogsPage.tsx`: filter pills (`all`, `llm`, `tool`, `remote`, `consent`, `validation`, `error`), expandable span payloads, duration badges, Clear Logs, and **Export Trace JSON**.

**Phase 3.2: Cross-Origin Bridge & A2A Verification (~1.5 hrs)**
- Add `public/bridge/bridge-actions.js` exposing read-only `get_hub_state`, `search_registry`, and `validate_network_spec` (`callerOrigins: ["*"]`, public data only).
- Test cross-origin loading locally using **two distinct loopback hostnames** (`127.0.0.1` vs `localhost`) via `serve_site.mjs` / `check_partner.mjs` to avoid cookie leakage.
- Verify consent card declines cleanly (no network fetch sent) and peer execution never sends the visitor's API key to the peer.

**Phase 3.3: Conformance Audit & Security Pass (~1.5 hrs)**
- Run `npm run lint` (`oxlint`) and `npm run build` (`tsc -b && vite build`).
- Inspect `dist/` to verify `.well-known/`, `bridge/`, `runtime/`, `agent-manifest.json`, and `agenthub.network.json` are present and unmodified.
- Run official conformance checks:
  ```powershell
  node ..\agentic-web\skills\agentify-website\scripts\build_network.mjs agenthub.hocon --manifest public\agent-manifest.json --out public\agenthub.network.json --check
  node ..\agentic-web\conformance\check_site.mjs http://127.0.0.1:4173/ --local-site --scripted-only
  ```
- Fix any `FAIL` or actionable `WARN` findings. Check keyboard navigation, mobile responsiveness, and light/dark contrast.

**Phase 3.4: Vercel Deployment & Hackathon Submission Prep (~1.5 hrs)**
- Deploy to Vercel (`https://...vercel.app`).
- Verify response headers on live URL: `Access-Control-Allow-Origin: *` on manifest/network/links/well-known, CSP on `sandbox-worker.js`, no `X-Frame-Options` blocking `/bridge/action-bridge.html`.
- Run official live conformance check:
  ```powershell
  node ..\agentic-web\conformance\check_site.mjs https://<your-app>.vercel.app/
  node ..\agentic-web\skills\agentify-website\scripts\check_partner.mjs https://<your-app>.vercel.app/agenthub
  ```
- Update `agenthub-ai/README.md` with architecture, live URL, network URL, local run commands, and limitations.
- Prepare 2–3 minute demo flow: Zero-key Registry → Validator catching a real issue → Live Hub Assistant calling tool + specialist + confirmation modal → External Peer Runner with Consent Modal → Exported Execution Trace.

---

## 3. Cut-Lines (If Time Gets Tight)

1. **First to cut:** `bridge/bridge-actions.js` custom bridge actions (keep generated `bridge/action-bridge.html` & empty manifest so callers still load cleanly).
2. **Second to cut:** OAuth PKCE Connect buttons inside custom Settings UI (keep direct API key entry for Otari/OpenRouter/OpenAI/Anthropic + link to official provider docs).
3. **Never cut:** Self-hosting spec artifacts + `vercel.json` headers, Zero-key Registry + Validator, Official `runtime/` Playground with `onConsent` + `onActionConfirm`, `P6` key isolation, and running `conformance/check_site.mjs`.

---

## 4. Approval Checklist

Before implementation starts, please confirm:
1. **Plan & scope:** Approve the 3-day phased plan and P0/P1/P2 priorities.
2. **Default LLM router:** Keep **Hosted Otari** (`https://api.otari.ai/api/v1`, model `alibaba/qwen3.8-flash`) as the default in `agent-manifest.json` (matches official `agentic-web` examples), with OpenRouter/OpenAI/Anthropic/Ollama presets in Settings?
3. **Hub `peer_policy`:** Default to `mode: "closed"` (strict) with curated demo peers in `allowed_peers`, while allowing user-initiated External Peer Runner mode via Consent Modal?
4. **Public bridge sharing:** Share read-only `get_hub_state`, `search_registry`, and `validate_network_spec` with `callerOrigins: ["*"]` (public data only), keeping `add_registry_entry` local-only & `irreversible`?
5. **Seed Registry:** Include the 3 Marrow Point reference examples (notes if localhost-only) + a small curated set of live HTTPS sites from `agentic-web/docs/agentic_websites.md`?
