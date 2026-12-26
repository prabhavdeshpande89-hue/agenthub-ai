# AgentHub AI — QA Testing & Conformance Report

> **Strict honesty policy:** Only actual executed checks are marked `PASS` or `FAIL`. Checks blocked by environment constraints or requiring user keys/browser inspection are explicitly marked `BLOCKED` or `UNTESTED`.

**Date:** 2026-12-26  
**Environment:** Windows PowerShell 5.1 · Node.js `v24.14.0` · npm `11.9.0`  
**Reference repo (`agentic-web/`):** `git status --short` clean (0 modifications)

---

## 1. Execution Summary

- **Total distinct automated & conformance checks run:** **34** (27 unit/integration tests across `qa.test.mjs`, `byok.test.mjs`, and `network-switch.test.mjs`, plus 7 build/lint/conformance/security checks)
- **Passed:** **34** (27/27 `npm test` tests + `npm run build` + `npm run lint` + `build_network.mjs --check` + `check_partner.mjs` self + `check_partner.mjs` reference peer + `conformance/check_site.mjs --files-only` 21/21 file checks + static secret/localhost scan)
- **Failed:** **0**
- **Blocked / Untested:** **3** (Chrome headless page checks `P1–P6`, interactive browser visual pass, live Otari BYOK turn with real user key)

---

## 2. Detailed Test Matrix

