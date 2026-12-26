import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Cpu,
  GitCommitHorizontal,
  KeyRound,
  Loader2,
  Play,
  Send,
  Settings2,
  ShieldCheck,
  Square,
  Trash2,
  Wrench,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { StatusBadge } from '../components/StatusBadge'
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
  deriveOriginBase,
  redactPotentialSecrets,
} from '../services/runtimeService'
import type { AgentRuntimeSession } from '../services/runtimeService'
import { isSessionMatching, RuntimeSessionManager } from '../services/sessionController'
import type { LlmProviderPreset, LlmSettings, PlaygroundMessage } from '../types/agentic'
import type { RuntimeTraceEvent } from '../types/runtime'

interface LiveTimelineItem {
  id: string
  phase: RuntimeTraceEvent['phase']
  kind: string
  label: string
  detail: string
  status: 'running' | 'ok' | 'error'
  durationMs?: number
  timestamp: string
}

const HUB_TARGET_ID = '__agenthub_local__'

export function PlaygroundPage() {
  const {
    agents,
    llmSettings,
    byokReady,
    runtimeConfig,
    runtimeService,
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
  const [timelinesByTarget, setTimelinesByTarget] = useState<Record<string, LiveTimelineItem[]>>({})
  const [execState, setExecState] = useState<'idle' | 'running' | 'error' | 'done'>('idle')

  const messages = conversationsByTarget[targetId] ?? []
  const timeline = timelinesByTarget[targetId] ?? []

  const appendMessage = useCallback((forTargetId: string, msg: PlaygroundMessage) => {
    setConversationsByTarget((prev) => ({
      ...prev,
      [forTargetId]: [...(prev[forTargetId] ?? []), msg],
    }))
  }, [])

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

  // Deterministic zero-key action args
  const [detQuery, setDetQuery] = useState('')
  const [detUrl, setDetUrl] = useState('')
  const [detBusy, setDetBusy] = useState(false)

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

  const recordTraceForTarget = useCallback((forTargetId: string, mySeq: number, ev: RuntimeTraceEvent) => {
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
    const detail = redactPotentialSecrets(rawDetail, latestKey).slice(0, 220)
    const status: LiveTimelineItem['status'] =
      ev.status === 'error' || ev.error
        ? 'error'
        : ev.phase === 'end' || ev.phase === 'note'
          ? 'ok'
          : 'running'

    setTimelinesByTarget((prev) => {
      const currentList = prev[forTargetId] ?? []
      const idx = currentList.findIndex((item) => item.id === id)
      const nextItem: LiveTimelineItem = {
        id,
        phase: ev.phase,
        kind: ev.kind,
        label: rawLabel,
        detail,
        status,
        durationMs: typeof ev.durationMs === 'number' ? Math.round(ev.durationMs) : undefined,
        timestamp: new Date(ev.wall || Date.now()).toISOString(),
      }
      const nextList =
        idx >= 0
          ? currentList.map((item, i) => (i === idx ? nextItem : item))
          : [...currentList.slice(-49), nextItem]
      return {
        ...prev,
        [forTargetId]: nextList,
      }
    })
  }, [])

  const disposeCurrentSession = useCallback(() => {
    managerRef.current.disposeAll()
    setActiveMeta(null)
  }, [])

  const bootSession = useCallback(
    async (nextTargetId: string, overrideSettings?: LlmSettings) => {
      const effectiveSettings = overrideSettings ?? llmConfigStore.getSnapshot()
      // Immediately dispose and invalidate previous network BEFORE starting the new compile.
      const mySeq = managerRef.current.beginSwitch(nextTargetId)

      setActiveMeta(null)
      setSessionError(null)
      setSessionState('booting')
      setExecState('idle')

      const isExternal = nextTargetId !== HUB_TARGET_ID
      let originBase: string
      let peerLabel = 'AgentHub AI'

      if (isExternal) {
        const peer = agents.find((a) => a.id === nextTargetId)
        if (!peer) {
          if (managerRef.current.isCurrent(mySeq)) {
            setSessionState('error')
            setSessionError('Selected peer was not found in the registry.')
          }
          return null
        }
        peerLabel = peer.name
        try {
          originBase = deriveOriginBase(peer.manifestUrl || peer.networkUrl)
        } catch (err) {
          if (managerRef.current.isCurrent(mySeq)) {
            setSessionState('error')
            setSessionError(err instanceof Error ? err.message : 'Invalid peer URL.')
          }
          return null
        }

        // Spec §3.2: Ask explicit consent BEFORE fetching any external peer manifest.
        const decision = await requestPeerConsent({
          kind: 'network',
          peerLabel: peer.name,
          peerOrigin: originBase,
          requestText: `Load published agent-manifest.json and network definition for "${peer.networkName}" (fetch-and-run-locally in your browser). Your API key will NOT be sent to this peer.`,
        })
        if (!managerRef.current.isCurrent(mySeq)) return null
        if (decision === 'decline') {
          setSessionState('idle')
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
            onConsent: requestPeerConsent,
            onActionConfirm: requestActionConfirmation,
            onTraceEvent: (ev) => recordTraceForTarget(nextTargetId, mySeq, ev),
          },
        })

        // Commit ONLY if this compile still matches the latest selected network.
        if (!managerRef.current.commitIfCurrent(mySeq, session)) {
          return null
        }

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
      requestActionConfirmation,
      requestPeerConsent,
      runtimeConfig,
      runtimeService,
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
    setSessionState(nextId === HUB_TARGET_ID ? 'booting' : 'idle')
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

  const handleExecute = async (event?: FormEvent) => {
    event?.preventDefault()
    const prompt = taskInput.trim()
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
    appendMessage(runTargetId, {
      id: `u-${Date.now()}`,
      role: 'user',
      content: prompt,
      timestamp: now,
      status: 'sent',
    })
    setTaskInput('')

    const result = await activeSession.runTurn(prompt)

    // Ignore late turn completion if the user switched networks or cancelled mid-flight.
    if (managerRef.current.activeSession !== activeSession || activeSession.isDisposed()) {
      return
    }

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

  const handleRunDeterministic = async (actionName: string, args: Record<string, unknown>, label: string) => {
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
    appendMessage(HUB_TARGET_ID, {
      id: `du-${Date.now()}`,
      role: 'user',
      content: `[Zero-Key Action] ${label}`,
      timestamp: new Date().toISOString(),
      status: 'sent',
    })

    const res = await activeSession.runDeterministicAction(actionName, args)
    setDetBusy(false)

    if (res.ok) {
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
    if (managerRef.current.activeSession?.targetId === targetId) {
      managerRef.current.activeSession.reset()
    }
  }

  return (
    <div className="space-y-5">
      {/* Official Runtime Status + Inline AI Model Settings */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 ring-1 ring-blue-100">
              {sessionState === 'booting' ? (
                <Loader2 className="h-4.5 w-4.5 animate-spin" />
              ) : (
                <Cpu className="h-4.5 w-4.5" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-slate-900">
                  Official Browser Runtime Connected
                </p>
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
              <p className="text-[11px] text-slate-500">
                Running verbatim <code className="font-mono">/runtime/index.js</code> (Apache 2.0) ·{' '}
                {byokReady
                  ? `Model: ${llmSettings.model || 'network default'} · ${llmSettings.saveKeyLocally ? 'Persisted locally' : 'In-memory only'}`
                  : 'Add an optional key for natural-language multi-agent turns'}
              </p>
            </div>
          </div>

          <details open={settingsOpen} className="w-full sm:w-auto">
            <summary
              onClick={(e) => {
                e.preventDefault()
                setSettingsOpen((prev) => !prev)
              }}
              className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <Settings2 className="h-3.5 w-3.5" />
              AI model settings
            </summary>
            <form
              onSubmit={handleSaveInlineKey}
              className="mt-3 grid gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:min-w-[460px] sm:grid-cols-2"
            >
              <div>
                <label className="block text-[11px] font-medium text-slate-600">Provider</label>
                <select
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
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                >
                  {LLM_PROVIDER_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600">Model</label>
                <input
                  type="text"
                  value={modelDraft}
                  onChange={(e) => setModelDraft(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600">Router URL</label>
                <input
                  type="url"
                  value={baseUrlDraft}
                  onChange={(e) => setBaseUrlDraft(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600">
                  API Key (in-memory by default)
                </label>
                <div className="mt-1 flex gap-2">
                  <input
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
                    className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                  />
                  <button
                    type="submit"
                    data-agent-check="key-save"
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Save and start
                  </button>
                </div>
                {inlineRegionWarning && (
                  <p className="mt-1.5 rounded-lg bg-rose-50 px-2 py-1 text-[11px] text-rose-700">
                    {inlineRegionWarning}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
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
                      className="text-[11px] font-medium text-rose-600 hover:underline"
                    >
                      Forget Key
                    </button>
                  )}
                </div>
                {settingsSavedMsg && (
                  <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" /> {settingsSavedMsg}
                  </p>
                )}
              </div>
            </form>
          </details>
        </div>

        {sessionError && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{sessionError}</span>
          </div>
        )}
      </div>

      {/* Zero-Key Deterministic Actions Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
            <Wrench className="h-4 w-4 text-violet-600" />
            Deterministic Zero-Key Actions (No LLM Key Required)
          </div>
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-200">
            Executes real website_* tools
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={detBusy}
            onClick={() => handleRunDeterministic('get_hub_state', {}, 'get_hub_state()')}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-200 hover:bg-blue-50"
          >
            Hub State
          </button>
          <button
            type="button"
            disabled={detBusy}
            onClick={() => handleRunDeterministic('get_execution_summary', {}, 'get_execution_summary()')}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-200 hover:bg-blue-50"
          >
            Execution Summary
          </button>

          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={detQuery}
              onChange={(e) => setDetQuery(e.target.value)}
              placeholder="Search keyword…"
              className="w-36 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs"
            />
            <button
              type="button"
              disabled={detBusy}
              onClick={() =>
                handleRunDeterministic('search_registry', { query: detQuery }, `search_registry("${detQuery}")`)
              }
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-200 hover:bg-blue-50"
            >
              Search Catalog
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <input
              type="url"
              value={detUrl}
              onChange={(e) => setDetUrl(e.target.value)}
              placeholder="https://peer.example/net"
              className="w-48 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs"
            />
            <button
              type="button"
              disabled={detBusy || !detUrl.trim()}
              onClick={() =>
                handleRunDeterministic('discover_network', { url: detUrl.trim() }, `discover_network("${detUrl.trim()}")`)
              }
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-200 hover:bg-blue-50 disabled:opacity-40"
            >
              Discover URL
            </button>
            <button
              type="button"
              disabled={detBusy || !detUrl.trim()}
              onClick={() =>
                handleRunDeterministic('validate_spec', { url: detUrl.trim() }, `validate_spec("${detUrl.trim()}")`)
              }
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-emerald-200 hover:bg-emerald-50 disabled:opacity-40"
            >
              Validate URL
            </button>
            <button
              type="button"
              disabled={detBusy || !detUrl.trim()}
              onClick={() =>
                handleRunDeterministic('register_agent', { url: detUrl.trim() }, `register_agent("${detUrl.trim()}")`)
              }
              className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-40"
            >
              Register (Asks First)
            </button>
          </div>
        </div>
      </div>

      {/* Main 3-Column Workspace */}
      <div className="grid gap-5 xl:grid-cols-12">
        {/* Agent Selection */}
        <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs xl:col-span-3">
          <h2 className="text-sm font-semibold text-slate-900">Target Network</h2>
          <p className="mt-0.5 text-[11px] text-slate-500">
            External peers require explicit consent before loading.
          </p>

          <div className="mt-3 space-y-2">
            <button
              type="button"
              onClick={() => handleSelectTarget(HUB_TARGET_ID)}
              className={`w-full rounded-xl border p-3 text-left transition ${
                targetId === HUB_TARGET_ID
                  ? 'border-blue-300 bg-blue-50/80 ring-1 ring-blue-100'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">AgentHub AI (Local)</span>
                <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />
              </div>
              <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                task_coordinator · 3 agents
              </p>
            </button>

            <div className="pt-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              External Peers (Consent Required)
            </div>
            <div className="custom-scrollbar max-h-80 space-y-2 overflow-y-auto pr-1">
              {agents.map((agent) => (
                <button
                  key={agent.id}
                  type="button"
                  onClick={() => handleSelectTarget(agent.id)}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    targetId === agent.id
                      ? 'border-violet-300 bg-violet-50/80 ring-1 ring-violet-100'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <span className="block truncate text-xs font-semibold text-slate-900">
                    {agent.name}
                  </span>
                  <span className="mt-0.5 block truncate font-mono text-[10px] text-slate-500">
                    {agent.networkName}
                    {agent.isLocalOnly ? ' (local only)' : ''}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Conversation Panel */}
        <section className="flex min-h-[540px] flex-col rounded-2xl border border-slate-200 bg-white shadow-xs xl:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate text-sm font-semibold text-slate-900">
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
                <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
                  front_man: {activeMeta.frontMan} · {activeMeta.actionNames.length} website tool(s) · {activeMeta.originBase}
                </p>
              ) : (
                <p className="mt-0.5 truncate font-mono text-[11px] text-slate-400">
                  {sessionState === 'booting'
                    ? 'Disposing previous runtime and compiling selected network…'
                    : selectedPeer
                      ? 'Click "Connect Peer" to approve loading this external network.'
                      : 'Preparing local AgentHub AI runtime…'}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2">
              {selectedPeer && !isActiveSessionReady && sessionState !== 'booting' && (
                <button
                  type="button"
                  onClick={() => bootSession(selectedPeer.id, llmConfigStore.getSnapshot())}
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
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            </div>
          </div>

          <div className="custom-scrollbar flex-1 space-y-4 overflow-y-auto p-5">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center py-8 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                  {sessionState === 'booting' ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Play className="h-5 w-5" />
                  )}
                </div>
                <h3 className="mt-3 text-sm font-semibold text-slate-900">
                  {sessionState === 'booting'
                    ? 'Compiling Selected Network…'
                    : selectedPeer
                      ? isActiveSessionReady
                        ? `Connected: ${activeMeta?.frontMan}`
                        : 'External Peer Selected'
                      : 'Live 3-Agent Network Ready'}
                </h3>
                <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
                  {selectedPeer && !isActiveSessionReady
                    ? 'Click "Connect Peer" to approve loading this peer’s manifest and run it locally in your browser (your API key is never shared with the peer).'
                    : 'Run deterministic zero-key actions above immediately, or add your LLM key to run full multi-agent coordination (task_coordinator → discovery_agent / validation_agent).'}
                </p>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-blue-600 text-white'
                        : msg.status === 'error'
                          ? 'border border-rose-200 bg-rose-50 text-rose-900'
                          : msg.role === 'system'
                            ? 'border border-amber-200 bg-amber-50 text-amber-900'
                            : 'border border-slate-200 bg-slate-50 text-slate-800'
                    }`}
                  >
                    {msg.agentName && msg.role === 'assistant' && (
                      <div className="mb-1 font-mono text-[10px] font-semibold text-blue-600">
                        {msg.agentName}
                      </div>
                    )}
                    <pre className="whitespace-pre-wrap break-words font-sans text-xs leading-relaxed">
                      {msg.content}
                    </pre>
                  </div>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleExecute} className="border-t border-slate-100 bg-slate-50/60 p-4">
            <textarea
              data-agent-check="input"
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
              className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
            />
            <div className="mt-2.5 flex items-center justify-between gap-3">
              <span className="text-[11px] text-slate-500">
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
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 disabled:opacity-50"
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

        {/* Live TraceBus Collaboration Timeline */}
        <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs xl:col-span-3">
          <div className="flex items-center gap-2">
            <GitCommitHorizontal className="h-4.5 w-4.5 text-violet-600" />
            <h2 className="text-sm font-semibold text-slate-900">Live Trace Timeline</h2>
          </div>

          {timeline.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
              <Clock className="mx-auto h-5 w-5 text-slate-300" />
              <p className="mt-2">
                Real <code className="font-mono">TraceBus</code> events for{' '}
                <strong className="font-medium text-slate-700">
                  {selectedPeer ? selectedPeer.name : 'AgentHub AI (Local)'}
                </strong>{' '}
                appear here independently per network.
              </p>
            </div>
          ) : (
            <ol className="custom-scrollbar mt-4 max-h-[420px] space-y-3.5 overflow-y-auto border-l border-slate-200 pl-4 pr-1">
              {timeline.map((item) => (
                <li key={item.id} className="relative">
                  <span
                    className={`absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full ring-4 ring-white ${
                      item.status === 'ok'
                        ? 'bg-emerald-500'
                        : item.status === 'error'
                          ? 'bg-rose-500'
                          : 'bg-blue-500'
                    }`}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900">{item.label}</p>
                    {item.durationMs !== undefined && (
                      <span className="font-mono text-[10px] text-slate-400">{item.durationMs}ms</span>
                    )}
                  </div>
                  {item.detail && (
                    <p className="mt-0.5 break-words text-[11px] leading-relaxed text-slate-600">
                      {item.detail}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          )}
        </aside>
      </div>
    </div>
  )
}
