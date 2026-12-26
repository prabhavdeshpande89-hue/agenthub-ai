export interface DocSectionMeta {
  id: string
  group: 'Overview' | 'Architecture' | 'Reference' | 'Guides'
  title: string
  keywords: string[]
}

export const DOC_SECTIONS: DocSectionMeta[] = [
  { id: 'introduction', group: 'Overview', title: 'Introduction', keywords: ['agenthub', 'overview', 'mvp', 'open agentic web', 'cognizant'] },
  { id: 'getting-started', group: 'Overview', title: 'Getting Started', keywords: ['start', 'quickstart', 'zero-key', 'byok', 'prompt', 'trace'] },
  { id: 'architecture', group: 'Architecture', title: 'System Architecture', keywords: ['3d', 'runtime', 'browser', 'coordinator', 'localstorage', 'peers'] },
  { id: 'workflows', group: 'Architecture', title: 'Interactive Workflows', keywords: ['discovery', 'validation', 'registration', 'consent', 'delegation', 'byok'] },
  { id: 'agents', group: 'Reference', title: 'Local Agents (3)', keywords: ['task_coordinator', 'discovery_agent', 'validation_agent', 'front_man'] },
  { id: 'tools', group: 'Reference', title: 'Website Tools (7)', keywords: ['website_get_hub_state', 'website_get_execution_summary', 'website_search_registry', 'website_get_network_details', 'website_discover_network', 'website_validate_spec', 'website_register_agent'] },
  { id: 'code-examples', group: 'Guides', title: 'Code Examples', keywords: ['manifest', 'network.json', 'hocon', 'conformance', 'cli', 'otari', 'gemini'] },
  { id: 'security', group: 'Guides', title: 'Security & Conformance', keywords: ['security', 'byok', 'sly_data', 'consent', 'stage 1', 'otari', 'trust'] },
  { id: 'troubleshooting', group: 'Guides', title: 'Troubleshooting & FAQ', keywords: ['cors', 'error', 'quota', '401', '429', 'duplicate', 'invalid url', 'warning'] },
  { id: 'references', group: 'Guides', title: 'Official References', keywords: ['github', 'spec', 'neuro san', 'providers', 'directory'] },
]

export interface LocalAgentDoc {
  name: string
  role: string
  accent: string
  description: string
  capabilities: string[]
  tools: string[]
  delegatesTo: string[]
  exampleQueries: string[]
}

export const LOCAL_AGENTS: LocalAgentDoc[] = [
  {
    name: 'task_coordinator',
    role: 'Front Agent (front_man)',
    accent: '#3b82f6',
    description:
      'Entry coordinator declared in agent-manifest.json. Delegates discovery and validation work to specialist agents, summarizes hub state, and invokes website_register_agent only when explicitly requested by the visitor.',
    capabilities: ['Multi-agent orchestration', 'Hub overview reporting', 'User-confirmed registration'],
    tools: ['discovery_agent', 'validation_agent', 'website_get_hub_state', 'website_register_agent'],
    delegatesTo: ['discovery_agent', 'validation_agent'],
    exampleQueries: [
      'Give me a summary of AgentHub AI’s catalog and execution stats.',
      'Register https://peer.example/network after inspecting it.',
    ],
  },
  {
    name: 'discovery_agent',
    role: 'Specialist Agent',
    accent: '#14b8a6',
    description:
      'Searches the registered catalog, reads full stored metadata for a registered network, and fetches public HTTPS agent-manifest.json documents with credentials omitted. Clearly marks seed entries as curated records.',
    capabilities: ['Catalog search', 'Network metadata lookup', 'Public manifest discovery'],
    tools: ['website_search_registry', 'website_get_network_details', 'website_discover_network'],
    delegatesTo: [],
    exampleQueries: [
      'Search the registry for agents supporting MCP or spec auditing.',
      'Discover the agent network at https://agent-atlas-phi.vercel.app/agent_atlas',
    ],
  },
  {
    name: 'validation_agent',
    role: 'Specialist Agent',
    accent: '#8b5cf6',
    description:
      'Runs deterministic MVP Profile 0.3 structural checks against public URLs or raw JSON/HOCON text and reads non-sensitive execution summary counts. Always separates browser checks from CLI-only checks and trustworthiness.',
    capabilities: ['Structural MVP 0.3 auditing', 'Execution summary retrieval', 'CLI-only gap reporting'],
    tools: ['website_validate_spec', 'website_get_execution_summary'],
    delegatesTo: [],
    exampleQueries: [
      'Validate a pasted network JSON and explain which checks need the official CLI.',
      'Show recent public execution counts.',
    ],
  },
]

