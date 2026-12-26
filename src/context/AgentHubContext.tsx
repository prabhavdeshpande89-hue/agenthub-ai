import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import type {
  ActivityActionCategory,
  ActivityLogEntry,
  ActivityStatus,
  LlmSettings,
  RegisteredAgent,
  RuntimeConfig,
  ValidationReport,
} from '../types/agentic'
import type { RuntimeActionConfirmItem, RuntimeConsentInfo } from '../types/runtime'
import { ActionConfirmModal } from '../components/ActionConfirmModal'
import { ConsentModal } from '../components/ConsentModal'
import { DEFAULT_RUNTIME_CONFIG, SAMPLE_DEMO_LOGS, SEED_REGISTERED_AGENTS } from '../data/seedData'
import { normalizeNetworkUrl } from '../services/discoveryService'
import { llmConfigStore, isByokReady } from '../services/llmConfigStore'
import { storageService } from '../services/storageService'
import { officialRuntimeService } from '../services/runtimeService'
import type { AgentRuntimeService, RuntimeCompileState } from '../services/runtimeService'

interface AddLogInput {
  agentName: string
  action: string
  category: ActivityActionCategory
  status: ActivityStatus
  durationMs: number | null
  details?: string
  isDemoData?: boolean
}

declare global {
  interface Window {
    __agenthubBridge?: {
      getAgents: () => RegisteredAgent[]
      getLogs: () => ActivityLogEntry[]
      registerAgent: (agent: RegisteredAgent) => { added: boolean; reason?: string }
    }
  }
}

interface AgentHubContextValue {
  agents: RegisteredAgent[]
  logs: ActivityLogEntry[]
  llmSettings: LlmSettings
  byokReady: boolean
  runtimeConfig: RuntimeConfig
  runtimeService: AgentRuntimeService
  runtimeCompileState: RuntimeCompileState
  runtimeCompileError: string | null
  setRuntimeCompileStatus: (state: RuntimeCompileState, error?: string | null) => void
  confirmedPeers: string[]
  stats: {
    totalAgents: number
    validatedAgents: number
    executedTasks: number
    failedExecutions: number
    connectedNetworks: number
    seedAgentsCount: number
  }
  registerAgent: (agent: RegisteredAgent) => { added: boolean; reason?: string }
  removeAgent: (id: string) => void
  applyValidationToAgent: (id: string, report: ValidationReport) => void
  recordConfirmedPeer: (origin: string) => void
  requestPeerConsent: (info: RuntimeConsentInfo) => Promise<'allow' | 'always' | 'decline'>
  requestActionConfirmation: (items: RuntimeActionConfirmItem[]) => Promise<boolean>
  addLog: (entry: AddLogInput) => void
  clearLogs: () => void
  updateLlmSettings: (next: LlmSettings) => void
  forgetLlmKey: () => void
  updateRuntimeConfig: (next: RuntimeConfig) => void
  clearAllData: () => void
}

const AgentHubContext = createContext<AgentHubContextValue | null>(null)

