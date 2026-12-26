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
  deriveOriginBase,
  redactPotentialSecrets,
} from '../services/runtimeService'
import type { AgentRuntimeSession } from '../services/runtimeService'
import type { LlmProviderPreset, PlaygroundMessage } from '../types/agentic'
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
    runtimeConfig,
    runtimeService,
    requestPeerConsent,
    requestActionConfirmation,
    recordConfirmedPeer,
    updateLlmSettings,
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
    networkName: string
    frontMan: string
    originBase: string
    isExternalPeer: boolean
    actionNames: Array<{ name: string; effect: string }>
  } | null>(null)

  const sessionRef = useRef<AgentRuntimeSession | null>(null)
  const [taskInput, setTaskInput] = useState('')
  const [messages, setMessages] = useState<PlaygroundMessage[]>([])
  const [timeline, setTimeline] = useState<LiveTimelineItem[]>([])
  const [execState, setExecState] = useState<'idle' | 'running' | 'error' | 'done'>('idle')

  // Inline BYOK settings bar (keeps Playground usable standalone & by check_site.mjs)
  const [keyDraft, setKeyDraft] = useState(llmSettings.apiKey)
  const [providerDraft, setProviderDraft] = useState<LlmProviderPreset['id']>(llmSettings.providerId)
  const [modelDraft, setModelDraft] = useState(llmSettings.model)
  const [baseUrlDraft, setBaseUrlDraft] = useState(llmSettings.baseUrl)
  const [settingsSavedMsg, setSettingsSavedMsg] = useState<string | null>(null)

  // Deterministic zero-key action args
  const [detQuery, setDetQuery] = useState('')
  const [detUrl, setDetUrl] = useState('')
  const [detBusy, setDetBusy] = useState(false)

  const selectedPeer = useMemo(
    () => (targetId === HUB_TARGET_ID ? null : agents.find((a) => a.id === targetId) ?? null),
    [agents, targetId],
  )

  const handleTraceEvent = useCallback(
    (ev: RuntimeTraceEvent) => {
      const interesting = new Set([
        'compile',
        'run',
        'agent',
        'llm',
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
            : ev.kind === 'llm'
              ? `LLM Request${ev.model ? ` (${String(ev.model)})` : ''}`
              : ev.kind === 'remote_fetch'
                ? `Peer Fetch: ${ev.peerOrigin || ''}`
                : ev.kind === 'remote_call'
                  ? `Peer Call: ${ev.network || ev.peerOrigin || ''}`
                  : ev.kind === 'compile'
                    ? `Compile Network`
                    : ev.kind === 'action_catalog'
                      ? 'Website Actions Connected'
                      : 'Execution Turn'

      const rawDetail =
        ev.error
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

      const detail = redactPotentialSecrets(rawDetail, llmSettings.apiKey).slice(0, 220)
      const status: LiveTimelineItem['status'] =
        ev.status === 'error' || ev.error
          ? 'error'
          : ev.phase === 'end' || ev.phase === 'note'
            ? 'ok'
            : 'running'

      setTimeline((prev) => {
        const idx = prev.findIndex((item) => item.id === id)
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
        if (idx >= 0) {
          const copy = prev.slice()
          copy[idx] = nextItem
          return copy
        }
        return [...prev.slice(-49), nextItem]
      })
    },
    [llmSettings.apiKey],
  )

  const disposeCurrentSession = useCallback(() => {
    sessionRef.current?.dispose()
    sessionRef.current = null
    setActiveMeta(null)
  }, [])

  const bootSession = useCallback(
    async (nextTargetId: string, overrideSettings = llmSettings) => {
      disposeCurrentSession()
      setSessionError(null)
      setSessionState('booting')

      const isExternal = nextTargetId !== HUB_TARGET_ID
      let originBase: string
      let peerLabel = 'AgentHub AI'

      if (isExternal) {
        const peer = agents.find((a) => a.id === nextTargetId)
        if (!peer) {
          setSessionState('error')
          setSessionError('Selected peer was not found in the registry.')
          return null
        }
        peerLabel = peer.name
        try {
          originBase = deriveOriginBase(peer.manifestUrl || peer.networkUrl)
        } catch (err) {
          setSessionState('error')
          setSessionError(err instanceof Error ? err.message : 'Invalid peer URL.')
          return null
        }

        // Spec §3.2: Ask explicit consent BEFORE fetching any external peer manifest.
        const decision = await requestPeerConsent({
          kind: 'network',
          peerLabel: peer.name,
          peerOrigin: originBase,
          requestText: `Load published agent-manifest.json and network definition for "${peer.networkName}" (fetch-and-run-locally in your browser). Your API key will NOT be sent to this peer.`,
        })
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
          originBase,
          isExternalPeer: isExternal,
          llmSettings: overrideSettings,
          runtimeConfig,
          hooks: {
            onConsent: requestPeerConsent,
            onActionConfirm: requestActionConfirmation,
            onTraceEvent: handleTraceEvent,
          },
        })

        sessionRef.current = session
        setActiveMeta({
          networkName: session.networkName,
          frontMan: session.frontMan,
          originBase: session.originBase,
          isExternalPeer: session.isExternalPeer,
          actionNames: session.actionsCatalog.map((a) => ({ name: a.name, effect: a.effect })),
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
          details: `${session.actionsCatalog.length} website action(s) registered via official runtime.`,
          isDemoData: false,
        })
        return session
      } catch (err) {
        const msg = redactPotentialSecrets(
          err instanceof Error ? err.message : String(err),
          overrideSettings.apiKey,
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
      disposeCurrentSession,
      handleTraceEvent,
      llmSettings,
      recordConfirmedPeer,
      requestActionConfirmation,
      requestPeerConsent,
      runtimeConfig,
      runtimeService,
    ],
  )

  // Auto-boot AgentHub AI's own local network on mount (zero-key safe!).
  useEffect(() => {
    if (targetId === HUB_TARGET_ID) {
      void bootSession(HUB_TARGET_ID)
    }
    return () => {
      disposeCurrentSession()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleSelectTarget = async (nextId: string) => {
    setTargetId(nextId)
    setMessages([])
    setTimeline([])
    setExecState('idle')
    if (nextId === HUB_TARGET_ID) {
      await bootSession(nextId)
    } else {
      disposeCurrentSession()
      setSessionState('idle')
      setSessionError(null)
    }
  }

  const handleSaveInlineKey = async (event: FormEvent) => {
    event.preventDefault()
    const nextSettings = {
      ...llmSettings,
      enabled: Boolean(keyDraft.trim()),
      providerId: providerDraft,
      baseUrl: baseUrlDraft.trim(),
      model: modelDraft.trim(),
      apiKey: keyDraft.trim(),
    }
    updateLlmSettings(nextSettings)
    setSettingsSavedMsg('Applied to runtime session.')
    window.setTimeout(() => setSettingsSavedMsg(null), 2500)
    await bootSession(targetId, nextSettings)
  }

  const handleExecute = async (event?: FormEvent) => {
    event?.preventDefault()
    const prompt = taskInput.trim()
    if (!prompt) return

    let activeSession = sessionRef.current
    if (!activeSession) {
      activeSession = await bootSession(targetId)
      if (!activeSession) return
    }

    const now = new Date().toISOString()
    setExecState('running')
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', content: prompt, timestamp: now, status: 'sent' },
    ])
    setTaskInput('')

    const result = await activeSession.runTurn(prompt)

    if (result.status === 'completed') {
      setExecState('done')
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: result.text,
          timestamp: new Date().toISOString(),
          status: 'sent',
          agentName: activeSession.frontMan,
        },
      ])
      addLog({
        agentName: activeSession.networkName,
        action: `Executed task via ${activeSession.frontMan}`,
        category: 'runtime',
        status: 'success',
        durationMs: result.durationMs,
        details: result.text.slice(0, 140),
        isDemoData: false,
      })
    } else if (result.status === 'no-key') {
      setExecState('idle')
      setMessages((prev) => [
        ...prev,
        {
          id: `s-${Date.now()}`,
          role: 'system',
          content: result.text,
          timestamp: new Date().toISOString(),
          status: 'preview',
        },
      ])
    } else if (result.status === 'cancelled') {
      setExecState('idle')
      setMessages((prev) => [
        ...prev,
        {
          id: `s-${Date.now()}`,
          role: 'system',
          content: result.text,
          timestamp: new Date().toISOString(),
          status: 'preview',
        },
      ])
    } else {
      setExecState('error')
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'system',
          content: result.text,
          timestamp: new Date().toISOString(),
          status: 'error',
        },
      ])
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
    setMessages((prev) => [
      ...prev,
      {
        id: `c-${Date.now()}`,
        role: 'system',
        content: 'Active runtime session cancelled and disposed.',
        timestamp: new Date().toISOString(),
        status: 'preview',
      },
    ])
  }

  const handleRunDeterministic = async (actionName: string, args: Record<string, unknown>, label: string) => {
    let activeSession = sessionRef.current
    if (!activeSession || activeSession.isExternalPeer) {
      activeSession = await bootSession(HUB_TARGET_ID)
      if (!activeSession) return
    }
    setDetBusy(true)
    const now = new Date().toISOString()
    setMessages((prev) => [
      ...prev,
      {
        id: `du-${Date.now()}`,
        role: 'user',
        content: `[Zero-Key Action] ${label}`,
        timestamp: now,
        status: 'sent',
      },
    ])

    const res = await activeSession.runDeterministicAction(actionName, args)
    setDetBusy(false)

    if (res.ok) {
      const formatted = JSON.stringify(res.result, null, 2)
      setMessages((prev) => [
        ...prev,
        {
          id: `da-${Date.now()}`,
          role: 'assistant',
          content: formatted,
          timestamp: new Date().toISOString(),
          status: 'sent',
          agentName: `website_${actionName}`,
        },
      ])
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
      setMessages((prev) => [
        ...prev,
        {
          id: `de-${Date.now()}`,
          role: 'system',
          content: `Action "${actionName}" (${res.status}): ${res.error || 'Refused'}`,
          timestamp: new Date().toISOString(),
          status: res.status === 'cancelled' ? 'preview' : 'error',
        },
      ])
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
    setMessages([])
    setTimeline([])
    setExecState('idle')
    sessionRef.current?.reset()
  }

  const hasKey = Boolean(llmSettings.apiKey.trim())

  return (
    <div className="space-y-5">
      {/* Official Runtime Status + Inline AI Model Settings */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 ring-1 ring-blue-100">
              <Cpu className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-slate-900">
                  Official Browser Runtime Connected
                </p>
                <StatusBadge
                  status={
                    sessionState === 'ready'
                      ? 'validated'
                      : sessionState === 'booting'
                        ? 'pending'
                        : sessionState === 'error'
                          ? 'error'
                          : 'unverified'
                  }
                  label={
                    sessionState === 'ready'
                      ? `Loaded: ${activeMeta?.networkName}`
                      : sessionState === 'booting'
                        ? 'Compiling…'
                        : sessionState === 'error'
                          ? 'Load Failed'
                          : 'Not Loaded'
                  }
                />
              </div>
              <p className="text-[11px] text-slate-500">
                Running verbatim <code className="font-mono">/runtime/index.js</code> (Apache 2.0) · {hasKey ? `LLM Ready (${llmSettings.providerId})` : 'Zero-key mode active (add key for LLM turns)'}
              </p>
            </div>
          </div>

          <details className="w-full sm:w-auto">
            <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100">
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
                  API Key (memory by default)
                </label>
                <div className="mt-1 flex gap-2">
                  <input
                    type="password"
                    data-agent-check="key"
                    autoComplete="off"
                    value={keyDraft}
                    onChange={(e) => setKeyDraft(e.target.value)}
                    placeholder="otk_... / sk-or-... / sk-..."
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
                    execState === 'running'
                      ? 'pending'
                      : execState === 'error'
                        ? 'error'
                        : execState === 'done'
                          ? 'success'
                          : 'unverified'
                  }
                  label={
                    execState === 'running'
                      ? 'Running'
                      : execState === 'error'
                        ? 'Error'
                        : execState === 'done'
                          ? 'Completed'
                          : 'Ready'
                  }
                />
              </div>
              {activeMeta && (
                <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
                  front_man: {activeMeta.frontMan} · {activeMeta.actionNames.length} website tool(s)
                </p>
              )}
            </div>

            <div className="flex items-center gap-2">
              {selectedPeer && sessionState !== 'ready' && (
                <button
                  type="button"
                  onClick={() => bootSession(selectedPeer.id)}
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
                  className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
                >
                  <Square className="h-3 w-3" />
                  Cancel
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
                  <Play className="h-5 w-5" />
                </div>
                <h3 className="mt-3 text-sm font-semibold text-slate-900">
                  {selectedPeer ? 'External Peer Selected' : 'Live 3-Agent Network Ready'}
                </h3>
                <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
                  {selectedPeer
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
              placeholder={
                hasKey
                  ? 'Ask task_coordinator to search, discover, validate, or register a network…'
                  : 'Enter a prompt (add an LLM key in AI model settings for live multi-agent turns)…'
              }
              className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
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
                disabled={!taskInput.trim() || execState === 'running' || sessionState === 'booting'}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 disabled:opacity-50"
              >
                {execState === 'running' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                Execute Task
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
                Real <code className="font-mono">TraceBus</code> events appear here as the runtime compiles networks, calls tools, and delegates across agents.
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