export interface WebsiteToolDoc {
  name: string
  effect: 'read' | 'irreversible'
  owner: string
  description: string
  params: Array<{ name: string; type: string; required: boolean; desc: string }>
  outputSummary: string
  example: string
  consent: string
  errors: string[]
}

export const WEBSITE_TOOLS: WebsiteToolDoc[] = [
  {
    name: 'website_get_hub_state',
    effect: 'read',
    owner: 'task_coordinator',
    description: 'Read AgentHub AI’s catalog summary counts, platform capabilities, spec baseline (MVP Profile 0.3), and runtime limits. Changes nothing.',
    params: [],
    outputSummary: '{ platform, specProfile, totalRegisteredNetworks, seedEntries, userRegisteredEntries, structurallyValidated, bridgeDeclaredCount, executedTasksLogged, runtimeLimits }',
    example: '{}',
    consent: 'None required (read-only).',
    errors: ['Returns empty seed fallback if localStorage is restricted.'],
  },
  {
    name: 'website_get_execution_summary',
    effect: 'read',
    owner: 'validation_agent',
    description: 'Return public non-sensitive counts of activity logs and execution statuses recorded in this browser tab. Never exposes API keys or private inputs.',
    params: [],
    outputSummary: '{ totalLogEntries, demoLogEntries, byStatus, byCategory, recentActions[] }',
    example: '{}',
    consent: 'None required (read-only).',
    errors: ['Returns zero counts if no logs are stored.'],
  },
  {
    name: 'website_search_registry',
    effect: 'read',
    owner: 'discovery_agent',
    description: 'Search AgentHub AI’s registered agent catalog by keyword, capability, tag, or validation status. Changes nothing.',
    params: [
      { name: 'query', type: 'string (max 120)', required: false, desc: 'Keyword matching name, description, network name, capability, or tag.' },
      { name: 'status', type: '"all" | "validated" | "warnings" | "failed" | "pending" | "unverified"', required: false, desc: 'Optional validation status filter.' },
    ],
    outputSummary: '{ totalMatches, results[] (up to 15 slim agent records) }',
    example: '{ "query": "mcp", "status": "all" }',
    consent: 'None required (read-only).',
    errors: ['Invalid enum value rejected by JSON Schema validation.'],
  },
  {
    name: 'website_get_network_details',
    effect: 'read',
    owner: 'discovery_agent',
    description: 'Retrieve stored metadata for a single registered agent network by its id, networkName, or exact name. Changes nothing.',
    params: [
      { name: 'identifier', type: 'string (1..120)', required: true, desc: 'The registered agent id, networkName, or exact name.' },
    ],
    outputSummary: '{ ok: true, network: { ...slimAgent, siteUrl, sourceLabel, sampleQueries } } or { ok: false, reason }',
    example: '{ "identifier": "agent_atlas" }',
    consent: 'None required (read-only).',
    errors: ['Returns { ok: false, reason } when no matching network is registered.'],
  },
  {
    name: 'website_discover_network',
    effect: 'read',
    owner: 'discovery_agent',
    description: 'Fetch and inspect a public Open Agentic Web site, agent-manifest.json, or network URL using credentials: "omit" and a 12s timeout.',
    params: [
      { name: 'url', type: 'string (8..500)', required: true, desc: 'Public HTTPS site URL, agent-manifest.json URL, or network URL.' },
    ],
    outputSummary: '{ ok, brand, networkName, frontMan, networkUrl, manifestUrl, agentNames[], peerMode, sharesBridge }',
    example: '{ "url": "https://agent-atlas-phi.vercel.app/agent_atlas" }',
    consent: 'Read-only fetch from browser; external Playground network execution always asks via ConsentModal.',
    errors: ['Non-HTTPS scheme (outside loopback), embedded credentials, HTTP 4xx/5xx, CORS block, 12s timeout.'],
  },
  {
    name: 'website_validate_spec',
    effect: 'read',
    owner: 'validation_agent',
    description: 'Run deterministic MVP Profile 0.3 structural validation on either a public HTTPS URL or raw JSON/HOCON text using the official runtime parser and validator.',
    params: [
      { name: 'url', type: 'string (max 500)', required: false, desc: 'Public HTTPS URL of a site, manifest, or network file.' },
      { name: 'specText', type: 'string (max 40000)', required: false, desc: 'Raw JSON or HOCON content to validate offline.' },
    ],
    outputSummary: '{ ok, overall, errors[], warnings[], findings[], cliOnlyChecks[] }',
    example: '{ "url": "https://peer.example/agent-manifest.json" }',
    consent: 'None required (read-only).',
    errors: ['Neither url nor specText supplied, malformed JSON/HOCON, broken references, forbidden sly_data wildcards, CORS/fetch failure.'],
  },
  {
    name: 'website_register_agent',
    effect: 'irreversible',
    owner: 'task_coordinator',
    description: 'Add a public Open Agentic Web network URL to the visitor’s local AgentHub registry after fetching its manifest.',
    params: [
      { name: 'url', type: 'string (8..500)', required: true, desc: 'Public HTTPS site URL, agent-manifest.json URL, or network URL to register.' },
    ],
    outputSummary: '{ ok: true, registered: slimAgent } or { ok: false, reason }',
    example: '{ "url": "https://peer.example/my_network" }',
    consent: 'MANDATORY — marked effect: "irreversible". ActionConfirmModal displays exact action, origin, and arguments before execution.',
    errors: ['User declines confirmation (status: cancelled), duplicate network URL ({ ok: false }), invalid URL, or manifest fetch/CORS failure.'],
  },
]