export function AgentHubProvider({ children }: { children: ReactNode }) {
  const [agents, setAgents] = useState<RegisteredAgent[]>(() => storageService.loadRegistry())
  const [logs, setLogs] = useState<ActivityLogEntry[]>(() => storageService.loadLogs())
  // Subscribed directly to the module-level single source of truth store so
  // Settings, Header, Playground, and Runtime never drift or drop in-memory keys.
  const llmSettings = useSyncExternalStore(
    llmConfigStore.subscribe,
    llmConfigStore.getSnapshot,
    llmConfigStore.getSnapshot,
  )
  const [runtimeConfig, setRuntimeConfig] = useState<RuntimeConfig>(() => storageService.loadRuntimeConfig())
  const [runtimeCompileState, setRuntimeCompileState] = useState<RuntimeCompileState>('idle')
  const [runtimeCompileError, setRuntimeCompileError] = useState<string | null>(null)
  const [confirmedPeers, setConfirmedPeers] = useState<string[]>([])

  const setRuntimeCompileStatus = useCallback((state: RuntimeCompileState, error?: string | null) => {
    setRuntimeCompileState(state)
    setRuntimeCompileError(error ?? null)
  }, [])

  const [pendingConsent, setPendingConsent] = useState<{
    info: RuntimeConsentInfo
    resolve: (decision: 'allow' | 'always' | 'decline') => void
  } | null>(null)

  const [pendingAction, setPendingAction] = useState<{
    items: RuntimeActionConfirmItem[]
    resolve: (confirmed: boolean) => void
  } | null>(null)

  const agentsRef = useRef(agents)
  const logsRef = useRef(logs)
  useEffect(() => { agentsRef.current = agents }, [agents])
  useEffect(() => { logsRef.current = logs }, [logs])

  useEffect(() => {
    storageService.saveRegistry(agents)
  }, [agents])

  useEffect(() => {
    storageService.saveLogs(logs)
  }, [logs])

  useEffect(() => {
    storageService.saveRuntimeConfig(runtimeConfig)
  }, [runtimeConfig])

  const addLog = useCallback((entry: AddLogInput) => {
    const record: ActivityLogEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    }
    setLogs((prev) => [record, ...prev])
  }, [])

  const registerAgent = useCallback(
    (agent: RegisteredAgent) => {
      const normalized = normalizeNetworkUrl(agent.networkUrl)
      const exists = agentsRef.current.some(
        (item) => normalizeNetworkUrl(item.networkUrl) === normalized,
      )
      if (exists) {
        return { added: false, reason: 'This agent network URL is already registered.' }
      }
      setAgents((prev) => [agent, ...prev])
      addLog({
        agentName: agent.name,
        action: `Registered agent network (${agent.networkName})`,
        category: 'registry',
        status: 'success',
        durationMs: null,
        details: agent.networkUrl,
        isDemoData: false,
      })
      return { added: true }
    },
    [addLog],
  )

  // Expose ONLY non-sensitive registry/log hooks for public/site-actions.js.
  // API keys and llmSettings are NEVER exposed here.
  useEffect(() => {
    if (typeof window === 'undefined') return
    window.__agenthubBridge = {
      getAgents: () => agentsRef.current,
      getLogs: () => logsRef.current,
      registerAgent: (agent) => registerAgent(agent),
    }
    return () => {
      delete window.__agenthubBridge
    }
  }, [registerAgent])

  const removeAgent = useCallback(
    (id: string) => {
      const target = agentsRef.current.find((a) => a.id === id)
      setAgents((prev) => prev.filter((a) => a.id !== id))
      if (target) {
        addLog({
          agentName: target.name,
          action: 'Removed network from local registry',
          category: 'registry',
          status: 'warning',
          durationMs: null,
          details: target.networkUrl,
          isDemoData: false,
        })
      }
    },
    [addLog],
  )

  const applyValidationToAgent = useCallback((id: string, report: ValidationReport) => {
    const nextStatus: RegisteredAgent['validationStatus'] =
      report.overall === 'pass'
        ? 'validated'
        : report.overall === 'warn'
          ? 'warnings'
          : 'failed'
    setAgents((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              validationStatus: nextStatus,
              lastCheckedAt: report.checkedAt,
              validationSummary: report,
            }
          : item,
      ),
    )
  }, [])

  const recordConfirmedPeer = useCallback(
    (origin: string) => {
      setConfirmedPeers((prev) => (prev.includes(origin) ? prev : [...prev, origin]))
      addLog({
        agentName: 'Peer Consent Gate',
        action: `Confirmed peer connection (${origin})`,
        category: 'collaboration',
        status: 'success',
        durationMs: null,
        details: 'Loaded fetch-and-run-locally after explicit visitor approval. API key withheld from peer.',
        isDemoData: false,
      })
    },
    [addLog],
  )

  const requestPeerConsent = useCallback(
    (info: RuntimeConsentInfo) =>
      new Promise<'allow' | 'always' | 'decline'>((resolve) => {
        setPendingConsent({ info, resolve })
      }),
    [],
  )

  const requestActionConfirmation = useCallback(
    (items: RuntimeActionConfirmItem[]) =>
      new Promise<boolean>((resolve) => {
        setPendingAction({ items, resolve })
      }),
    [],
  )

  const clearLogs = useCallback(() => {
    setLogs([])
  }, [])

  const updateLlmSettings = useCallback(
    (next: LlmSettings) => {
      const saved = llmConfigStore.update(next)
      addLog({
        agentName: 'Settings',
        action: isByokReady(saved)
          ? `Updated LLM configuration (${saved.providerId} / ${saved.model || 'default'})`
          : `Updated LLM provider preset (${saved.providerId}) — no key stored`,
        category: 'settings',
        status: 'success',
        durationMs: null,
        details: saved.saveKeyLocally
          ? 'Key persisted to origin-scoped localStorage per user opt-in.'
          : 'Key kept in session memory only (not written to localStorage).',
        isDemoData: false,
      })
    },
    [addLog],
  )

  const forgetLlmKey = useCallback(() => {
    llmConfigStore.forgetKey()
    addLog({
      agentName: 'Settings',
      action: 'Cleared configured BYOK API key',
      category: 'settings',
      status: 'warning',
      durationMs: null,
      details: 'Removed key from application memory, localStorage, sessionStorage, and loopback cookie.',
      isDemoData: false,
    })
  }, [addLog])

  const updateRuntimeConfig = useCallback(
    (next: RuntimeConfig) => {
      setRuntimeConfig(next)
      addLog({
        agentName: 'Runtime Policy',
        action: 'Updated browser execution limits',
        category: 'settings',
        status: 'success',
        durationMs: null,
        details: `Max depth ${next.maxCompositionDepth}, peer calls ${next.maxPartnerCallsPerTurn}/turn, deadline ${next.deadlineSeconds}s.`,
        isDemoData: false,
      })
    },
    [addLog],
  )

  const clearAllData = useCallback(() => {
    storageService.clearAllLocalData()
    llmConfigStore.reset()
    setAgents(SEED_REGISTERED_AGENTS)
    setLogs(SAMPLE_DEMO_LOGS)
    setRuntimeConfig(DEFAULT_RUNTIME_CONFIG)
    setConfirmedPeers([])
  }, [])

  const byokReady = isByokReady(llmSettings)

  // Honest metrics: seed/unverified networks are NEVER counted as connected peers or live validations.
  const stats = useMemo(() => {
    const totalAgents = agents.length
    const seedAgentsCount = agents.filter((a) => a.isDemoData).length
    const validatedAgents = agents.filter((a) => a.validationStatus === 'validated' && !a.isDemoData).length
    const executedTasks = logs.filter((l) => !l.isDemoData && l.category === 'runtime' && l.status === 'success').length
    const failedExecutions = logs.filter((l) => !l.isDemoData && l.status === 'error').length
    const connectedNetworks = confirmedPeers.length
    return {
      totalAgents,
      validatedAgents,
      executedTasks,
      failedExecutions,
      connectedNetworks,
      seedAgentsCount,
    }
  }, [agents, logs, confirmedPeers])

  const value: AgentHubContextValue = {
    agents,
    logs,
    llmSettings,
    byokReady,
    runtimeConfig,
    runtimeService: officialRuntimeService,
    runtimeCompileState,
    runtimeCompileError,
    setRuntimeCompileStatus,
    confirmedPeers,
    stats,
    registerAgent,
    removeAgent,
    applyValidationToAgent,
    recordConfirmedPeer,
    requestPeerConsent,
    requestActionConfirmation,
    addLog,
    clearLogs,
    updateLlmSettings,
    forgetLlmKey,
    updateRuntimeConfig,
    clearAllData,
  }

  return (
    <AgentHubContext.Provider value={value}>
      {children}
      <ConsentModal
        info={pendingConsent?.info ?? null}
        onDecision={(decision) => {
          if (pendingConsent) {
            if (decision === 'decline') {
              addLog({
                agentName: 'Peer Consent Gate',
                action: `Declined contact with ${pendingConsent.info.peerOrigin}`,
                category: 'collaboration',
                status: 'warning',
                durationMs: null,
                details: 'Zero network requests were sent to the declined origin.',
                isDemoData: false,
              })
            }
            pendingConsent.resolve(decision)
            setPendingConsent(null)
          }
        }}
      />
      <ActionConfirmModal
        items={pendingAction?.items ?? null}
        onDecision={(confirmed) => {
          if (pendingAction) {
            if (!confirmed) {
              addLog({
                agentName: 'Action Authorization',
                action: `Declined action "${pendingAction.items[0]?.action ?? 'unknown'}"`,
                category: 'runtime',
                status: 'warning',
                durationMs: null,
                details: 'Action aborted before execution.',
                isDemoData: false,
              })
            }
            pendingAction.resolve(confirmed)
            setPendingAction(null)
          }
        }}
      />
    </AgentHubContext.Provider>
  )
}

export function useAgentHub(): AgentHubContextValue {
  const ctx = useContext(AgentHubContext)
  if (!ctx) throw new Error('useAgentHub must be used within AgentHubProvider.')
  return ctx
}
