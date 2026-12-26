# AgentHub AI — Regression Test Report (T01–T18)

**Date:** 2026-12-27  
**Application Path:** `d:\Project\agenthub-ai\agenthub-ai`  
**Reference Repo:** `d:\Project\agenthub-ai\agentic-web` (untouched)  
**Spec Baseline:** Cognizant Open Agentic Web MVP Profile 0.3

---

## Executive Summary

| Metric | Result |
| :--- | :--- |
| **Production Build (`npm run build`)** | **PASS** (`EXIT=0`, initial entry `index-*.js`: `376.95 kB` / `114.29 kB` gzip) |
| **Lint (`npm run lint`)** | **PASS** (`EXIT=0`, `0` errors, `4` pre-existing warnings) |
| **Automated Unit / Integration Tests (`npm test`)** | **PASS** (`32 / 32`, including new `QA-14` & `QA-15`) |
| **Responsive Viewport Audit (`9 pages × 9 widths`)** | **PASS** (`81 / 81` zero horizontal overflow, `0` console errors) |
| **Stage 1 + Scripted Stage 2 Conformance (`check_site.mjs`)** | **PASS** (`EXIT=0`, `M1–M5`, `N1–N12`, `F1`, `R1`, `P1`, `P3`, `P5`, `P6` PASS; `S1/S2` localhost warnings; `P2` skipped under `--scripted-only`) |
| **T01–T18 Counts** | **18 PASS** *(13 automated + 5 combined automated/manually observed)* · **0 FAIL** · **0 BLOCKED** |

*(Note: Live model results for T08, T09, T10 and manual registry persistence counts for T05/T16 below are explicitly labelled as **manually observed results supplied by the user**. No credentials were printed, committed, or used in automated runs. App has not been pushed, deployed, or run through final production HTTPS conformance yet.)*

---

## Complete T01–T18 Regression Matrix