export interface WorkflowDemo {
  id: string
  title: string
  summary: string
  steps: Array<{ label: string; actor: string; detail: string; accent: string }>
}

export const WORKFLOW_DEMOS: WorkflowDemo[] = [
  {
    id: 'discovery',
    title: 'Network Discovery',
    summary: 'How AgentHub resolves a public HTTPS URL into a manifest and network definition.',
    steps: [
      { label: 'Parse URL', actor: 'discoveryService', detail: 'Validates https:// (or loopback), rejects embedded credentials, extracts base URL and optional network name.', accent: '#3b82f6' },
      { label: 'Fetch Manifest', actor: 'Browser fetch', detail: 'GET <base>/agent-manifest.json with credentials: "omit" and 12s timeout.', accent: '#14b8a6' },
      { label: 'Resolve Network', actor: 'Parser', detail: 'Matches networks[].name (or first entry), reads hocon path, and fetches resolved JSON.', accent: '#8b5cf6' },
      { label: 'Display Metadata', actor: 'UI', detail: 'Renders brand, front_man, peerMode, and bridge declaration honestly.', accent: '#10b981' },
    ],
  },
  {
    id: 'validation',
    title: 'Structural Validation',
    summary: 'Deterministic browser-side MVP Profile 0.3 audit sequence.',
    steps: [
      { label: 'Parse Input', actor: 'Validator', detail: 'Parses JSON/HOCON safely via Ajv and official runtime parser.', accent: '#3b82f6' },
      { label: 'Schema & Refs', actor: 'Rules Engine', detail: 'Checks M3, N3–N12, front_man existence, duplicate names, and sly_data rules.', accent: '#8b5cf6' },
      { label: 'Secret Scan', actor: 'F1 Guard', detail: 'Scans for known API key / Bearer token patterns without echoing secrets.', accent: '#f59e0b' },
      { label: 'CLI Gap Report', actor: 'UI', detail: 'Lists checks that still require check_site.mjs (CORS headers, redirects, P1–P6).', accent: '#10b981' },
    ],
  },
  {
    id: 'registration',
    title: 'Network Registration',
    summary: 'Adding a public network to your browser-local registry with duplicate prevention.',
    steps: [
      { label: 'User Submits URL', actor: 'Registry / Agent', detail: 'Validates HTTPS URL format and checks for existing normalized URLs.', accent: '#3b82f6' },
      { label: 'Consent Gate', actor: 'ActionConfirmModal', detail: 'When triggered by website_register_agent, displays exact origin & arguments.', accent: '#f59e0b' },
      { label: 'Manifest Probe', actor: 'Browser fetch', detail: 'Fetches metadata cleanly with credentials: "omit".', accent: '#14b8a6' },
      { label: 'Persist Locally', actor: 'localStorage', detail: 'Saves record under agenthub.registry.v1 (rejects duplicates cleanly).', accent: '#10b981' },
    ],
  },
  {
    id: 'consent',
    title: 'Consent Confirmation',
    summary: 'MVP Profile 0.3 §3.2 approval gate before contacting third-party origins.',
    steps: [
      { label: 'Request Intercepted', actor: 'Official Runtime', detail: 'Runtime pauses before loading an external manifest or irreversible tool.', accent: '#3b82f6' },
      { label: 'Modal Displayed', actor: 'ConsentModal', detail: 'Shows target origin, label, full request text, and key-isolation notice.', accent: '#f59e0b' },
      { label: 'User Decision', actor: 'Visitor', detail: 'Allow Once, Allow for Session, or Decline (Escape always declines).', accent: '#8b5cf6' },
      { label: 'Safe Continuation', actor: 'Runtime', detail: 'Only proceeds if approved; declining sends zero external requests.', accent: '#10b981' },
    ],
  },
  {
    id: 'local-exec',
    title: 'Local Agent Execution',
    summary: 'Running AgentHub’s deterministic zero-key actions directly inside the browser.',
    steps: [
      { label: 'Action Invoked', actor: 'Zero-Key Tools', detail: 'User runs e.g. website_get_hub_state without any LLM API key.', accent: '#3b82f6' },
      { label: 'ActionRegistry', actor: 'Official Runtime', detail: 'Validates arguments against tool inputSchema and checks effect type.', accent: '#8b5cf6' },
      { label: 'Execute Handler', actor: 'site-actions.js', detail: 'Reads local state / fetches public URL safely inside browser origin.', accent: '#14b8a6' },
      { label: 'Trace & Output', actor: 'Playground UI', detail: 'Renders InteractiveJsonViewer, node duration, and TraceBus event.', accent: '#10b981' },
    ],
  },
  {
    id: 'delegation',
    title: 'Multi-Agent Delegation',
    summary: 'How task_coordinator routes natural-language prompts to specialist agents (BYOK).',
    steps: [
      { label: 'User Prompt', actor: 'Playground', detail: 'Natural-language request sent to task_coordinator (front_man).', accent: '#3b82f6' },
      { label: 'LLM Planning', actor: 'BYOK Router', detail: 'Model receives instructions + declared tool list (no API key leaks to peers).', accent: '#06b6d4' },
      { label: 'Delegate', actor: 'Specialist', detail: 'Calls discovery_agent or validation_agent inside composition depth limit.', accent: '#14b8a6' },
      { label: 'Synthesize', actor: 'task_coordinator', detail: 'Combines tool results into a grounded Markdown response.', accent: '#10b981' },
    ],
  },
  {
    id: 'external',
    title: 'External Peer Execution',
    summary: 'Fetch-and-run-locally cross-website execution without executing untrusted remote scripts.',
    steps: [
      { label: 'Select Peer', actor: 'Playground', detail: 'Immediately disposes previous runtime via RuntimeSessionManager.', accent: '#3b82f6' },
      { label: 'Approve Contact', actor: 'ConsentModal', detail: 'Visitor explicitly approves fetching the peer’s manifest origin.', accent: '#f59e0b' },
      { label: 'Compile Locally', actor: 'Official Runtime', detail: 'Loads peer JSON data locally; API key stays strictly inside router client.', accent: '#8b5cf6' },
      { label: 'Isolated Session', actor: 'Browser', detail: 'Peer conversation and trace stay separated by targetId.', accent: '#10b981' },
    ],
  },
  {
    id: 'byok',
    title: 'BYOK Model Requests',
    summary: 'Visitor-controlled credential flow from Settings/Playground to your chosen LLM router.',
    steps: [
      { label: 'Configure Key', actor: 'llmConfigStore', detail: 'Stored in shared memory by default (localStorage only if opted in).', accent: '#3b82f6' },
      { label: 'Runtime Session', actor: 'Engine', detail: 'Reads latest config signature; recompiles cleanly when provider changes.', accent: '#8b5cf6' },
      { label: 'Direct Request', actor: 'LlmClient', detail: 'Sends Bearer token ONLY to configured router base_url.', accent: '#06b6d4' },
      { label: 'Redacted Errors', actor: 'UI', detail: 'Any HTTP 401/404/429 error strips key literals before display.', accent: '#10b981' },
    ],
  },
]