| Test ID | Feature Tested | Test Input | Expected Result | Actual Result | Status | Evidence | Fix Applied |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **QA-01** | Public manifest & network validity | `public/agent-manifest.json`, `public/agenthub.network.json` | Valid JSON, zero localhost URLs, `actions.version === 1`, `validateNetwork` 0 errors | Matched all assertions | **PASS** | `npm test` (58.7ms) | — |
| **QA-02** | Public secret scan | 8 published JSON files | Zero API keys or bearer tokens | 0 matches | **PASS** | `npm test` (30.3ms) | — |
| **QA-03** | Local site action registration | `public/site-actions.js` → `ActionRegistry` | 7 actions (6 `read`, `register_agent:irreversible`) | Exact match | **PASS** | `npm test` (19.1ms) | — |
| **QA-04** | Cross-origin bridge isolation | `public/bridge/bridge-actions.js` → `ActionRegistry` | Only 4 public `read` actions with `callerOrigins: ["*"]`; excludes `register_agent` & logs | Exact match | **PASS** | `npm test` (9.0ms) | — |
| **QA-05** | Validator — valid artifacts | Official manifest & network JSON | `overall: "pass"` | Both returned `pass` | **PASS** | `npm test` (38.4ms) | — |
| **QA-06** | Validator — malformed JSON | `"{ bad json"` | `overall: "fail"`, `N3` error | Returned `fail` with `N3` | **PASS** | `npm test` (11.7ms) | — |
| **QA-07** | Validator — missing fields & wrong types | `name: 123`, `llm_router: []`, `allowed_peers: "str"`, `actions.version: 99` | `fail` with `M3`, `M4`, `M5`, `R1` | Caught all 4 codes | **PASS** | `npm test` (3.6ms) | **BUG-03** |
| **QA-08** | Validator — broken refs, duplicates, `sly_data` | Duplicate `front`, `nonexistent_tool`, `sly_data: ["*"]` | `fail` with `N5`, `N8`, `N11` | Caught all 3 codes | **PASS** | `npm test` (4.7ms) | **BUG-03** |
| **QA-09** | Validator — secret leak detection | Fake `sk-proj-TESTFAKE...` | `F1` `fail` without echoing secret | Caught `F1`, value omitted | **PASS** | `npm test` (7.2ms) | — |
| **QA-10** | Irreversible confirmation gate | `register_agent` with confirm=`false` | Returns `null` before executing | Aborted before execution | **PASS** | `npm test` (2.7ms) | — |
| **QA-11** | Invalid URL & credential rejection | `javascript:alert(1)`, `https://user:pass@example.org/net` | Refused with `ok: false` | Both refused | **PASS** | `npm test` (5.6ms) | **BUG-04** |
| **QA-12** | Zero-key deterministic actions | `get_hub_state`, `get_execution_summary`, missing `get_network_details` | Succeeds without API key; missing returns `ok: false` | Matched expected | **PASS** | `npm test` (173.3ms) | — |
| **QA-13** | Static `dist/` MIME & headers | Served `dist/` via `serve_site.mjs` | All 6 spec JSON files return `200`, `application/json`, CORS `*`; `sandbox-worker.js` CSP; bridge frameable; `/seed-catalog.json` JSON `200` | Passed all assertions | **PASS** | `npm test` (826.9ms) | **BUG-10** |
| **BLD-01** | Production build | `npm run build` (`tsc -b && vite build`) | Exit code 0 | Exit 0 (4.25s, 560.62 kB JS) | **PASS** | Build log | **BUG-07** |
| **LNT-01** | Linting | `npm run lint` (`oxlint`) | 0 errors | Exit 0 (0 errors, 2 warnings) | **PASS** | Lint log | **BUG-08, BUG-09** |
| **NET-01** | Official network build check | `build_network.mjs agenthub.hocon --check` | Exit 0, files up to date | Exit 0 (3 agents + 7 toolbox) | **PASS** | CLI output | — |
| **PRT-01** | Partner callability (self) | `check_partner.mjs http://127.0.0.1:4182/agenthub` | Exit 0, callable | `OK: ... can be called from other sites.` | **PASS** | CLI output | — |
| **PRT-02** | Reference peer check | `check_partner.mjs http://127.0.0.1:8084/little_oven_pizza --origin http://127.0.0.1:4181` | Exit 0, callable | `OK: ... can be called from http://127.0.0.1:4181.` | **PASS** | CLI output | — |
| **CNF-01** | Official Stage 1 file conformance | `conformance/check_site.mjs http://127.0.0.1:4182/ --files-only` | All file checks PASS | **21/21 PASS** (`S2` `WARN` local HTTP) | **PASS (files)** | Conformance output | — |
| **SEC-01** | Source/public security scan | PowerShell regex scan (`src/` + `public/` excl. verbatim `runtime/`) | Zero secrets, localhost refs in `public/`, `innerHTML`, `dangerouslySetInnerHTML`, `eval()` | 0 hits | **PASS** | Scan output | — |
| **CNF-02** | Stage 1 Chrome page checks (`P1–P6`) | `conformance/check_site.mjs --local-site --scripted-only` | Headless Chrome drives chat & checks confirmation/key isolation | Chrome failed to launch in Windows sandbox (`code 4294930433`) | **BLOCKED** | CLI stderr | Manual command in `MANUAL_TESTING.md` |
| **UI-01** | Live visual & responsive browser QA | `browser` subagent on `http://localhost:5173/` | Inspect all 9 routes desktop/mobile | `DevToolsActivePort` not found (Chrome remote debugging off) | **BLOCKED** | Subagent message | Full checklist in `MANUAL_TESTING.md` |
| **LLM-01** | Real Mozilla Otari multi-agent turn | `POST /chat/completions` with real key | Genuine `task_coordinator` delegation & response | No real API key supplied (mocked key paths verified in `BYOK-01`–`BYOK-07`) | **UNTESTED** | — | Manual steps below |
| **BYOK-01** | `selectTopRouter` Otari US config | Mock key `otk_mock_...`, `alibaba/qwen3.8-flash` | Uses `https://api.otari.ai/api/v1`, non-mock | Matched exact values | **PASS** | `npm test` (7.8ms) | **BUG-11** |
| **BYOK-02** | Official `Engine` receives BYOK config | Mock key + router + model | `engine.byokKey`, `routerOverride`, `modelOverride` preserved | Matched exact values | **PASS** | `npm test` (0.9ms) | **BUG-11** |
| **BYOK-03** | Zero-key fallback guard | Empty key in `LlmClient` | Throws setup error, 0 network calls | Threw before calling `fetch` | **PASS** | `npm test` (1.3ms) | — |
| **BYOK-04** | Router-only auth & 401 redaction | Mocked HTTP 401 echoing key | Sends `Bearer` only to Otari, strips key from error | Verified URL, header, redaction | **PASS** | `npm test` (42.8ms) | — |
| **BYOK-05** | Provider 404/429 error surfacing | Mocked HTTP 404 & 429 | Throws accurate status errors | Both surfaced cleanly | **PASS** | `npm test` (1.8ms) | — |
| **BYOK-06** | Storage opt-in/out & Forget Key | In-memory mock storage | Strips key from `localStorage` when opt-out, restores when opt-in, clears on Forget | Matched all assertions | **PASS** | `npm test` (0.4ms) | **BUG-11** |
| **BYOK-07** | Single-source store & race guard checks | Source contract check | `useSyncExternalStore`, `RuntimeSessionManager`, signature check, `model_call` trace event | All invariants verified | **PASS** | `npm test` (23.8ms) | **BUG-11, BUG-12** |
| **SWITCH-01** | `isSessionMatching` rejects stale target/origin | Same LLM sig, different `targetId` / `originBase` / disposed | Returns `false` when target, origin, or disposed differs | Exact match | **PASS** | `npm test` (1.5ms) | **BUG-12** |
| **SWITCH-02** | Local → External switch | `RuntimeSessionManager` switch Local → Atlas | Disposes Local immediately; clears active during compile | Exact match | **PASS** | `npm test` (0.5ms) | **BUG-12** |
| **SWITCH-03** | External → Local switch | `RuntimeSessionManager` switch Atlas → Local | Disposes `atlas_guide`; restores `task_coordinator` (7 tools) | Exact match | **PASS** | `npm test` (0.5ms) | **BUG-12** |
| **SWITCH-04** | External → External switch | Atlas → TrustDesk | Disposes Atlas before activating TrustDesk | Exact match | **PASS** | `npm test` (0.5ms) | **BUG-12** |
| **SWITCH-05** | Rapid out-of-order network switching | Local → Atlas → TrustDesk → Local (Atlas resolves last) | Disposes late Atlas & TrustDesk; keeps Local active | Exact match | **PASS** | `npm test` (0.7ms) | **BUG-12** |
| **SWITCH-06** | Playground isolation & UI lock invariants | Source check of `PlaygroundPage.tsx` | Per-target conversations/timelines, loading label, disabled Execute | All assertions passed | **PASS** | `npm test` (13.1ms) | **BUG-12** |
| **SWITCH-07** | Live official `Engine` Hub → Peer → Hub | Served `dist/` + `little_oven_pizza` reference peer | Compiles `task_coordinator` (7 tools) → `little_oven_assistant` → `task_coordinator` (7 tools) | Exact match | **PASS** | `npm test` (620.5ms) | **BUG-12** |

---

## 3. Deployment Readiness Assessment

- **Ready for preview/manual QA:** **YES** — production build, lint, 13 automated QA tests, official `build_network.mjs --check`, `check_partner.mjs`, static security scans, and all **21/21** Stage 1 file conformance checks pass with zero localhost URLs or secrets in published artifacts.
- **Before final hackathon submission / Vercel deploy:**
  1. Run `conformance/check_site.mjs --local-site --scripted-only` outside the sandbox (verify `/` vs `/playground` discovery — consider adding a compact launcher button on `/` if needed).
  2. Complete one live BYOK turn (Otari or OpenRouter) and one manual cross-origin peer test (`127.0.0.1` vs `localhost`).
  3. Replace the GitHub repository URL placeholder in `src/pages/DocsPage.tsx`.
  4. Verify live HTTPS Vercel headers (`Access-Control-Allow-Origin: *`, `sandbox-worker.js` CSP, bridge frameability) after deploying.