| ID | Area | Status | Evidence / Source |
| :--- | :--- | :--- | :--- |
| **T01** | Landing Page | **PASS (Automated)** | Hero, Launch Playground, Docs, `/agenthub`, GitHub link, ThemeToggle, and SVG/CSS animations rendered with `0` console errors. |
| **T02** | Navigation & Theme System | **PASS (Automated)** | All 9 routes clean across `320px`–`1920px`; sidebar collapse/expand, active route highlighting, and Dark theme persistence (`agenthub.theme.v1`) verified. |
| **T03** | Dashboard | **PASS (Automated)** | KPIs (`registered`, `validated`, `tasks`, `local agents/tools`), charts, Quick Actions, Recent Activity, and Demo badges rendered from real app state. |
| **T04** | Discover Agents | **PASS (Automated)** | Catalog keyword search (`atlas` filtered correctly), sort dropdown, list-view toggle, unit-tested invalid URL rejection (`QA-11`), and live HTTPS manifest fetch of `https://agent-atlas-phi.vercel.app/agent_atlas`. |
| **T05** | Agent Registry | **PASS (Manually observed + Automated)** | *Automated:* Seed networks, drawer open/close, URL canonicalization (`QA-15`), duplicate prevention across drawer, context, Discover, and `website_register_agent`. *Manually observed results supplied by the user:* Initial registry count `10`; temporary registration increased count to `11`; browser refresh preserved all `11` records; temporary network removal restored count to `10`; original validated entry preserved; user-registered count restored from `4` to `3`; seed catalog remained unchanged at `7`. *(Post-removal refresh persistence not explicitly confirmed by the user report.)* |
| **T06** | Agent Playground | **PASS (Automated)** | Runtime compiled (`Loaded: agenthub`), 3D WebGL canvas & 2D SVG toggle rendered, zero-key `website_get_hub_state` ran through UI (`Tool: website_get_hub_state` + JSON viewer), ConsentModal opened/declined cleanly, `0` console errors. |
| **T07** | All 7 Website Tools | **PASS (Automated)** | All 7 tools executed through official `ActionRegistry` + verbatim `public/site-actions.js` (see table below). |
| **T08** | Gemini BYOK | **PASS (Manually observed)** | *Automated UI:* Provider preset sets `https://generativelanguage.googleapis.com/v1beta/openai`, masked key input, Show/Hide toggle, `Test Connection` button. *Manually observed results supplied by the user:* Endpoint **HTTP 200 in `598 ms`**; live execution completed in **`4,802 ms`**; **1 agent executed**; **2 LLM requests**; `website_get_hub_state` executed successfully in **`3 ms`**; complete AI-generated response. *(Exact model ID was not independently verified in automated runs and is therefore not claimed here.)* |
| **T09** | Multi-Agent Orchestration | **PASS (Manually observed)** | *Automated (scripted):* `check_site.mjs` confirmed `task_coordinator` → `website_get_hub_state`. *Manually observed results supplied by the user:* `task_coordinator` executed; `discovery_agent` executed in **`3,429 ms`**; `validation_agent` executed in **`2,556 ms`**; complete consolidated five-point response; Agent Atlas front agent resolved to **`atlas_guide`**; structural validation reported **PASS**; CLI-only limitations explained. *(Total execution time and total LLM request count were not recorded and are omitted.)* |
| **T10** | External Network Execution | **PASS (Manually observed + Automated)** | *Automated:* ConsentModal shown (`"Approve external peer network contact?"`) and `Agent Atlas` compiled after `Allow Once`. *Manually observed results supplied by the user:* External network **Agent Atlas**; consent approved using **Always**; compilation **`747 ms`**; front agent **`atlas_guide`**; external agent execution **`3,444 ms`**; LLM request **`1,876 ms`**; total execution **`3,445 ms`**; complete external agent response; **0 local website tools** connected to the external network. |
| **T11** | Spec Validator | **PASS (Automated)** | Valid sample rendered `Validation Summary` + interactive donut chart; invalid JSON triggered `FAIL` + `Errors (`; `CLI-Only` checks and structural-vs-trust disclaimer shown. |
| **T12** | Activity Logs | **PASS (Automated)** | Search filtered cleanly (`Little Oven` → `1` row); `Export JSON` & `Export CSV` present; `Execution Waterfall Timeline` and `Execution Details` drawer verified; zero leaked keys in `localStorage`. |
| **T13** | Settings | **PASS (Automated)** | Provider config, masking, theme preview cards, Security & Privacy tab (reusing `SecurityShield3D`), Local Storage export/clear controls verified; saving a key never falsely marks connection verified. |
| **T14** | Documentation | **PASS (Automated)** | Verified 3 local agents, 7 website tools, 6 copyable code blocks, educational workflows (`Educational demo (not live trace)`), 6 external links, `Ctrl+K` search dialog, and 3D/2D architecture diagrams. |
| **T15** | Consent & Security | **PASS (Automated)** | External consent modal + decline path verified; irreversible action abort verified (`website_register_agent` returned `null` on decline); Settings **Runtime Config** shows `Mandatory:` locked policy with `0` disable checkboxes; zero leaked keys (`BYOK-04`, `QA-02`, `QA-09`, `QA-10`). |
| **T16** | Data Persistence | **PASS (Manually observed + Automated)** | *Automated:* Theme (`agenthub.theme.v1`), logs, and opt-in BYOK semantics (`BYOK-06`, `THEME-02`). *Manually observed results supplied by the user:* Browser refresh preserved all `11` registry records after temporary registration (count restored to `10` after removal; post-removal refresh persistence not explicitly reported). |
| **T17** | Public Agentic Files (Local Preview) | **PASS (Local)** | Against `vite preview`: `/agent-manifest.json`, `/agenthub.network.json`, and `/links.json` returned **HTTP 200**, `application/json`, `access-control-allow-origin: *`, valid JSON; 3 local agents & 7 website tools verified. *Production HTTPS headers must be re-verified after deployment.* |
| **T18** | Production Build Preview | **PASS (Automated)** | `/agenthub` loaded cleanly (`loaded: true`), all 4 `data-agent-check` attributes present (`key`, `key-save`, `input`, `send`), `leakedKeyInDom: false`, `consoleErrors: []`, `failed404: []`. |