export const GETTING_STARTED_STEPS = [
  { title: 'Open AgentHub AI', desc: 'Start in the Dashboard or launch the Agent Playground directly in zero-key mode.' },
  { title: 'Explore Networks', desc: 'Browse curated reference examples and community deployments in Discover Agents.' },
  { title: 'Discover a Public URL', desc: 'Inspect any HTTPS site publishing agent-manifest.json with credentials omitted.' },
  { title: 'Validate the Spec', desc: 'Use Spec Validator to audit manifest and network JSON against MVP Profile 0.3.' },
  { title: 'Register Locally', desc: 'Add valid networks to your browser-local Agent Registry (duplicates are blocked).' },
  { title: 'Run Zero-Key Tools', desc: 'Execute all 7 website_* deterministic tools in the Playground with no API key.' },
  { title: 'Configure a Provider', desc: 'Optionally add an Otari, Gemini, OpenRouter, or OpenAI-compatible key in Settings.' },
  { title: 'Execute a Prompt', desc: 'Run natural-language multi-agent turns through task_coordinator and specialists.' },
  { title: 'Inspect Traces & Logs', desc: 'Review the live 3D/2D graph, TraceBus timeline, and Activity Logs waterfall.' },
]

export const CODE_EXAMPLES = {
  manifest: `{
  "brand": "AgentHub AI",
  "networks": [
    {
      "name": "agenthub",
      "front_man": "task_coordinator",
      "hocon": "./agenthub.network.json"
    }
  ],
  "llm_router": {
    "base_url": "https://api.otari.ai/api/v1",
    "mock": false,
    "byok_router": "https://api.otari.ai/api/v1"
  },
  "peer_policy": { "mode": "closed", "deny_origins": [] },
  "actions": {
    "version": 1,
    "module": "./site-actions.js",
    "bridge": "./bridge/action-bridge.html",
    "agentTools": [
      "get_hub_state", "search_registry", "discover_network",
      "get_network_details", "validate_spec", "get_execution_summary",
      "register_agent"
    ]
  }
}`,
  network: `{
  "llm_config": { "model_name": "alibaba/qwen3.8-flash" },
  "max_steps": 12,
  "tools": [
    {
      "name": "task_coordinator",
      "function": { "description": "Coordinates AgentHub AI tasks.", "parameters": { "type": "object", "properties": { "request": { "type": "string" } }, "required": ["request"] } },
      "tools": ["discovery_agent", "validation_agent", "website_get_hub_state", "website_register_agent"]
    },
    { "name": "website_get_hub_state", "toolbox": "website_get_hub_state" },
    { "name": "website_register_agent", "toolbox": "website_register_agent" }
  ]
}`,
  toolDef: `actions.register({
  name: "get_hub_state",
  description: "Read catalog counts and runtime limits. Changes nothing.",
  effect: "read", // use "irreversible" for state-changing actions
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  execute: async () => ({
    platform: "AgentHub AI",
    specProfile: "MVP Profile 0.3",
  }),
});`,
  discovery: `# Resolve an Open Agentic Web network URL (§3.2)
# Network URL: https://peer.example/agents/transit

curl -i https://peer.example/agents/agent-manifest.json
# Expect HTTP 200 and header: Access-Control-Allow-Origin: *

# Match networks[].name === "transit", then resolve networks[].hocon`,
  byokConfig: `{
  "providerId": "otari-us",
  "baseUrl": "https://api.otari.ai/api/v1",
  "model": "alibaba/qwen3.8-flash",
  "apiKey": "<YOUR_API_KEY>",
  "saveKeyLocally": false
}`,
  conformance: `# Stage 1 + scripted Stage 2 browser check
node ../agentic-web/conformance/check_site.mjs http://127.0.0.1:5173/playground --local-site --scripted-only

# Production site check (HTTPS required)
node ../agentic-web/conformance/check_site.mjs https://your-site.example/agenthub`,
}

