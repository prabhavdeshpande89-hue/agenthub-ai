export type CheckStatus = 'pass' | 'warn' | 'review' | 'fail' | 'info'

export type ValidationBadgeState = 'validated' | 'warnings' | 'failed' | 'pending' | 'unverified'

export type NetworkOriginType = 'seed-community' | 'seed-example' | 'user-registered'

export interface AgentManifestNetworkEntry {
  name: string
  front_man: string
  hocon: string
  description?: string
  tags?: string[]
  sample_queries?: string[]
}

export interface AgentManifestLlmRouter {
  base_url?: string
  byok_router?: string
  mock?: boolean
  publisher_funded?: boolean
}

export interface AgentManifestPeerPolicy {
  mode?: 'closed' | 'open' | string
  deny_origins?: string[]
  denied_origins?: string[]
  note?: string
}

export interface AgentManifestActions {
  version?: number
  module?: string
  bridge?: string
  agentTools?: Array<string | { name?: string }>
  callerOrigins?: string[]
}

export interface AgentManifest {
  brand?: string
  networks: AgentManifestNetworkEntry[]
  llm_router?: AgentManifestLlmRouter
  allowed_peers?: string[]
  peer_policy?: AgentManifestPeerPolicy
  web_policy?: AgentManifestPeerPolicy
  agent_mcp?: {
    protocol?: string
    network?: string
    front_man?: string
    available?: boolean
    reason?: string
  }
  linking?: {
    protocol?: string
    exports?: Array<{
      network: string
      front_man: string
      aliases?: string[]
      url?: string
    }>
    imports?: unknown[]
    link_updates?: { mode?: string }
  }
  deployment?: {
    mode?: string
    self_contained_runtime?: boolean
    browser_mock?: boolean
    direct_byok?: boolean
    direct_mcp_requires_cors?: boolean
    public_mcp_facade?: boolean
  }
  actions?: AgentManifestActions
  theme?: { primary?: string }
  [key: string]: unknown
}

export interface NetworkToolDefinition {
  name?: string
  description?: string
  function?: {
    description?: string
    parameters?: Record<string, unknown>
  }
  instructions?: string
  tools?: Array<string | { url?: string; tools?: string[]; [key: string]: unknown }>
  class?: string
  toolbox?: string
  args?: Record<string, unknown>
  allow?: {
    sly_data?: unknown
    to_downstream?: { sly_data?: unknown }
    to_upstream?: { sly_data?: unknown }
    from_downstream?: { sly_data?: unknown }
    [key: string]: unknown
  }
  [key: string]: unknown
}

export interface AgentNetworkDocument {
  metadata?: {
    description?: string
    sample_queries?: string[]
    [key: string]: unknown
  }
  llm_config?: {
    model_name?: string
    [key: string]: unknown
  }
  max_steps?: number
  cruse?: { version?: number }
  link_labels?: Record<string, string>
  commondefs?: {
    replacement_strings?: Record<string, string>
    replacement_values?: Record<string, unknown>
  }
  tools?: NetworkToolDefinition[]
  [key: string]: unknown
}

export interface RegisteredAgent {
  id: string
  name: string
  networkName: string
  frontMan: string
  networkUrl: string
  manifestUrl: string
  siteUrl: string
  description: string
  capabilities: string[]
  tags: string[]
  agentCount: number
  peerMode: 'closed' | 'open' | 'unspecified'
  sharesBridge: boolean
  validationStatus: ValidationBadgeState
  originType: NetworkOriginType
  isDemoData: boolean
  isLocalOnly?: boolean
  sourceLabel?: string
  sampleQueries: string[]
  connectedPeers: string[]
  addedAt: string
  lastCheckedAt?: string
  rawManifest?: AgentManifest
  rawNetwork?: AgentNetworkDocument
  validationSummary?: ValidationReport
}

export interface ValidationFinding {
  code: string
  id: string
  title: string
  spec: string
  status: CheckStatus
  message: string
  hint?: string
  scope: 'browser-deterministic' | 'cli-only'
}

export interface ValidationReport {
  targetLabel: string
  checkedAt: string
  overall: 'pass' | 'warn' | 'fail'
  counts: Record<CheckStatus, number>
  findings: ValidationFinding[]
  cliCommand: string
  formattedJson?: string
  parsedManifest?: AgentManifest | null
  parsedNetwork?: AgentNetworkDocument | null
  engineNote: string
}

export type ActivityActionCategory = 'discovery' | 'validation' | 'registry' | 'runtime' | 'settings' | 'collaboration'

export type ActivityStatus = 'success' | 'warning' | 'error' | 'pending' | 'preview'

export interface ActivityLogEntry {
  id: string
  timestamp: string
  agentName: string
  action: string
  category: ActivityActionCategory
  status: ActivityStatus
  durationMs: number | null
  details?: string
  isDemoData?: boolean
}

export interface LlmProviderPreset {
  id: 'otari-us' | 'otari-eu' | 'openrouter' | 'openai' | 'gemini' | 'groq' | 'anthropic' | 'huggingface' | 'ollama' | 'custom'
  name: string
  baseUrl: string
  defaultModel: string
  keyPrefixHint: string
  docsUrl: string
  note: string
}

export interface LlmSettings {
  enabled: boolean
  providerId: LlmProviderPreset['id']
  baseUrl: string
  model: string
  apiKey: string
  saveKeyLocally: boolean
}

export interface RuntimeConfig {
  maxCompositionDepth: number
  maxPartnerCallsPerTurn: number
  maxCallsPerPartner: number
  maxAgentCallsPerTurn: number
  deadlineSeconds: number
  defaultMaxSteps: number
  strictConsentPerCall: boolean
  enforcePrivateContextDenyByDefault: boolean
}

export interface PlaygroundMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: string
  status: 'sent' | 'preview' | 'error'
  agentName?: string
}

export interface CollaborationStep {
  id: string
  label: string
  actor: string
  target?: string
  status: 'pending' | 'awaiting-runtime' | 'ready' | 'blocked'
  note: string
  timestamp: string
}
