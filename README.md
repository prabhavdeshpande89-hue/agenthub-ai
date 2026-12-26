# AgentHub AI — Open Agent Discovery & Collaboration Network

An open-source, browser-based **agent discovery, validation, and multi-agent collaboration platform** built for the **Cognizant Open Agentic Web Challenge** and aligned with **Open Agentic Web MVP Profile 0.3**.

- **Live Production URL:** https://agenthub-ai-phi.vercel.app/
- **Published Agentic Network:** https://agenthub-ai-phi.vercel.app/agenthub
- **Manifest:** https://agenthub-ai-phi.vercel.app/agent-manifest.json
- **Network Definition:** https://agenthub-ai-phi.vercel.app/agenthub.network.json
- **GitHub Repository:** https://github.com/prabhavdeshpande89-hue/agenthub-ai
- **Reference Specification:** https://github.com/cognizant-ai-labs/agentic-web

---

## Key Features

- **Discover Agents (`/discover`):** Search, multi-facet filter, sort, grid/list toggle, live HTTPS manifest discovery (`credentials: "omit"`), and copyable details drawer.
- **Agent Registry (`/registry`):** Browser-local registry with seed catalog separation, canonical URL duplicate prevention, explicit consent before fetching external origins, validation badges, and safe deletion confirmation.
- **Agent Playground (`/playground` & `/agenthub`):** Official browser runtime (`public/runtime/index.js`, Apache 2.0), interactive **3D (Three.js + OrbitControls) & 2D SVG topology**, AI processing orb, streaming response preview, safe Markdown & syntax highlighting, collapsible **Zero-Key Developer Tools**, live `TraceBus` timeline, and expandable JSON output inspector.
- **Spec Validator (`/validator`):** Compact hero with interactive **3D security shield**, animated network scanner, line-numbered syntax-highlighted JSON editor (`Format`, `Copy`, `Fullscreen`), interactive donut chart with animated counters, expandable finding cards, and collapsible network architecture graph.
- **Activity Logs (`/logs`):** Interactive observability dashboard with ambient **3D monitoring globe**, 8 KPI tiles, area/donut/duration/distribution charts, execution waterfall timeline, multi-facet search/filters, redacted JSON details drawer, and JSON/CSV export.
- **Settings (`/settings`):** Tabbed control centre with **3D configuration illustration**, visual provider cards (Zero-Key, Otari US/EU, Gemini, OpenRouter, OpenAI, Custom), animated **Browser → Official Runtime → Provider** flow diagram, explicit **Test Connection** probe, masked BYOK key controls, locked mandatory security guardrails, visual Light/Dark/System theme previews, and local storage management.
- **Documentation (`/docs`):** Three-column Mintlify/Stripe-style portal with interactive **3D/2D architecture diagram**, `Ctrl+K` keyboard-navigable search, 8 step-by-step educational workflows, exact references for all 3 agents & 7 website tools, code blocks, conformance disclosures, and troubleshooting accordion.
- **Global Light / Dark / System Theme:** Zero-FOUC persistence via `localStorage` (`agenthub.theme.v1`) with full `prefers-reduced-motion` support across CSS and all 5 Three.js scenes.

---

## Three-Agent Architecture

Defined in [`public/agenthub.network.json`](public/agenthub.network.json):

| Agent | Role | Tools / Delegation |
| :--- | :--- | :--- |
| **`task_coordinator`** | Front Agent (`front_man`) | `discovery_agent`, `validation_agent`, `website_get_hub_state`, `website_register_agent` |
| **`discovery_agent`** | Specialist Agent | `website_search_registry`, `website_get_network_details`, `website_discover_network` |
| **`validation_agent`** | Specialist Agent | `website_validate_spec`, `website_get_execution_summary` |

## Seven Website Tools

Implemented in [`public/site-actions.js`](public/site-actions.js) and exposed via the official `ActionRegistry`:

| Tool | Effect | Purpose |
| :--- | :--- | :--- |
| `website_get_hub_state` | `read` | Catalog counts, spec baseline (`MVP Profile 0.3`), and runtime limits. |
| `website_get_execution_summary` | `read` | Public non-sensitive activity log totals and statuses. |
| `website_search_registry` | `read` | Search registered agents by keyword, capability, tag, or status. |
| `website_get_network_details` | `read` | Look up stored metadata for a registered network by id or name. |
| `website_discover_network` | `read` | Fetch and inspect a public HTTPS `agent-manifest.json` (`credentials: "omit"`, 12s timeout). |
| `website_validate_spec` | `read` | Deterministic MVP Profile 0.3 checks on a URL or raw JSON/HOCON text. |
| `website_register_agent` | `irreversible` | Add a network URL to the local registry **after explicit confirmation modal approval**. |