export const TROUBLESHOOTING_FAQS = [
  {
    q: 'Invalid network URL error',
    a: 'URLs must use https:// (http:// is allowed only for localhost, 127.0.0.1, or [::1]) and must not contain embedded user:pass@ credentials.',
  },
  {
    q: 'Network discovery fails or times out',
    a: 'Discovery uses a 12-second AbortController timeout with credentials: "omit". Confirm the target site publishes agent-manifest.json publicly without redirects to login pages.',
  },
  {
    q: 'CORS errors when fetching manifests or calling providers',
    a: 'Published agent-manifest.json, .network.json, and links.json must send Access-Control-Allow-Origin: *. Browsers hide blocked CORS headers, so use check_site.mjs to verify headers accurately.',
  },
  {
    q: 'Invalid API key (HTTP 401) or region mismatch (HTTP 421)',
    a: 'Verify the key matches the selected provider. EU Otari keys (otk_v1_eu_) require https://eu.api.otari.ai/api/v1 instead of the US endpoint. Key literals are redacted from error banners.',
  },
  {
    q: 'Provider quota or rate limit errors (HTTP 429)',
    a: 'Free router tiers (:free models) enforce strict rate limits. Switch to a supported tool-calling model or check your provider spending balance.',
  },
  {
    q: 'Model request fails or returns no tool calls',
    a: 'Ensure the selected model ID supports OpenAI-compatible function/tool calling. Test reachability from Settings → AI Providers → Test Connection.',
  },
  {
    q: 'Duplicate registration rejected',
    a: 'Registry normalization blocks duplicate network URLs. website_register_agent returns { ok: false, reason } cleanly and leaves existing entries untouched.',
  },
  {
    q: 'Validation warnings on localhost or standalone JSON',
    a: 'S2 warns on http://localhost during dev (expected). Validating a standalone .network.json without agent-manifest.json produces an N6 review note because front_man cross-checking needs the manifest.',
  },
  {
    q: 'Runtime execution stopped or cancelled',
    a: 'Switching target networks or clicking Stop immediately disposes the active RuntimeSessionManager session so stale async compilations or late responses never overwrite the active view.',
  },
]

export const OFFICIAL_REFERENCES = [
  {
    title: 'Official Cognizant Agentic Web Repository',
    url: 'https://github.com/cognizant-ai-labs/agentic-web',
    description: 'Reference docs, patched browser runtime, examples, and Stage 1 conformance checker.',
  },
  {
    title: 'Minimum Viable Specification (MVP Profile 0.3)',
    url: 'https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md',
    description: 'Normative rules for portable HOCON/JSON networks, peer loading, BYOK inference, and sly_data.',
  },
  {
    title: 'Neuro SAN Agent Network HOCON Reference',
    url: 'https://github.com/cognizant-ai-lab/neuro-san/blob/main/docs/agent_hocon_reference.md',
    description: 'Canonical schema model behind published .network.json documents.',
  },
  {
    title: 'LLM Providers & Browser CORS Guide',
    url: 'https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/providers/providers.md',
    description: 'Supported OpenAI-compatible routers and browser CORS behavior.',
  },
  {
    title: 'Community Agentic Websites Directory',
    url: 'https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/agentic_websites.md',
    description: 'PR-based directory of live Open Agentic Web deployments.',
  },
] as const