---

## Pre-Conformance Corrections Applied

### 1. Agent Atlas Seed Metadata (`frontMan`: `agent_atlas` → `atlas_guide`)
- **Updated:**
  - `public/seed-catalog.json` (`seed-agent-atlas.frontMan` → `"atlas_guide"`)
  - `src/data/seedData.ts` (`seed-agent-atlas.frontMan` → `'atlas_guide'`)
  - `src/services/storageService.ts` — Added non-destructive `syncSeedCatalogMetadata(entries)` called from `loadRegistry()`. Updates **only** cached `isDemoData: true` `seed-agent-atlas` entries whose `frontMan` is still `'agent_atlas'`, preserving `networkName: 'agent_atlas'`, `networkUrl`, validation history, and every user-registered record.
- **Regression test added:** `QA-14` in `tests/qa.test.mjs`.

### 2. Duplicate Registration URL Normalization Investigation & Fix
- **Finding:** Existing duplicate checks used `.replace(/\/$/, '').toLowerCase()`, which only removed a **single** trailing slash and did not trim whitespace, strip query strings (`?foo=1`) or hashes (`#bar`), strip multiple trailing slashes (`///`), or normalize default ports (`:443` / `:80`). Distinct origins sharing the same `networkName` (e.g., `http://localhost:5173/agenthub` vs. `https://<deploy>.vercel.app/agenthub`) legitimately appear as two separate entries — this is expected and preserved.
- **Minimal fix:** Added shared `normalizeNetworkUrl(raw)` in `src/services/discoveryService.ts` (and mirrored it in `public/site-actions.js`) and wired it consistently into:
  - `src/context/AgentHubContext.tsx` (`registerAgent`)
  - `src/pages/RegistryPage.tsx` (`existingNetworkUrls`)
  - `src/components/RegisterAgentDrawer.tsx` (`isDuplicate`)
  - `src/pages/DiscoverPage.tsx` (`registeredUrlSet`, `liveAlreadyRegistered`)
  - `public/site-actions.js` (`website_register_agent` fallback path)
- **Regression test added:** `QA-15` in `tests/qa.test.mjs` (verifies trailing slashes, query/hash, whitespace, and default ports collapse while distinct origins remain distinct).

---

## Remaining Limitations Before Phase 14 (Production Deployment & Final Conformance)
1. **Production HTTPS Conformance:** `S2` (HTTPS) and deployed Vercel CORS headers can only be verified after deploying to Vercel and running `node conformance/check_site.mjs https://<deployed-domain>/agenthub`.
2. **Post-Removal Registry Refresh:** The user-supplied T05/T16 note confirmed persistence after adding record #11 and count restoration to `10` after removal; refreshing once more post-removal confirms deletion persistence.
3. **Non-Chrome Browsers & Lighthouse:** Edge, Firefox, Safari, and live Chrome DevTools Lighthouse scores remain to be checked on the deployed HTTPS build (`lighthouse` CLI is not installed locally).
4. **Modified Files (This Pass):** `public/seed-catalog.json`, `public/site-actions.js`, `src/data/seedData.ts`, `src/services/storageService.ts`, `src/services/discoveryService.ts`, `src/context/AgentHubContext.tsx`, `src/pages/RegistryPage.tsx`, `src/pages/DiscoverPage.tsx`, `src/components/RegisterAgentDrawer.tsx`, `tests/qa.test.mjs`, `REGRESSION_TEST_REPORT.md`.
