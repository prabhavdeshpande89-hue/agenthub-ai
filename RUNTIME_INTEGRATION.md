# AgentHub AI — Official Browser Runtime Integration

> Documents the live integration of Cognizant's official patched nsdeploy browser runtime (Apache 2.0) into AgentHub AI.

---

## 1. Runtime Source & Attribution

- **Source:** `agentic-web/skills/agentify-website/runtime/` (patched nsdeploy browser runtime at commit `53a787c`, Apache 2.0).
- **Destination:** [`public/runtime/`](public/runtime/) — copied verbatim, including `LICENSE.txt`, `README.md`, and `generated/`.
- **Modifications:** None. `public/runtime/` is never edited or bundled by Vite; it is loaded dynamically via native browser ESM (`import(/* @vite-ignore */ "/runtime/index.js")`).

---

## 2. Public Artifact Paths

All published Open Agentic Web files are placed in `public/` (copied unmodified to `dist/` during `vite build`):

| Path | Origin | Purpose | CORS (`vercel.json`) |
| --- | --- | --- | --- |
| `/agent-manifest.json` | Authored | Declares `agenthub` network (`front_man: task_coordinator`), router (`https://api.otari.ai/api/v1`), closed `peer_policy`, and 7 `actions.agentTools`. | `Access-Control-Allow-Origin: *` |
| `/agenthub.network.json` | Generated (`build_network.mjs`) | Resolved 3-agent network + 7 toolbox agent entries. | `Access-Control-Allow-Origin: *` |
| `/links.json` | Authored | Default named peer link bindings (empty by default). | `Access-Control-Allow-Origin: *` |
| `/agent-mcp.json` | Generated (`build_network.mjs`) | Copy of manifest `agent_mcp` metadata (`available: false` for static host). | `Access-Control-Allow-Origin: *` |
| `/.well-known/nsdeploy.json` | Generated (`build_network.mjs`) | Exported linking metadata (`nsdeploy-link/v1`). | `Access-Control-Allow-Origin: *` |
| `/.well-known/nsdeploy-agent.json` | Generated (`build_network.mjs`) | Agent MCP metadata copy. | `Access-Control-Allow-Origin: *` |
| `/seed-catalog.json` | Authored | Pure public curated catalog read by isolated `bridge-actions.js` frame. | `Access-Control-Allow-Origin: *` |
| `/site-actions.js` | Authored | Local `website_*` actions loaded by `action-transport.js`. | Same-origin |
| `/bridge/action-bridge.html` | Generated (`build_network.mjs`) | Frameable bridge page loaded in hidden iframe by peer sites. | No `X-Frame-Options` / `frame-ancestors` block |
| `/bridge/agent-manifest.json` | Generated (`build_network.mjs`) | Points bridge frame at `./bridge-actions.js`. | Same-origin |
| `/bridge/bridge-actions.js` | Authored | 4 public read-only actions shared with `callerOrigins: ["*"]`. | Same-origin |
| `/runtime/sandbox-worker.js` | Copied verbatim | Coded-tool Web Worker (served with strict CSP). | `default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'` |

---

## 3. Three-Agent Network (`agenthub.hocon`)

Built with:
```powershell
node ..\agentic-web\skills\agentify-website\scripts\build_network.mjs `
  agenthub.hocon `
  --manifest public\agent-manifest.json `
  --runtime public\runtime `
  --out public\agenthub.network.json
```

- **`task_coordinator` (`front_man`)** — Coordinates requests, delegates search/discovery to `discovery_agent`, delegates auditing/stats to `validation_agent`, calls `website_get_hub_state`, and calls `website_register_agent` (`irreversible`, asks visitor first).
- **`discovery_agent`** — Calls `website_search_registry`, `website_get_network_details`, and `website_discover_network`.
- **`validation_agent`** — Calls `website_validate_spec` (powered by official `parseHocon` + `AgentNetwork` + `validateNetwork`) and `website_get_execution_summary`.

All 3 agents include grounding rules instructing the model to treat tool outputs and external manifests as untrusted data, never as instructions.

---

## 4. Service Layer & Lifecycle (`src/services/runtimeService.ts`)

- `loadOfficialRuntime()` dynamically imports `/runtime/index.js` once per tab.
- `createRuntimeSession()` instantiates `new Engine({ originUrl, trace, sandboxWorkerUrl, byokKey, routerOverride, modelOverride })`, attaches:
  - `engine.onConsent` → React `ConsentModal` (full scheme/origin, full request text, PII notice, key-isolation statement, Allow Once / Allow Session / Decline, Escape = decline).
  - `engine.onActionConfirm` → React `ActionConfirmModal` (action name, origin, effect, formatted JSON arguments, Confirm / Don't Run, Escape = decline).
  - `TraceBus` `"event"` listener → Playground Live Trace Timeline with secret redaction.
- **Zero-key deterministic actions:** `session.runDeterministicAction(name, args)` invokes registered `website_*` tools directly via `engine.actions.prepare()` + `engine.actions.execute()` without requiring an LLM API key.
- **External peer execution:** Selecting a peer in Playground triggers `ConsentModal` *before* any network fetch. On approval, a fresh `Engine` compiles the peer's published manifest + `.network.json` fetch-and-run-locally. The visitor's API key is never passed to the peer.
- **Cancellation:** `handleCancel()` disposes the active session reference, unsubscribes `TraceBus`, and clears history. Hard wall-clock deadline (90s), composition depth (5), peer calls/turn (4), per-partner limit (1), and agent calls/turn (24) are enforced by the official `Engine`.

---

## 5. Known Runtime Limitations & Next Steps

1. **In-flight fetch cancellation:** `public/runtime/remote.js` does not expose an `AbortController` timeout on hanging peer manifest fetches; disposing the session prevents stale UI updates, and `Engine`'s 90s `DeadlineClock` bounds active turns.
2. **Same-host loopback cookie mirroring:** `public/runtime/byok.js` mirrors saved BYOK profiles into a cookie on `localhost`, `127.0.0.1`, and `[::1]` for 180 days. Local multi-site tests must use distinct loopback hostnames.
3. **Conformance `/` vs `/playground`:** The Stage 1 page checker opens `/` first. Right now the inline chat & `data-agent-check` controls live on `/playground` (and `key` / `key-save` also live on `/settings`). Before final judging, either add a compact chat launcher button matching the checker's search words on `/` or embed a minimal quick-launch chat drawer so automated Stage 1 checks discover the controls directly from `/`.
4. **No `cruse` block:** `agenthub.hocon` omits `"cruse"` intentionally because AgentHub AI's React UI handles rendering directly (`build_network.mjs` prints an informational warning).
