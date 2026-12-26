# AgentHub AI — Manual Browser Testing Guide

Use this checklist in a regular desktop browser (outside the automated sandbox) to complete the visual, Chrome Stage 1 (`P1–P6`), BYOK, and cross-origin peer tests that could not execute automatically.

---

## 1. Prerequisites

From `d:\Project\agenthub-ai\agenthub-ai`:

```powershell
# Terminal 1: Serve production build with official CORS & CSP headers
node ..\agentic-web\skills\agentify-website\scripts\serve_site.mjs dist --port 4180 --open-as 127.0.0.1
```

Open **http://127.0.0.1:4180/** in Chrome/Edge/Firefox.

---

## 2. Frontend & Navigation Pass (Desktop ~1280px & Mobile ~390px)

- [ ] **Home (`/`):** Confirm logo, navbar, *"Discover. Connect. Collaborate."*, Explore Agents & Launch Playground CTAs, click nodes in Interactive Topology Preview (side panel updates), confirm no broken links or console errors.
- [ ] **Dashboard (`/dashboard`):** Confirm 5 metric cards show real counts (Seed count clearly noted; Validated Networks = `0`, Executed Tasks = `0`, Confirmed Peers = `0` on fresh load).
- [ ] **Discover Agents (`/discover`):** Search `"MCP"`, filter by capability & status, open **View Details** modal, click **Launch Agent**.
- [ ] **Agent Registry (`/registry`):**
  - Try invalid URL (`javascript:alert(1)` or `https://nonexistent.invalid/`) → honest error banner displayed.
  - Register a valid CORS-enabled site (e.g., `https://agent-atlas-phi.vercel.app/agent_atlas`) → succeeds and appears with live status (NOT `Seed`).
  - Try registering the exact same URL again → duplicate rejected.
  - Click **Details**, verify JSON preview, then click **Remove** → confirm modal opens; cancel leaves it, confirm removes it.
- [ ] **Specification Validator (`/validator`):**
  - Click **Load Manifest Sample** → **Validate Specification** → `STRUCTURAL PASS`.
  - Load **Network Sample**, break a brace (`{`), click **Validate Specification** → `FAIL` with `N3`.
  - Add `"allow": { "to_downstream": { "sly_data": ["*"] } }` → `FAIL` with `N11`.
  - Verify `M2 / N2` and `P1–P6` appear under **Requires Official CLI** with Copy button.
- [ ] **Activity Logs (`/logs`):** Confirm real validation/registry logs appear alongside Seed Demo entries; test search, status filter, **Export JSON** (no API keys inside), and **Clear Logs**.
- [ ] **Settings (`/settings`):** Verify provider dropdown switches URL/model cleanly, API key stays masked, **Remember in localStorage** is unchecked by default, and **Clear Local Data** resets everything cleanly.
- [ ] **Documentation (`/docs`):** Verify all official reference links open cleanly in new tabs and mobile layout has zero horizontal overflow.
- [ ] **Mobile (`390x844`):** Verify hamburger drawer opens/closes smoothly on `/` and `/dashboard` and tables scroll horizontally inside their containers without breaking page width.

---

## 3. Zero-Key Runtime & Deterministic Actions (`/playground`)

1. Confirm header badge displays **`Loaded: agenthub`** with **Zero-key mode active**.
2. Click **Hub State** → returns real JSON summary (`specProfile: "MVP Profile 0.3"`).
3. Type `"validator"` in the search input and click **Search Catalog** → returns matching entries.
4. Click **Execution Summary** → returns real log counts without any API key.
5. Enter `https://example.invalid/` and click **Register (Asks First)**:
   - Confirm **Action Confirmation Modal** opens BEFORE any fetch.
   - Click **Don't Run** → verify message shows cancelled and nothing was added.

---

## 4. Cross-Website Peer Testing (Distinct Loopback Hostnames!)

> **Important:** Use **different** loopback hostnames (`127.0.0.1` vs `localhost`) so `runtime/byok.js` key cookies stay isolated!

```powershell
# Terminal 2: Serve official reference peer on a DIFFERENT hostname
node ..\agentic-web\skills\agentify-website\scripts\serve_site.mjs ..\agentic-web\examples\marrow_point_pizza_agentified --port 8081 --open-as localhost
```

1. In AgentHub AI (`http://127.0.0.1:4180/registry`), register `http://localhost:8081/little_oven_pizza`.
2. Open `/playground` and select **Little Oven Pizza** under **External Peers (Consent Required)**.
3. Click **Connect Peer** → confirm **ConsentModal** opens showing full origin `http://localhost:8081`, PII notice, and key-isolation statement.
4. Click **Decline** → verify **Network tab** shows ZERO requests to `localhost:8081` and **Confirmed Peers** stays `0`.
5. Click **Connect Peer** again → click **Allow Once** → confirm peer loads (`Loaded: little_oven_pizza`) and Dashboard **Confirmed Peers** increments to `1`.

---

## 5. Live LLM Test (Optional BYOK — Low-Limit Key Only)

1. Open **AI model settings** on `/playground` (or `/settings`).
2. Select **Hosted Otari (US)** (`alibaba/qwen3.8-flash`) or **OpenRouter** (`google/gemma-4-31b-it:free`).
3. Paste a **low-limit** API key (leave *Remember in localStorage* unchecked for memory-only mode) and click **Save and start**.
4. Prompt: `"Search the registry for MCP agents and summarize AgentHub AI's catalog."`
5. Confirm **Live Trace Timeline** shows real `task_coordinator` → `discovery_agent` → `website_search_registry` tool call and final grounded response.
6. Confirm **Activity Logs** and **Export JSON** contain ZERO occurrences of your key.
7. Afterwards, click **Forget Key** and close the tab.

---

## 6. Official Stage 1 Conformance Check (Outside Sandbox)

```powershell
# Terminal 2 (while dist/ is served on 127.0.0.1:4180)
node ..\agentic-web\conformance\check_site.mjs http://127.0.0.1:4180/ --local-site --scripted-only
# Also test /playground directly if `/` has no inline chat box:
node ..\agentic-web\conformance\check_site.mjs http://127.0.0.1:4180/playground --local-site --scripted-only
```
