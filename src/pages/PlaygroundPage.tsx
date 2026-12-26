import {
  AlertCircle,
  Bot,
  Box,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Cpu,
  GitCommitHorizontal,
  KeyRound,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCcw,
  Send,
  Settings2,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  User,
  X,
} from 'lucide-react'
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { StatusBadge } from '../components/StatusBadge'
import { AgentNetwork2D } from '../components/playground/AgentNetwork2D'
import { AiProcessingOrb } from '../components/playground/AiProcessingOrb'
import { ExecutionTimeline } from '../components/playground/ExecutionTimeline'
import { InteractiveJsonViewer } from '../components/playground/InteractiveJsonViewer'
import { SafeMarkdown } from '../components/playground/SafeMarkdown'
import { ZeroKeyToolsPanel } from '../components/playground/ZeroKeyToolsPanel'
import { useAgentHub } from '../context/AgentHubContext'
import { LLM_PROVIDER_PRESETS } from '../data/seedData'
import {
  detectOtariRegionMismatch,
  detectProviderPresetForKey,
  getLlmConfigSignature,
  isByokReady,
  llmConfigStore,
} from '../services/llmConfigStore'
import {
  applyTraceToGraph,
  buildNetworkGraph,
  deriveOrbState,
} from '../services/playgroundGraph'
import type { GraphNode, TimelineEvent } from '../services/playgroundGraph'
import {
  deriveOriginBase,
  redactPotentialSecrets,
} from '../services/runtimeService'
import type { AgentRuntimeSession } from '../services/runtimeService'
import { isSessionMatching, RuntimeSessionManager } from '../services/sessionController'
import type { LlmProviderPreset, LlmSettings, PlaygroundMessage } from '../types/agentic'
import type {
  RuntimeActionConfirmItem,
  RuntimeConsentInfo,
  RuntimeEngine,
  RuntimeTraceEvent,
} from '../types/runtime'

const AgentNetwork3D = lazy(() => import('../components/playground/AgentNetwork3D'))

const HUB_TARGET_ID = '__agenthub_local__'

const SUGGESTED_PROMPTS = [
  'Give me a summary of AgentHub AI’s catalog and execution stats.',
  'Search the registry for agents that support MCP or spec auditing.',
  'Validate https://agenthub-ai.example/agent-manifest.json and explain CLI-only checks.',
  'Compare our 3 local agents and list the 7 website tools.',
]