---

## Zero-Key Mode, Gemini BYOK & Security

- **Zero-Key Mode:** Discovery, Registry, Validator, and all 7 deterministic `website_*` actions work with **no LLM API key**.
- **Bring Your Own Key (BYOK):** Keys stay **in memory by default** (optional `localStorage` opt-in), are sent **solely** to your configured OpenAI-compatible router, and are never hardcoded, written to logs, exported, or sent to external agent peers.
- **Explicit Consent & Isolation:** `ConsentModal` gates external peer fetches/calls; `ActionConfirmModal` gates irreversible actions (`website_register_agent`); `sly_data` is denied by default across agent-site boundaries.
- **Structural Validation ≠ Trustworthiness:** Passing browser structural checks confirms JSON/schema/reference hygiene only — it does **not** prove an external network is safe, honest, or immune to prompt injection. Always verify CORS headers, redirects, and headless browser checks with the official CLI.
- **Gemini BYOK vs. Official Otari Acceptance:** Live Gemini BYOK multi-agent execution has been manually verified by the user, **not** by the official conformance checker. Official Otari real-model acceptance (`P2 page.model`) requires running `check_site.mjs` with `CONFORMANCE_OTARI_API_KEY`.

---

## Technology Stack

- **Frontend:** React 19, Vite 8, TypeScript 7, Tailwind CSS 4, React Router DOM 7, Lucide React
- **3D & Content:** Three.js (`OrbitControls`), `react-markdown`, `remark-gfm`, Ajv
- **Agent Runtime:** Verbatim patched `nsdeploy` browser runtime (`public/runtime/`, Apache 2.0)
- **Hosting:** Vercel (static SPA + explicit CORS headers on public JSON specs + sandbox CSP)

---

## Local Installation & Verification

```bash
npm install
npm run dev       # Local dev server (http://localhost:5173)
npm run build     # Type-check + production build (dist/)
npm run lint      # oxlint check
npm test          # 32 unit & integration tests (Node test runner)
npm run preview   # Serve built dist/ locally
```

### Official Conformance Testing

```bash
# Stage 1 + scripted Stage 2 browser check (local preview)
node ../agentic-web/conformance/check_site.mjs http://127.0.0.1:4173/agenthub --local-site --scripted-only

# Production HTTPS check (scripted only)
node ../agentic-web/conformance/check_site.mjs https://agenthub-ai-phi.vercel.app/agenthub --scripted-only

# Production HTTPS check including real Otari model acceptance (P2)
CONFORMANCE_OTARI_API_KEY=<your-otari-key> node ../agentic-web/conformance/check_site.mjs https://agenthub-ai-phi.vercel.app/agenthub
```

---

## Testing Summary & Known Limitations

- **Build:** `npm run build` PASS (route-based lazy splitting; initial entry `index-*.js` ~`377 kB` / `114 kB` gzip; shared lazy `three.module` chunk ~`598 kB` / `149 kB` gzip).
- **Lint:** `npm run lint` PASS (`0` errors, `4` pre-existing warnings).
- **Automated Tests:** `npm test` PASS (**32/32** — BYOK, network switching race guards, spec validation, all 7 actions, security/secret scans, Agent Atlas `frontMan` metadata, URL normalization, and theme persistence).
- **Local Production Conformance (`--local-site --scripted-only`):** `EXIT=0` (`25` PASS, `1` expected localhost HTTP warning `S2`, `0` FAIL, `2` INFO).
- **Known Limitations:**
  - `P2 page.model` (official real Otari model acceptance) is skipped when `CONFORMANCE_OTARI_API_KEY` is not provided.
  - External peers requiring non-CORS endpoints or server-side MCP facades cannot be called directly from a static browser bundle.
  - See [REGRESSION_TEST_REPORT.md](REGRESSION_TEST_REPORT.md) and [CONFORMANCE_TEST_REPORT.md](CONFORMANCE_TEST_REPORT.md) for full evidence.

---

## Attribution & License

Integrates the official patched `nsdeploy` browser runtime from [cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web) (Apache 2.0) verbatim under `public/runtime/`.
