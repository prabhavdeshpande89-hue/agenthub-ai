# AgentHub AI — Testing & Conformance Report

> Actual executed results only. No fabricated or simulated pass results.

**Date:** 2026-12-26  
**Environment:** Windows PowerShell 5.1, Node.js `v24.14.0`, npm `11.9.0`  
**Reference Repo Integrity:** `git status --short` inside `agentic-web/` → clean (0 modifications).

---

## 1. Summary Matrix

| Test / Check | Command / Tool | Result | Notes |
| --- | --- | --- | --- |
| TypeScript & Vite Build | `npm run build` (`tsc -b && vite build`) | **PASS** (`EXIT 0`) | Built in 2.20s; `dist/assets/index-fPZinV0i.js` (558.09 kB, advisory >500 kB chunk). |
| Linting | `npm run lint` (`oxlint`) | **PASS** (`EXIT 0`) | 0 errors, 2 warnings (`only-export-components` in `AgentHubContext.tsx`, `set-state-in-effect` in `PlaygroundPage.tsx`). `public/runtime/**` & `dist/**` ignored. |
| Network Build & Check | `build_network.mjs agenthub.hocon --check` | **PASS** (`EXIT 0`) | 3 agents + 7 toolbox agents valid; all 6 generated files up to date. 1 info warning (intentional omission of `cruse` block). |
| Official `ActionRegistry` Tests | Node ESM import test against `site-actions.js` & `bridge-actions.js` | **PASS** | See §2 below. |
| Partner Callability (Self) | `check_partner.mjs http://127.0.0.1:4180/agenthub` | **PASS** (`EXIT 0`) | Manifest, network, links, bridge HTML, bridge JS all HTTP 200; callable from other sites. |
| Reference Peer Check | `check_partner.mjs http://127.0.0.1:8084/little_oven_pizza --origin http://127.0.0.1:4181` | **PASS** (`EXIT 0`) | Verified official Marrow Point pizza reference example is callable. |
| Stage 1 Conformance (Files) | `conformance/check_site.mjs http://127.0.0.1:4180/ --files-only` | **PASS (files)** | **21/21 checks PASS**, `S2` `WARN` (expected local HTTP). See §3 below. |
| Stage 1 Conformance (Chrome Page Checks P1–P6) | `conformance/check_site.mjs http://127.0.0.1:4181/ --local-site --scripted-only` | **UNTESTED (Sandbox blocker)** | Chrome exited immediately inside Windows sandbox (`crash server failed to launch`, code `4294930433`). Run outside sandbox before deployment. |
| Interactive Visual Browser Pass | `browser` subagent on `localhost:5173` | **UNTESTED (DevTools unavailable)** | Chrome remote debugging (`DevToolsActivePort`) not enabled in environment. |
| Live LLM Turn (Mozilla Otari BYOK) | Real `POST /chat/completions` with `CONFORMANCE_OTARI_API_KEY` | **UNTESTED** | No API key provided in session (never hardcoded). |
| Live Deployment on Vercel | `vercel.json` headers & live HTTPS check | **NOT RUN** | Deployment explicitly deferred by user instruction. |

---

## 2. Official `ActionRegistry` Functional Test Output

Verified directly against verbatim `public/runtime/actions.js`, `public/site-actions.js`, and `public/bridge/bridge-actions.js`:

```text
SITE_ACTIONS: get_hub_state:read, search_registry:read, get_network_details:read, discover_network:read, validate_spec:read, get_execution_summary:read, register_agent:irreversible
BRIDGE_ACTIONS: get_hub_state:read:bridge, search_registry:read:bridge, get_network_details:read:bridge, validate_spec:read:bridge
VALID_SPEC: succeeded pass
INVALID_SPEC: succeeded fail N8,N11
REGISTER_DECLINED: ABORTED_BEFORE_EXEC
HUB_STATE: succeeded MVP Profile 0.3
```

What this confirmed:
- All 7 local site actions and 4 public bridge actions conform to `actions.js`'s bounded JSON Schema subset (`checkSchema()`).
- `validate_spec` detects valid networks cleanly AND fails invalid networks for missing tool refs (`N8`) and forbidden `sly_data: ["*"]` wildcards (`N11`).
- `register_agent` is marked `irreversible` and aborts strictly before execution when the confirmation callback returns `false`.
- Zero-key deterministic hub state read succeeds without any API key.

---

## 3. Official Stage 1 File Check Results (`conformance/check_site.mjs`)

Target: `dist/` served via official `serve_site.mjs` on `http://127.0.0.1:4180/`:

- `PASS` **S1** `site.url` — Found `agent-manifest.json`
- `WARN` **S2** `site.https` — Local loopback HTTP (expected; HTTPS required on Vercel)
- `PASS` **M1** `manifest.read` — Valid JSON object
- `PASS` **M2** `manifest.cors` — `Access-Control-Allow-Origin: *`
- `PASS` **M3** `manifest.networks` — `agenthub` (`front_man task_coordinator`)
- `PASS` **M4** `manifest.router` — `https://api.otari.ai/api/v1` (visitor BYOK)
- `PASS` **M5** `manifest.peer_policy` — Closed policy declared
- `PASS` **L1** `links.read` — Public JSON
- `PASS` **N1** `network.read` — HTTP 200
- `PASS` **N2** `network.cors` — `Access-Control-Allow-Origin: *`
- `PASS` **N3** `network.parse` — Valid object
- `PASS` **N4** `network.data_only` — No substitutions or local paths
- `PASS` **N5** `network.agents` — 3 unique agents + 7 site-action tools
- `PASS` **N6** `network.front_agent` — `task_coordinator` is an agent
- `PASS` **N7** `network.model` — All 3 agents have instructions
- `PASS` **N8** `network.references` — All 2 agent refs & 7 site actions resolve
- `PASS` **N9** `network.peers` — No invalid partner URLs
- `PASS` **N10** `network.grounded` — 7 grounded site actions declared
- `PASS` **N11** `network.private_context` — Deny by default (no wildcard/boolean true)
- `PASS` **N12** `network.coded_tools` — No coded tools
- `PASS` **F1** `files.secrets` — No API keys in published files
- `PASS` **R1** `runtime.reference` — Reference runtime loads & starts at `task_coordinator`

---

## 4. Remaining Blockers / Manual Checks Before Vercel Submission

1. **Run full Chrome Stage 1 conformance outside the sandbox:**
   ```powershell
   # In a normal PowerShell window (outside sandbox)
   node ..\agentic-web\skills\agentify-website\scripts\serve_site.mjs dist --port 4180
   # In a second terminal:
   node ..\agentic-web\conformance\check_site.mjs http://127.0.0.1:4180/ --local-site --scripted-only
   ```
   *(If `check_site.mjs` cannot locate chat inputs from `/` because they live on `/playground`, add a launcher button on `/` or test `/playground` directly — and consider adding a compact inline chat launcher on `/` before judging.)*
2. **Test live BYOK multi-agent turn with a low-limit Otari or OpenRouter key** (memory-only mode).
3. **Test live cross-origin peer invocation** between two distinct hostnames (`127.0.0.1` vs `localhost`) so loopback key cookies never cross sites.
4. **Add GitHub repo URL** to `DocsPage.tsx` placeholder before hackathon submission.