export function PlaygroundPage() {
  const {
    agents,
    llmSettings,
    byokReady,
    runtimeConfig,
    runtimeService,
    setRuntimeCompileStatus,
    requestPeerConsent,
    requestActionConfirmation,
    recordConfirmedPeer,
    updateLlmSettings,
    forgetLlmKey,
    addLog,
  } = useAgentHub()

  const [searchParams] = useSearchParams()
  const requestedAgentId = searchParams.get('agent')

  const initialTarget = useMemo(() => {
    if (requestedAgentId && agents.some((a) => a.id === requestedAgentId)) {
      return requestedAgentId
    }
    return HUB_TARGET_ID
  }, [agents, requestedAgentId])

  const [targetId, setTargetId] = useState<string>(initialTarget)
  const [sessionState, setSessionState] = useState<'idle' | 'booting' | 'ready' | 'error'>('idle')
  const [sessionError, setSessionError] = useState<string | null>(null)
  const [activeEngine, setActiveEngine] = useState<RuntimeEngine | null>(null)
  const [activeMeta, setActiveMeta] = useState<{
    targetId: string
    networkName: string
    frontMan: string
    originBase: string
    isExternalPeer: boolean
    actionNames: Array<{ name: string; effect: string }>
    configSignature: string
    hasByokKey: boolean
  } | null>(null)

  // Owns the single active runtime lifecycle & prevents stale async compilations
  // from overwriting a newer selected network.
  const managerRef = useRef<RuntimeSessionManager<AgentRuntimeSession>>(new RuntimeSessionManager())

  const [taskInput, setTaskInput] = useState('')
  // Separate conversation & trace state per network target so switching never mixes histories.
  const [conversationsByTarget, setConversationsByTarget] = useState<Record<string, PlaygroundMessage[]>>({})
  const [timelinesByTarget, setTimelinesByTarget] = useState<Record<string, TimelineEvent[]>>({})
  const [execState, setExecState] = useState<'idle' | 'running' | 'error' | 'done'>('idle')
  const [streamingText, setStreamingText] = useState('')
  const [pendingConsentCount, setPendingConsentCount] = useState(0)
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null)

  // Interactive 3D / 2D visualization controls
  const [vizMode, setVizMode] = useState<'3d' | '2d'>('3d')
  const [webglError, setWebglError] = useState<string | null>(null)
  const [resetSignal, setResetSignal] = useState(0)
  const [vizFullscreen, setVizFullscreen] = useState(false)
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null)
  const vizContainerRef = useRef<HTMLDivElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Zero-key tool execution + expandable JSON Output Inspector
  const [detBusy, setDetBusy] = useState(false)
  const [jsonInspectorOpen, setJsonInspectorOpen] = useState(false)
  const [lastToolResult, setLastToolResult] = useState<{
    tool: string
    ok: boolean
    data: unknown
    durationMs?: number
  } | null>(null)

  const messages = conversationsByTarget[targetId] ?? []
  const timeline = useMemo(
    () => timelinesByTarget[targetId] ?? [],
    [timelinesByTarget, targetId],
  )

  const appendMessage = useCallback((forTargetId: string, msg: PlaygroundMessage) => {
    setConversationsByTarget((prev) => ({
      ...prev,
      [forTargetId]: [...(prev[forTargetId] ?? []), msg],
    }))
  }, [])

  // Auto-scroll conversation smoothly when messages or streaming text arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length, streamingText])

  // Auto-resize composer textarea
  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(160, Math.max(76, el.scrollHeight))}px`
  }, [taskInput])

  // Inline BYOK settings bar synced with shared llmConfigStore.
  // Keep AI model settings open by default when no key is configured so visitors
  // (and automated conformance checks) can immediately locate key/key-save controls.
  const [settingsOpen, setSettingsOpen] = useState(!byokReady)
  const lastDetectedProviderRef = useRef<LlmProviderPreset['id'] | null>(
    detectProviderPresetForKey(llmSettings.apiKey),
  )
  const [keyDraft, setKeyDraft] = useState(llmSettings.apiKey)
  const [providerDraft, setProviderDraft] = useState<LlmProviderPreset['id']>(llmSettings.providerId)
  const [modelDraft, setModelDraft] = useState(llmSettings.model)
  const [baseUrlDraft, setBaseUrlDraft] = useState(llmSettings.baseUrl)
  const [saveLocallyDraft, setSaveLocallyDraft] = useState(llmSettings.saveKeyLocally)
  const [settingsSavedMsg, setSettingsSavedMsg] = useState<string | null>(null)

  useEffect(() => {
    setKeyDraft(llmSettings.apiKey)
    setProviderDraft(llmSettings.providerId)
    setModelDraft(llmSettings.model)
    setBaseUrlDraft(llmSettings.baseUrl)
    setSaveLocallyDraft(llmSettings.saveKeyLocally)
  }, [llmSettings])

  // Allow Escape key to exit topology fullscreen
  useEffect(() => {
    if (!vizFullscreen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setVizFullscreen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [vizFullscreen])

  // Record real consent & deterministic tool events into the target's timeline
  const appendTimelineEvent = useCallback((forTargetId: string, item: TimelineEvent) => {
    setTimelinesByTarget((prev) => ({
      ...prev,
      [forTargetId]: [...(prev[forTargetId] ?? []).slice(-59), item],
    }))
  }, [])

  // Track real waiting-for-consent state to drive the AI orb + timeline
  const wrappedPeerConsent = useCallback(
    async (info: RuntimeConsentInfo) => {
      setPendingConsentCount((c) => c + 1)
      const consentId = `consent-peer-${Date.now()}`
      appendTimelineEvent(targetId, {
        id: consentId,
        phase: 'start',
        kind: 'consent',
        label: `Consent: ${info.peerLabel || info.peerOrigin}`,
        detail: `Requested access to ${info.peerOrigin} (${info.kind || 'network'})`,
        status: 'running',
        timestamp: new Date().toISOString(),
      })
      try {
        const decision = await requestPeerConsent(info)
        appendTimelineEvent(targetId, {
          id: `${consentId}-done`,
          phase: 'end',
          kind: 'consent',
          label: `Consent ${decision === 'decline' ? 'Declined' : 'Approved'}: ${info.peerLabel || info.peerOrigin}`,
          detail: `User selected "${decision}" for ${info.peerOrigin}`,
          status: decision === 'decline' ? 'error' : 'ok',
          timestamp: new Date().toISOString(),
        })
        return decision
      } finally {
        setPendingConsentCount((c) => Math.max(0, c - 1))
      }
    },
    [appendTimelineEvent, requestPeerConsent, targetId],
  )

  const wrappedActionConfirm = useCallback(
    async (items: RuntimeActionConfirmItem[]) => {
      setPendingConsentCount((c) => c + 1)
      const names = items.map((i) => i.action).join(', ')
      const consentId = `consent-act-${Date.now()}`
      appendTimelineEvent(targetId, {
        id: consentId,
        phase: 'start',
        kind: 'consent',
        label: `Confirm Action: ${names}`,
        detail: `Irreversible action confirmation requested`,
        status: 'running',
        timestamp: new Date().toISOString(),
      })
      try {
        const ok = await requestActionConfirmation(items)
        appendTimelineEvent(targetId, {
          id: `${consentId}-done`,
          phase: 'end',
          kind: 'consent',
          label: `Action ${ok ? 'Confirmed' : 'Declined'}: ${names}`,
          detail: ok ? 'Authorized by user.' : 'Cancelled by user — nothing changed.',
          status: ok ? 'ok' : 'error',
          timestamp: new Date().toISOString(),
        })
        return ok
      } finally {
        setPendingConsentCount((c) => Math.max(0, c - 1))
      }
    },
    [appendTimelineEvent, requestActionConfirmation, targetId],
  )

  const selectedPeer = useMemo(
    () => (targetId === HUB_TARGET_ID ? null : agents.find((a) => a.id === targetId) ?? null),
    [agents, targetId],
  )

  const expectedOriginBase = useMemo(() => {
    if (targetId === HUB_TARGET_ID) {
      return typeof window !== 'undefined' ? window.location.origin : ''
    }
    if (!selectedPeer) return ''
    try {
      return deriveOriginBase(selectedPeer.manifestUrl || selectedPeer.networkUrl)
    } catch {
      return ''
    }
  }, [targetId, selectedPeer])

  const inlineRegionWarning = detectOtariRegionMismatch(keyDraft, baseUrlDraft)

  const recordTraceForTarget = useCallback(
    (forTargetId: string, mySeq: number, ev: RuntimeTraceEvent) => {
      // Discard trace events from disposed or superseded network sessions.
      if (!managerRef.current.isCurrent(mySeq)) return

      const interesting = new Set([
        'compile',
        'run',
        'agent',
        'model_call',
        'tool',
        'remote_fetch',
        'remote_call',
        'action_catalog',
      ])
      if (!interesting.has(ev.kind)) return

      const id = ev.id || `${ev.kind}-${ev.seq}`
      const rawLabel =
        ev.kind === 'agent'
          ? `Agent: ${ev.agent || 'unknown'}`
          : ev.kind === 'tool'
            ? `Tool: ${ev.tool || ev.name || 'call'}`
            : ev.kind === 'model_call'
              ? `LLM Request${ev.model ? ` (${String(ev.model)})` : ''}`
              : ev.kind === 'remote_fetch'
                ? `Peer Fetch: ${ev.peerOrigin || ''}`
                : ev.kind === 'remote_call'
                  ? `Peer Call: ${ev.network || ev.peerOrigin || ''}`
                  : ev.kind === 'compile'
                    ? 'Compile Network'
                    : ev.kind === 'action_catalog'
                      ? 'Website Actions Connected'
                      : 'Execution Turn'

      const rawDetail = ev.error
        ? String(ev.error)
        : ev.answerPreview
          ? String(ev.answerPreview)
          : ev.responsePreview
            ? String(ev.responsePreview)
            : ev.kind === 'action_catalog'
              ? `Registered ${String((ev as { count?: number }).count ?? 0)} local website_* tools`
              : ev.origin
                ? `Origin: ${ev.origin}`
                : ''

      const latestKey = llmConfigStore.getSnapshot().apiKey
      const detail = redactPotentialSecrets(rawDetail, latestKey).slice(0, 260)
      const status: TimelineEvent['status'] =
        ev.status === 'error' || ev.error
          ? 'error'
          : ev.phase === 'end' || ev.phase === 'note'
            ? 'ok'
            : 'running'

      setTimelinesByTarget((prev) => {
        const currentList = prev[forTargetId] ?? []
        const idx = currentList.findIndex((item) => item.id === id)
        const nextItem: TimelineEvent = {
          id,
          phase: ev.phase,
          kind: ev.kind,
          label: rawLabel,
          detail,
          status,
          durationMs: typeof ev.durationMs === 'number' ? Math.round(ev.durationMs) : undefined,
          timestamp: new Date(ev.wall || Date.now()).toISOString(),
          agent: ev.agent ? String(ev.agent) : undefined,
          tool: ev.tool ? String(ev.tool) : ev.name ? String(ev.name) : undefined,
          model: ev.model ? String(ev.model) : undefined,
        }
        const nextList =
          idx >= 0
            ? currentList.map((item, i) => (i === idx ? nextItem : item))
            : [...currentList.slice(-59), nextItem]
        return {
          ...prev,
          [forTargetId]: nextList,
        }
      })
    },
    [],
  )

  const disposeCurrentSession = useCallback(() => {
    managerRef.current.disposeAll()
    setActiveMeta(null)
    setActiveEngine(null)
    setStreamingText('')
    setSelectedNode(null)
  }, [])

  const bootSession = useCallback(
    async (nextTargetId: string, overrideSettings?: LlmSettings) => {
      const effectiveSettings = overrideSettings ?? llmConfigStore.getSnapshot()
      // Immediately dispose and invalidate previous network BEFORE starting the new compile.
      const mySeq = managerRef.current.beginSwitch(nextTargetId)

      setActiveMeta(null)
      setActiveEngine(null)
      setSelectedNode(null)
      setStreamingText('')
      setSessionError(null)
      setSessionState('booting')
      setRuntimeCompileStatus('booting', null)
      setExecState('idle')

      const isExternal = nextTargetId !== HUB_TARGET_ID
      let originBase: string
      let peerLabel = 'AgentHub AI'

      if (isExternal) {
        const peer = agents.find((a) => a.id === nextTargetId)
        if (!peer) {
          if (managerRef.current.isCurrent(mySeq)) {
            const msg = 'Selected peer was not found in the registry.'
            setSessionState('error')
            setRuntimeCompileStatus('error', msg)
            setSessionError(msg)
          }
          return null
        }
        peerLabel = peer.name
        try {
          originBase = deriveOriginBase(peer.manifestUrl || peer.networkUrl)
        } catch (err) {
          if (managerRef.current.isCurrent(mySeq)) {
            const msg = err instanceof Error ? err.message : 'Invalid peer URL.'
            setSessionState('error')
            setRuntimeCompileStatus('error', msg)
            setSessionError(msg)
          }
          return null
        }

        // Spec §3.2: Ask explicit consent BEFORE fetching any external peer manifest.
        const decision = await wrappedPeerConsent({
          kind: 'network',
          peerLabel: peer.name,
          peerOrigin: originBase,
          requestText: `Load published agent-manifest.json and network definition for "${peer.networkName}" (fetch-and-run-locally in your browser). Your API key will NOT be sent to this peer.`,
        })
        if (!managerRef.current.isCurrent(mySeq)) return null
        if (decision === 'decline') {
          setSessionState('idle')
          setRuntimeCompileStatus('idle', null)
          setSessionError(`Consent declined. No request was sent to ${originBase}.`)
          return null
        }
      } else {
        originBase = window.location.origin
      }

      try {
        const session = await runtimeService.createSession({
          targetId: nextTargetId,
          originBase,
          isExternalPeer: isExternal,
          llmSettings: effectiveSettings,
          runtimeConfig,
          hooks: {
            onConsent: wrappedPeerConsent,
            onActionConfirm: wrappedActionConfirm,
            onTraceEvent: (ev) => recordTraceForTarget(nextTargetId, mySeq, ev),
            onAnswerDelta: (chunk) => {
              if (!managerRef.current.isCurrent(mySeq)) return
              setStreamingText((prev) => prev + chunk)
            },
          },
        })

        // Commit ONLY if this compile still matches the latest selected network.
        if (!managerRef.current.commitIfCurrent(mySeq, session)) {
          return null
        }

        setActiveEngine(session.engine)
        setActiveMeta({
          targetId: session.targetId,
          networkName: session.networkName,
          frontMan: session.frontMan,
          originBase: session.originBase,
          isExternalPeer: session.isExternalPeer,
          actionNames: session.actionsCatalog.map((a) => ({ name: a.name, effect: a.effect })),
          configSignature: session.configSignature,
          hasByokKey: session.hasByokKey,
        })
        setSessionState('ready')
        setRuntimeCompileStatus('ready', null)

        if (isExternal) {
          recordConfirmedPeer(new URL(originBase).origin)
        }
        addLog({
          agentName: peerLabel,
          action: `Compiled network "${session.networkName}" (front_man: ${session.frontMan})`,
          category: 'runtime',
          status: 'success',
          durationMs: null,
          details: `${session.actionsCatalog.length} website action(s) registered via official runtime (${session.hasByokKey ? 'BYOK active' : 'zero-key'}).`,
          isDemoData: false,
        })
        return session
      } catch (err) {
        if (!managerRef.current.isCurrent(mySeq)) return null
        const msg = redactPotentialSecrets(
          err instanceof Error ? err.message : String(err),
          effectiveSettings.apiKey,
        )
        setSessionState('error')
        setRuntimeCompileStatus('error', msg)
        setSessionError(msg)
        addLog({
          agentName: peerLabel,
          action: 'Runtime compile failed',
          category: 'runtime',
          status: 'error',
          durationMs: null,
          details: msg,
          isDemoData: false,
        })
        return null
      }
    },
    [
      agents,
      addLog,
      recordConfirmedPeer,
      recordTraceForTarget,
      runtimeConfig,
      runtimeService,
      setRuntimeCompileStatus,
      wrappedActionConfirm,
      wrappedPeerConsent,
    ],
  )

  // Always match BOTH target network (targetId + originBase) AND LLM config signature!
  const currentConfigSig = getLlmConfigSignature(llmSettings)
  useEffect(() => {
    if (targetId === HUB_TARGET_ID) {
      if (isSessionMatching(managerRef.current.activeSession, HUB_TARGET_ID, expectedOriginBase, currentConfigSig)) {
        return
      }
      void bootSession(HUB_TARGET_ID, llmSettings)
    } else if (
      managerRef.current.activeSession &&
      !isSessionMatching(managerRef.current.activeSession, targetId, expectedOriginBase, currentConfigSig)
    ) {
      // Never retain a previous network's session when target or config diverges.
      disposeCurrentSession()
      setSessionState('idle')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetId, expectedOriginBase, currentConfigSig])

  useEffect(() => {
    return () => {
      disposeCurrentSession()
    }
  }, [disposeCurrentSession])

  const handleSelectTarget = (nextId: string) => {
    if (nextId === targetId) return
    // ALWAYS dispose the previous network immediately — for local AND external switches!
    disposeCurrentSession()
    setSessionError(null)
    setExecState('idle')
    setLastToolResult(null)
    setSessionState(nextId === HUB_TARGET_ID ? 'booting' : 'idle')
    setRuntimeCompileStatus(nextId === HUB_TARGET_ID ? 'booting' : 'idle', null)
    setTargetId(nextId)
  }

  const handleSaveInlineKey = async (event: FormEvent) => {
    event.preventDefault()
    const prevSig = getLlmConfigSignature(llmConfigStore.getSnapshot())
    const nextSettings: LlmSettings = {
      ...llmConfigStore.getSnapshot(),
      enabled: Boolean(keyDraft.trim()),
      providerId: providerDraft,
      baseUrl: baseUrlDraft.trim(),
      model: modelDraft.trim(),
      apiKey: keyDraft.trim(),
      saveKeyLocally: saveLocallyDraft,
    }
    const nextSig = getLlmConfigSignature(nextSettings)
    updateLlmSettings(nextSettings)
    setSettingsSavedMsg(
      isByokReady(nextSettings)
        ? `BYOK ready (${nextSettings.providerId}) — applied to runtime.`
        : 'Saved without API key (zero-key mode).',
    )
    window.setTimeout(() => setSettingsSavedMsg(null), 3000)
    // On the local hub, a changed configSignature triggers the single useEffect
    // recompile automatically — avoid starting a duplicate parallel bootSession().
    if (targetId === HUB_TARGET_ID) {
      if (prevSig === nextSig && !isSessionMatching(managerRef.current.activeSession, HUB_TARGET_ID, expectedOriginBase, nextSig)) {
        await bootSession(HUB_TARGET_ID, nextSettings)
      }
      return
    }
    if (managerRef.current.activeSession?.targetId === targetId) {
      await bootSession(targetId, nextSettings)
    }
  }

  const isActiveSessionReady = Boolean(
    sessionState === 'ready' &&
      activeMeta &&
      activeMeta.targetId === targetId &&
      activeMeta.originBase.replace(/\/$/, '').toLowerCase() === expectedOriginBase.replace(/\/$/, '').toLowerCase() &&
      activeMeta.configSignature === currentConfigSig,
  )

  const handleExecute = async (event?: FormEvent, overridePrompt?: string) => {
    event?.preventDefault()
    const prompt = (overridePrompt ?? taskInput).trim()
    if (!prompt) return

    const latestSettings = llmConfigStore.getSnapshot()
    const latestSig = getLlmConfigSignature(latestSettings)
    const runTargetId = targetId

    let activeSession = managerRef.current.activeSession
    if (!activeSession || !isSessionMatching(activeSession, runTargetId, expectedOriginBase, latestSig)) {
      const booted = await bootSession(runTargetId, latestSettings)
      if (!booted) return
      activeSession = booted
    }

    if (managerRef.current.activeSession !== activeSession || activeSession.targetId !== runTargetId) return

    const now = new Date().toISOString()
    setExecState('running')
    setStreamingText('')
    appendMessage(runTargetId, {
      id: `u-${Date.now()}`,
      role: 'user',
      content: prompt,
      timestamp: now,
      status: 'sent',
    })
    if (!overridePrompt) setTaskInput('')

    const result = await activeSession.runTurn(prompt)

    // Ignore late turn completion if the user switched networks or cancelled mid-flight.
    if (managerRef.current.activeSession !== activeSession || activeSession.isDisposed()) {
      return
    }
    setStreamingText('')

    if (result.status === 'completed') {
      setExecState('done')
      appendMessage(runTargetId, {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: result.text,
        timestamp: new Date().toISOString(),
        status: 'sent',
        agentName: activeSession.frontMan,
      })
      addLog({
        agentName: activeSession.networkName,
        action: `Executed task via ${activeSession.frontMan}`,
        category: 'runtime',
        status: 'success',
        durationMs: result.durationMs,
        details: redactPotentialSecrets(result.text, latestSettings.apiKey).slice(0, 140),
        isDemoData: false,
      })
    } else if (result.status === 'no-key' || result.status === 'cancelled') {
      setExecState('idle')
      appendMessage(runTargetId, {
        id: `s-${Date.now()}`,
        role: 'system',
        content: result.text,
        timestamp: new Date().toISOString(),
        status: 'preview',
      })
    } else {
      setExecState('error')
      appendMessage(runTargetId, {
        id: `e-${Date.now()}`,
        role: 'system',
        content: result.text,
        timestamp: new Date().toISOString(),
        status: 'error',
      })
      addLog({
        agentName: activeSession.networkName,
        action: 'Runtime task execution failed',
        category: 'runtime',
        status: 'error',
        durationMs: result.durationMs,
        details: result.error,
        isDemoData: false,
      })
    }
  }

  const handleCancel = () => {
    disposeCurrentSession()
    setExecState('idle')
    setSessionState('idle')
    appendMessage(targetId, {
      id: `c-${Date.now()}`,
      role: 'system',
      content: 'Active runtime session cancelled and disposed.',
      timestamp: new Date().toISOString(),
      status: 'preview',
    })
  }

  const handleRunDeterministic = async (
    actionName: string,
    args: Record<string, unknown>,
    label: string,
  ) => {
    const latestSettings = llmConfigStore.getSnapshot()
    const latestSig = getLlmConfigSignature(latestSettings)
    const hubOrigin = window.location.origin

    // Always switch cleanly to HUB_TARGET_ID before executing AgentHub local website_* actions.
    if (targetId !== HUB_TARGET_ID) {
      setTargetId(HUB_TARGET_ID)
    }

    let activeSession = managerRef.current.activeSession
    if (!activeSession || !isSessionMatching(activeSession, HUB_TARGET_ID, hubOrigin, latestSig)) {
      const booted = await bootSession(HUB_TARGET_ID, latestSettings)
      if (!booted) return
      activeSession = booted
    }

    setDetBusy(true)
    setExecState('running')
    appendMessage(HUB_TARGET_ID, {
      id: `du-${Date.now()}`,
      role: 'user',
      content: `[Zero-Key Action] ${label}`,
      timestamp: new Date().toISOString(),
      status: 'sent',
    })

    const res = await activeSession.runDeterministicAction(actionName, args)
    setDetBusy(false)

    // Record real zero-key tool execution in the live timeline (and light up the 3D/2D node!)
    appendTimelineEvent(HUB_TARGET_ID, {
      id: `det-${actionName}-${Date.now()}`,
      phase: 'end',
      kind: 'tool',
      label: `Tool: website_${actionName}`,
      detail: res.ok ? `Zero-key ActionRegistry execution succeeded` : String(res.error || res.status),
      status: res.ok ? 'ok' : 'error',
      durationMs: res.durationMs,
      timestamp: new Date().toISOString(),
      tool: `website_${actionName}`,
    })

    if (res.ok) {
      setExecState('done')
      setLastToolResult({ tool: actionName, ok: true, data: res.result, durationMs: res.durationMs })
      setJsonInspectorOpen(true)
      appendMessage(HUB_TARGET_ID, {
        id: `da-${Date.now()}`,
        role: 'assistant',
        content: JSON.stringify(res.result, null, 2),
        timestamp: new Date().toISOString(),
        status: 'sent',
        agentName: `website_${actionName}`,
      })
      addLog({
        agentName: `website_${actionName}`,
        action: `Executed deterministic action (${label})`,
        category: 'runtime',
        status: 'success',
        durationMs: res.durationMs,
        details: 'Zero-key local execution via official ActionRegistry.',
        isDemoData: false,
      })
    } else {
      setExecState(res.status === 'cancelled' ? 'idle' : 'error')
      setLastToolResult({
        tool: actionName,
        ok: false,
        data: { status: res.status, error: res.error || 'Refused' },
        durationMs: res.durationMs,
      })
      appendMessage(HUB_TARGET_ID, {
        id: `de-${Date.now()}`,
        role: 'system',
        content: `Action "${actionName}" (${res.status}): ${res.error || 'Refused'}`,
        timestamp: new Date().toISOString(),
        status: res.status === 'cancelled' ? 'preview' : 'error',
      })
      addLog({
        agentName: `website_${actionName}`,
        action: `Deterministic action ${res.status}`,
        category: 'runtime',
        status: res.status === 'cancelled' ? 'warning' : 'error',
        durationMs: res.durationMs,
        details: res.error,
        isDemoData: false,
      })
    }
  }

  const handleClear = () => {
    setConversationsByTarget((prev) => ({ ...prev, [targetId]: [] }))
    setTimelinesByTarget((prev) => ({ ...prev, [targetId]: [] }))
    setExecState('idle')
    setStreamingText('')
    setLastToolResult(null)
    if (managerRef.current.activeSession?.targetId === targetId) {
      managerRef.current.activeSession.reset()
    }
  }

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedMsgId(id)
      window.setTimeout(() => setCopiedMsgId(null), 1600)
    } catch {
      // Clipboard unavailable
    }
  }

  const handleToggleFullscreen = () => {
    setVizFullscreen((prev) => !prev)
  }

  // Build real graph from compiled official engine + apply live TraceBus states
  const baseGraph = useMemo(
    () => buildNetworkGraph(activeEngine, activeMeta),
    [activeEngine, activeMeta],
  )
  const liveGraph = useMemo(
    () => applyTraceToGraph(baseGraph, timeline, execState),
    [baseGraph, timeline, execState],
  )

  const orbState = useMemo(
    () => deriveOrbState(execState, sessionState, timeline, pendingConsentCount > 0),
    [execState, sessionState, timeline, pendingConsentCount],
  )

  const show3D = vizMode === '3d' && !webglError
  const activeNodeInfo = useMemo(
    () => (selectedNode ? liveGraph.nodes.find((n) => n.id === selectedNode.id) ?? selectedNode : null),
    [liveGraph.nodes, selectedNode],
  )

  return (
    <div className="space-y-4">
      {/* Orchestration Header + Official Runtime Status + Inline AI Model Settings */}
      <div className="playground-grid-bg rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <AiProcessingOrb state={orbState} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Agent Orchestration Playground
                </h1>
                <StatusBadge
                  status={
                    isActiveSessionReady
                      ? 'validated'
                      : sessionState === 'booting'
                        ? 'pending'
                        : sessionState === 'error'
                          ? 'error'
                          : 'unverified'
                  }
                  label={
                    isActiveSessionReady
                      ? `Loaded: ${activeMeta?.networkName}`
                      : sessionState === 'booting'
                        ? 'Switching / Compiling…'
                        : sessionState === 'error'
                          ? 'Load Failed'
                          : 'Not Connected'
                  }
                />
                <StatusBadge
                  status={byokReady ? 'success' : 'unverified'}
                  label={byokReady ? `BYOK ready (${llmSettings.providerId})` : 'Zero-key mode'}
                />
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                Running verbatim <code className="font-mono">/runtime/index.js</code> (Apache 2.0) ·{' '}
                {byokReady
                  ? `Model: ${llmSettings.model || 'network default'} · ${llmSettings.saveKeyLocally ? 'Persisted locally' : 'In-memory only'}`
                  : 'Add an optional provider key for natural-language multi-agent turns'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSettingsOpen((prev) => !prev)}
            aria-expanded={settingsOpen}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Settings2 className="h-3.5 w-3.5" />
            AI model settings
            {settingsOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>
        </div>

        <details open={settingsOpen} className={settingsOpen ? 'mt-3' : 'hidden'}>
          <summary className="sr-only">AI model settings</summary>
          <form
            onSubmit={handleSaveInlineKey}
            className="grid gap-2.5 rounded-xl border border-slate-200 bg-slate-50/95 p-3 shadow-xs backdrop-blur sm:grid-cols-2 lg:grid-cols-12 dark:border-slate-700 dark:bg-slate-900/90"
          >
            <div className="lg:col-span-3">
              <label htmlFor="pg-provider" className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                Provider
              </label>
              <select
                id="pg-provider"
                value={providerDraft}
                onChange={(e) => {
                  const nextId = e.target.value as LlmProviderPreset['id']
                  setProviderDraft(nextId)
                  const preset = LLM_PROVIDER_PRESETS.find((p) => p.id === nextId)
                  if (preset && nextId !== 'custom') {
                    setBaseUrlDraft(preset.baseUrl)
                    setModelDraft(preset.defaultModel)
                  }
                }}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {LLM_PROVIDER_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="lg:col-span-3">
              <label htmlFor="pg-model" className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                Model
              </label>
              <input
                id="pg-model"
                type="text"
                value={modelDraft}
                onChange={(e) => setModelDraft(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-6">
              <label htmlFor="pg-router-url" className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                Router URL
              </label>
              <input
                id="pg-router-url"
                type="url"
                value={baseUrlDraft}
                onChange={(e) => setBaseUrlDraft(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-12">
              <label htmlFor="pg-api-key" className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                API Key (in-memory by default)
              </label>
              <div className="mt-1 flex flex-wrap gap-2 sm:flex-nowrap">
                <input
                  id="pg-api-key"
                  type="password"
                  data-agent-check="key"
                  autoComplete="off"
                  value={keyDraft}
                  onChange={(e) => {
                    const nextKey = e.target.value
                    setKeyDraft(nextKey)
                    const detected = detectProviderPresetForKey(nextKey)
                    if (detected && detected !== lastDetectedProviderRef.current) {
                      lastDetectedProviderRef.current = detected
                      const preset = LLM_PROVIDER_PRESETS.find((p) => p.id === detected)
                      if (preset) {
                        setProviderDraft(detected)
                        setBaseUrlDraft(preset.baseUrl)
                        if (preset.defaultModel) {
                          setModelDraft(preset.defaultModel)
                        }
                      }
                    } else if (!detected) {
                      lastDetectedProviderRef.current = null
                    }
                  }}
                  placeholder="otk_... / sk-or-... / AIza... / sk-..."
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                <button
                  type="submit"
                  data-agent-check="key-save"
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-blue-700"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Save and start
                </button>
              </div>
              {inlineRegionWarning && (
                <p className="mt-1.5 rounded-lg bg-rose-50 px-2 py-1 text-[11px] text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                  {inlineRegionWarning}
                </p>
              )}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={saveLocallyDraft}
                    onChange={(e) => setSaveLocallyDraft(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  Remember key in localStorage
                </label>
                {byokReady && (
                  <button
                    type="button"
                    onClick={() => {
                      forgetLlmKey()
                      setSettingsSavedMsg('Key cleared (zero-key mode).')
                    }}
                    className="text-[11px] font-medium text-rose-600 hover:underline dark:text-rose-400"
                  >
                    Forget Key
                  </button>
                )}
                {settingsSavedMsg && (
                  <p className="inline-flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-3 w-3" /> {settingsSavedMsg}
                  </p>
                )}
              </div>
            </div>
          </form>
        </details>

        {sessionError && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{sessionError}</span>
          </div>
        )}
      </div>

      {/* Main 3-Column Interactive Workspace */}
      <div className="grid gap-4 xl:grid-cols-12">
        {/* Left: Target Network Selector */}
        <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs xl:col-span-3 dark:border-slate-700/80 dark:bg-[#1e293b]">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Target Network
            </h2>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {agents.length + 1}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            External peers require explicit consent before loading.
          </p>

          <div className="mt-3 space-y-2">
            <button
              type="button"
              onClick={() => handleSelectTarget(HUB_TARGET_ID)}
              className={`w-full rounded-xl border p-3 text-left transition ${
                targetId === HUB_TARGET_ID
                  ? 'border-blue-300 bg-blue-50/80 ring-1 ring-blue-100 dark:border-blue-500/60 dark:bg-blue-500/15 dark:ring-blue-500/20'
                  : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50 dark:hover:bg-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  AgentHub AI (Local)
                </span>
                <ShieldCheck className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              </div>
              <p className="mt-0.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                task_coordinator · 3 agents · 7 tools
              </p>
            </button>

            <div className="pt-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              External Peers (Consent Required)
            </div>
            <div className="custom-scrollbar max-h-64 space-y-2 overflow-y-auto pr-1 xl:max-h-[420px]">
              {agents.map((agent) => (
                <button
                  key={agent.id}
                  type="button"
                  onClick={() => handleSelectTarget(agent.id)}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    targetId === agent.id
                      ? 'border-violet-300 bg-violet-50/80 ring-1 ring-violet-100 dark:border-violet-500/60 dark:bg-violet-500/15 dark:ring-violet-500/20'
                      : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="block truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {agent.name}
                  </span>
                  <span className="mt-0.5 block truncate font-mono text-[10px] text-slate-500 dark:text-slate-400">
                    {agent.networkName}
                    {agent.isLocalOnly ? ' (local only)' : ''}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Center: Interactive 3D/2D Topology + Conversation Panel */}
        <div className="flex flex-col gap-4 xl:col-span-6">
          {/* Interactive 3D/2D Agent Network Visualization */}
          <div
            ref={vizContainerRef}
            className={`${
              vizFullscreen
                ? 'fixed inset-4 z-40 flex flex-col rounded-2xl border border-slate-200 bg-white/95 shadow-2xl backdrop-blur dark:border-slate-700 dark:bg-[#0f172a]/95'
                : 'relative rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5 dark:border-slate-700/70">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Live Topology · {liveGraph.networkName}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-medium ${
                    execState === 'running'
                      ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-200 dark:bg-blue-500/20 dark:text-blue-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {execState === 'running' ? 'Active trace' : 'Idle'} · {liveGraph.nodes.length} nodes
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setWebglError(null)
                      setVizMode('3d')
                    }}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold transition ${
                      show3D
                        ? 'bg-white text-blue-600 shadow-xs dark:bg-slate-700 dark:text-sky-300'
                        : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                    }`}
                  >
                    <Box className="h-3 w-3" />
                    3D
                  </button>
                  <button
                    type="button"
                    onClick={() => setVizMode('2d')}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold transition ${
                      !show3D
                        ? 'bg-white text-blue-600 shadow-xs dark:bg-slate-700 dark:text-sky-300'
                        : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                    }`}
                  >
                    <Layers className="h-3 w-3" />
                    2D
                  </button>
                </div>

                {show3D && (
                  <button
                    type="button"
                    onClick={() => setResetSignal((s) => s + 1)}
                    title="Reset camera"
                    aria-label="Reset camera"
                    className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  title={vizFullscreen ? 'Exit fullscreen' : 'Fullscreen topology'}
                  aria-label={vizFullscreen ? 'Exit fullscreen' : 'Fullscreen topology'}
                  className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                >
                  {vizFullscreen ? (
                    <Minimize2 className="h-3 w-3" />
                  ) : (
                    <Maximize2 className="h-3 w-3" />
                  )}
                </button>
              </div>
            </div>

            <div
              className={`playground-grid-bg relative ${vizFullscreen ? 'flex-1 min-h-0' : 'h-[270px] sm:h-[300px]'} bg-gradient-to-b from-slate-50/70 via-white to-slate-50/80 dark:from-[#0b1120] dark:via-[#0f172a] dark:to-[#0b1120]`}
            >
              {show3D ? (
                <Suspense
                  fallback={
                    <div className="flex h-full items-center justify-center gap-2 text-xs text-slate-500">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading 3D workspace…
                    </div>
                  }
                >
                  <AgentNetwork3D
                    graph={liveGraph}
                    selectedNodeId={activeNodeInfo?.id ?? null}
                    onSelectNode={setSelectedNode}
                    onWebGLError={(reason) => setWebglError(reason)}
                    resetSignal={resetSignal}
                  />
                </Suspense>
              ) : (
                <AgentNetwork2D
                  graph={liveGraph}
                  selectedNodeId={activeNodeInfo?.id ?? null}
                  onSelectNode={setSelectedNode}
                  fallbackReason={vizMode === '3d' ? webglError : null}
                />
              )}

              {/* Clickable node inspector overlay */}
              {activeNodeInfo && (
                <div className="animate-msg-in absolute right-3 bottom-3 left-3 max-w-sm rounded-xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur sm:left-auto dark:border-slate-700 dark:bg-[#0f172a]/95">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: activeNodeInfo.roleColor }}
                        />
                        <p className="truncate font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {activeNodeInfo.label}
                        </p>
                      </div>
                      <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                        {activeNodeInfo.subtitle}
                        {activeNodeInfo.lastDurationMs !== undefined
                          ? ` · ${activeNodeInfo.lastDurationMs}ms`
                          : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedNode(null)}
                      aria-label="Close node details"
                      className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                    {activeNodeInfo.description}
                  </p>
                </div>
              )}
            </div>

            {/* Semantic color legend */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-100 px-4 py-1.5 text-[10px] text-slate-500 dark:border-slate-700/70 dark:text-slate-400">
              {[
                { color: '#3b82f6', label: 'Coordinator' },
                { color: '#14b8a6', label: 'Discovery' },
                { color: '#8b5cf6', label: 'Validation' },
                { color: '#10b981', label: 'Completed' },
                { color: '#ef4444', label: 'Error' },
              ].map((item) => (
                <span key={item.label} className="inline-flex items-center gap-1">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.label}
                </span>
              ))}
              {show3D && (
                <span className="ml-auto hidden sm:inline">Drag to orbit · Scroll to zoom · Click nodes</span>
              )}
            </div>
          </div>

          {/* Conversation Panel */}
          <section className="flex min-h-[420px] flex-col rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3 dark:border-slate-700/70">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {selectedPeer ? selectedPeer.name : 'AgentHub AI — Task Coordinator'}
                  </h2>
                  <StatusBadge
                    status={
                      sessionState === 'booting'
                        ? 'pending'
                        : execState === 'running'
                          ? 'pending'
                          : execState === 'error'
                            ? 'error'
                            : execState === 'done'
                              ? 'success'
                              : isActiveSessionReady
                                ? 'validated'
                                : 'unverified'
                    }
                    label={
                      sessionState === 'booting'
                        ? 'Loading Network…'
                        : execState === 'running'
                          ? 'Running'
                          : execState === 'error'
                            ? 'Error'
                            : execState === 'done'
                              ? 'Completed'
                              : isActiveSessionReady
                                ? 'Ready'
                                : 'Disconnected'
                    }
                  />
                </div>
                {isActiveSessionReady && activeMeta ? (
                  <p className="mt-0.5 truncate font-mono text-[10px] text-slate-500 dark:text-slate-400">
                    front_man: {activeMeta.frontMan} · {activeMeta.actionNames.length} website tool(s) · {activeMeta.originBase}
                  </p>
                ) : (
                  <p className="mt-0.5 truncate font-mono text-[10px] text-slate-400">
                    {sessionState === 'booting'
                      ? 'Disposing previous runtime and compiling selected network…'
                      : sessionState === 'error'
                        ? 'Compilation failed — see error details below.'
                        : selectedPeer
                          ? 'Click "Connect Peer" to approve loading this external network.'
                          : 'Preparing local AgentHub AI runtime…'}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                {!selectedPeer && sessionState === 'error' && (
                  <button
                    type="button"
                    onClick={() => void bootSession(HUB_TARGET_ID, llmConfigStore.getSnapshot())}
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Retry Compile
                  </button>
                )}
                {selectedPeer && !isActiveSessionReady && sessionState !== 'booting' && (
                  <button
                    type="button"
                    onClick={() => void bootSession(selectedPeer.id, llmConfigStore.getSnapshot())}
                    className="inline-flex items-center gap-1 rounded-xl bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-700"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Connect Peer
                  </button>
                )}
                {execState === 'running' && (
                  <button
                    type="button"
                    onClick={handleCancel}
                    aria-label="Stop running task"
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
                  >
                    <Square className="h-3 w-3" />
                    Stop
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleClear}
                  disabled={messages.length === 0 && timeline.length === 0}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear
                </button>
              </div>
            </div>

            <div className="custom-scrollbar flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
              {messages.length === 0 && !streamingText ? (
                <div className="flex h-full flex-col items-center justify-center py-4 text-center">
                  <Sparkles className="h-6 w-6 text-blue-500/80" />
                  <h3 className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {sessionState === 'booting'
                      ? 'Compiling Selected Network…'
                      : selectedPeer
                        ? isActiveSessionReady
                          ? `Connected: ${activeMeta?.frontMan}`
                          : 'External Peer Selected'
                        : 'Start an Agent Orchestration'}
                  </h3>
                  <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {selectedPeer && !isActiveSessionReady
                      ? 'Click "Connect Peer" to approve loading this peer’s manifest and run it locally in your browser. Your API key is never shared with the peer.'
                      : 'Use the Zero-Key Developer Tools below with no API key, or configure a provider key above for full multi-agent coordination.'}
                  </p>
                  {!selectedPeer && (
                    <div className="mt-4 grid w-full max-w-lg gap-2 sm:grid-cols-2">
                      {SUGGESTED_PROMPTS.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => setTaskInput(prompt)}
                          className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-left text-[11px] leading-snug text-slate-700 transition hover:border-blue-300 hover:bg-blue-50/50 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300 dark:hover:border-blue-500/50 dark:hover:bg-blue-950/30"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {messages.map((msg) => {
                    const isUser = msg.role === 'user'
                    const isError = msg.status === 'error'
                    const isSystem = msg.role === 'system'
                    return (
                      <div
                        key={msg.id}
                        className={`animate-msg-in flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                      >
                        {!isUser && (
                          <div
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                              isError
                                ? 'bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300'
                                : isSystem
                                  ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'
                                  : 'bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-300'
                            }`}
                          >
                            <Bot className="h-3.5 w-3.5" />
                          </div>
                        )}
                        <div
                          className={`group relative max-w-[86%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                            isUser
                              ? 'bg-blue-600 text-white'
                              : isError
                                ? 'border border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-500/35 dark:bg-rose-950/40 dark:text-rose-200'
                                : isSystem
                                  ? 'border border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/35 dark:bg-amber-950/35 dark:text-amber-200'
                                  : 'border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-800/75 dark:text-slate-100'
                          }`}
                        >
                          {msg.role === 'assistant' && (
                            <div className="mb-1.5 flex items-center justify-between gap-3">
                              <span className="font-mono text-[10px] font-semibold text-blue-600 dark:text-sky-400">
                                {msg.agentName || activeMeta?.frontMan || 'assistant'}
                              </span>
                              <button
                                type="button"
                                onClick={() => void handleCopyMessage(msg.id, msg.content)}
                                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-slate-500 opacity-75 transition hover:bg-slate-200/70 hover:opacity-100 dark:text-slate-400 dark:hover:bg-slate-700"
                                title="Copy response"
                              >
                                {copiedMsgId === msg.id ? (
                                  <>
                                    <Check className="h-2.5 w-2.5 text-emerald-500" />
                                    Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-2.5 w-2.5" />
                                    Copy
                                  </>
                                )}
                              </button>
                            </div>
                          )}

                          {isUser || isSystem ? (
                            <pre className="whitespace-pre-wrap break-words font-sans text-xs leading-relaxed">
                              {msg.content}
                            </pre>
                          ) : (
                            <SafeMarkdown content={msg.content} />
                          )}
                        </div>
                        {isUser && (
                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                            <User className="h-3.5 w-3.5" />
                          </div>
                        )}
                      </div>
                    )
                  })}

                  {streamingText && (
                    <div className="animate-msg-in flex gap-2.5 justify-start">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-300">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      </div>
                      <div className="max-w-[86%] rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-3 dark:border-blue-500/35 dark:bg-blue-950/30">
                        <div className="mb-1 font-mono text-[10px] font-semibold text-blue-600 dark:text-sky-400">
                          {activeMeta?.frontMan || 'task_coordinator'} · streaming
                        </div>
                        <SafeMarkdown content={streamingText} />
                      </div>
                    </div>
                  )}
                </>
              )}
              <div ref={messagesEndRef} />
            </div>

            <form
              onSubmit={handleExecute}
              className="border-t border-slate-100 bg-slate-50/70 p-4 dark:border-slate-700/70 dark:bg-slate-900/50"
            >
              <textarea
                ref={textareaRef}
                data-agent-check="input"
                aria-label="Agent task prompt"
                rows={3}
                value={taskInput}
                onChange={(e) => setTaskInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    if (
                      taskInput.trim() &&
                      execState !== 'running' &&
                      sessionState !== 'booting' &&
                      isActiveSessionReady
                    ) {
                      void handleExecute()
                    }
                  }
                }}
                disabled={sessionState === 'booting'}
                placeholder={
                  sessionState === 'booting'
                    ? 'Switching and compiling selected network…'
                    : selectedPeer && !isActiveSessionReady
                      ? 'Connect this external peer first to enable task execution…'
                      : byokReady
                        ? `Ask ${activeMeta?.frontMan || 'task_coordinator'}…`
                        : `Ask ${activeMeta?.frontMan || 'task_coordinator'}… (configure AI model settings above for live turns)`
                }
                className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
              <div className="mt-2.5 flex items-center justify-between gap-3">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {activeMeta?.actionNames.some((a) => a.effect === 'irreversible')
                    ? 'Irreversible actions (register_agent) always prompt for confirmation.'
                    : 'Read-only actions run cleanly inside origin boundaries.'}
                </span>
                <button
                  type="submit"
                  data-agent-check="send"
                  disabled={
                    !taskInput.trim() ||
                    execState === 'running' ||
                    sessionState === 'booting' ||
                    !isActiveSessionReady
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:-translate-y-0.5 hover:bg-blue-700 disabled:translate-y-0 disabled:opacity-50"
                >
                  {execState === 'running' || sessionState === 'booting' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  {sessionState === 'booting' ? 'Switching…' : 'Execute Task'}
                </button>
              </div>
            </form>
          </section>
        </div>

        {/* Right: Graphical Live Execution Timeline */}
        <aside className="flex max-h-[760px] flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-xs xl:col-span-3 dark:border-slate-700/80 dark:bg-[#1e293b]">
          <div className="mb-3 flex items-center gap-2">
            <GitCommitHorizontal className="h-4.5 w-4.5 text-violet-600 dark:text-violet-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Live Trace Timeline
            </h2>
          </div>
          <div className="min-h-0 flex-1 overflow-hidden">
            <ExecutionTimeline
              events={timeline}
              networkLabel={selectedPeer ? selectedPeer.name : 'AgentHub AI (Local)'}
            />
          </div>
        </aside>
      </div>

      {/* Collapsible Zero-Key Developer Tools */}
      <ZeroKeyToolsPanel
        busy={detBusy || sessionState === 'booting'}
        onRun={handleRunDeterministic}
        lastToolResult={lastToolResult}
      />

      {/* Expandable JSON Output & Trace Inspector */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]">
        <button
          type="button"
          onClick={() => setJsonInspectorOpen((prev) => !prev)}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
        >
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
              <Code2 className="h-3.5 w-3.5" />
            </div>
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              JSON Output &amp; Trace Inspector
            </span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {lastToolResult ? `website_${lastToolResult.tool}` : `${timeline.length} trace events`}
            </span>
          </div>
          {jsonInspectorOpen ? (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          )}
        </button>
        {jsonInspectorOpen && (
          <div className="animate-msg-in border-t border-slate-100 p-4 dark:border-slate-700/70">
            <InteractiveJsonViewer
              data={{
                network: activeMeta?.networkName || liveGraph.networkName,
                frontMan: activeMeta?.frontMan || liveGraph.frontMan,
                mode: byokReady ? 'byok' : 'zero-key',
                latestToolResult: lastToolResult,
                traceEvents: timeline,
              }}
              title="Sanitized Runtime Snapshot (Secrets Redacted)"
              defaultExpandedDepth={2}
              maxHeightClass="max-h-72"
            />
          </div>
        )}
      </div>
    </div>
  )
}
