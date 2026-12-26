import {
  AlertCircle,
  ExternalLink,
  KeyRound,
  Loader2,
  MessageSquare,
  Send,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAgentHub } from '../context/AgentHubContext'
import { LLM_PROVIDER_PRESETS } from '../data/seedData'
import {
  detectOtariRegionMismatch,
  detectProviderPresetForKey,
  getLlmConfigSignature,
  isByokReady,
  llmConfigStore,
} from '../services/llmConfigStore'
import type { AgentRuntimeSession } from '../services/runtimeService'
import { isSessionMatching, RuntimeSessionManager } from '../services/sessionController'
import type { LlmProviderPreset, LlmSettings, PlaygroundMessage } from '../types/agentic'

const LOCAL_HUB_ID = '__agenthub_local__'

/**
 * Compact official-runtime assistant drawer launched from the landing page (/).
 * Keeps HomePage visually minimal while exposing accessible agent interaction
 * controls (including data-agent-check marks when opened) powered directly by
 * the shared llmConfigStore and official browser runtime.
 */
export function QuickAgentDrawer() {
  const {
    llmSettings,
    byokReady,
    runtimeConfig,
    runtimeService,
    requestPeerConsent,
    requestActionConfirmation,
    updateLlmSettings,
    addLog,
  } = useAgentHub()

  const [open, setOpen] = useState(false)
  const [sessionState, setSessionState] = useState<'idle' | 'booting' | 'ready' | 'error'>('idle')
  const [sessionError, setSessionError] = useState<string | null>(null)
  const [readySig, setReadySig] = useState<string>('')
  const [execRunning, setExecRunning] = useState(false)
  const [messages, setMessages] = useState<PlaygroundMessage[]>([])
  const [input, setInput] = useState('')

  const [providerDraft, setProviderDraft] = useState<LlmProviderPreset['id']>(llmSettings.providerId)
  const [baseUrlDraft, setBaseUrlDraft] = useState(llmSettings.baseUrl)
  const [modelDraft, setModelDraft] = useState(llmSettings.model)
  const [keyDraft, setKeyDraft] = useState(llmSettings.apiKey)
  const lastDetectedRef = useRef<LlmProviderPreset['id'] | null>(
    detectProviderPresetForKey(llmSettings.apiKey),
  )
  const managerRef = useRef<RuntimeSessionManager<AgentRuntimeSession>>(new RuntimeSessionManager())

  useEffect(() => {
    setProviderDraft(llmSettings.providerId)
    setBaseUrlDraft(llmSettings.baseUrl)
    setModelDraft(llmSettings.model)
    setKeyDraft(llmSettings.apiKey)
  }, [llmSettings])

  const boot = useCallback(
    async (settings: LlmSettings) => {
      const originBase = window.location.origin
      const seq = managerRef.current.beginSwitch(LOCAL_HUB_ID)
      setSessionState('booting')
      setSessionError(null)
      setReadySig('')
      try {
        const session = await runtimeService.createSession({
          targetId: LOCAL_HUB_ID,
          originBase,
          isExternalPeer: false,
          llmSettings: settings,
          runtimeConfig,
          hooks: {
            onConsent: requestPeerConsent,
            onActionConfirm: requestActionConfirmation,
          },
        })
        if (!managerRef.current.commitIfCurrent(seq, session)) return
        setReadySig(session.configSignature)
        setSessionState('ready')
      } catch (err) {
        if (!managerRef.current.isCurrent(seq)) return
        setSessionState('error')
        setSessionError(err instanceof Error ? err.message : String(err))
      }
    },
    [requestActionConfirmation, requestPeerConsent, runtimeConfig, runtimeService],
  )

  const currentSig = getLlmConfigSignature(llmSettings)

  useEffect(() => {
    if (!open) return
    const originBase = window.location.origin
    if (isSessionMatching(managerRef.current.activeSession, LOCAL_HUB_ID, originBase, currentSig)) {
      return
    }
    void boot(llmSettings)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, currentSig])

  useEffect(() => {
    const manager = managerRef.current
    return () => {
      manager.disposeAll()
    }
  }, [])

  const isReady = sessionState === 'ready' && readySig === currentSig
  const regionWarning = detectOtariRegionMismatch(keyDraft, baseUrlDraft)

  const handleClose = () => {
    managerRef.current.disposeAll()
    setSessionState('idle')
    setReadySig('')
    setOpen(false)
  }

  const handleSaveKey = (e: FormEvent) => {
    e.preventDefault()
    const prevSig = getLlmConfigSignature(llmConfigStore.getSnapshot())
    const next: LlmSettings = {
      ...llmConfigStore.getSnapshot(),
      enabled: isByokReady({ apiKey: keyDraft }),
      providerId: providerDraft,
      baseUrl: baseUrlDraft.trim(),
      model: modelDraft.trim(),
      apiKey: keyDraft.trim(),
    }
    const nextSig = getLlmConfigSignature(next)
    updateLlmSettings(next)
    if (prevSig === nextSig && !isReady) {
      void boot(next)
    }
  }

  const handleSend = async (e?: FormEvent) => {
    e?.preventDefault()
    const prompt = input.trim()
    if (!prompt || execRunning) return
    const active = managerRef.current.activeSession
    if (!active || !isReady) return

    setExecRunning(true)
    setInput('')
    setMessages((prev) => [
      ...prev,
      { id: `qu-${Date.now()}`, role: 'user', content: prompt, timestamp: new Date().toISOString(), status: 'sent' },
    ])

    const res = await active.runTurn(prompt)
    setExecRunning(false)
    if (managerRef.current.activeSession !== active || active.isDisposed()) return

    setMessages((prev) => [
      ...prev,
      {
        id: `qa-${Date.now()}`,
        role: res.status === 'completed' ? 'assistant' : 'system',
        content: res.text,
        timestamp: new Date().toISOString(),
        status: res.status === 'completed' ? 'sent' : res.status === 'error' ? 'error' : 'preview',
        agentName: res.status === 'completed' ? active.frontMan : undefined,
      },
    ])
    if (res.status === 'completed' || res.status === 'error') {
      addLog({
        agentName: active.networkName,
        action: res.status === 'completed' ? `Executed task via ${active.frontMan}` : 'Runtime task execution failed',
        category: 'runtime',
        status: res.status === 'completed' ? 'success' : 'error',
        durationMs: res.durationMs,
        details: res.error,
        isDemoData: false,
      })
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Ask AgentHub AI Assistant"
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-blue-700"
      >
        <MessageSquare className="h-4.5 w-4.5" />
        Ask Assistant
      </button>
    )
  }

  return (
    <div
      role="region"
      aria-label="AgentHub AI Assistant"
      className="fixed bottom-5 right-5 z-40 flex max-h-[82vh] w-[calc(100vw-2.5rem)] max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">AgentHub AI Assistant</p>
          <p className="font-mono text-[10px] text-slate-500">
            task_coordinator · {byokReady ? `BYOK (${llmSettings.providerId})` : 'Zero-key mode'}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Link
            to="/playground"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
          >
            Full Playground
            <ExternalLink className="h-3 w-3" />
          </Link>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close assistant"
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Compact inline BYOK panel (always visible so controls are immediately accessible) */}
      <form onSubmit={handleSaveKey} className="shrink-0 space-y-2 border-b border-slate-100 bg-slate-50/70 p-3">
        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label="LLM Provider"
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
            className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px]"
          >
            {LLM_PROVIDER_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            aria-label="Model ID"
            value={modelDraft}
            onChange={(e) => setModelDraft(e.target.value)}
            placeholder="Model ID"
            className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-[11px]"
          />
        </div>
        <div className="flex gap-2">
          <input
            type="password"
            data-agent-check="key"
            autoComplete="off"
            value={keyDraft}
            onChange={(e) => {
              const nextKey = e.target.value
              setKeyDraft(nextKey)
              const detected = detectProviderPresetForKey(nextKey)
              if (detected && detected !== lastDetectedRef.current) {
                lastDetectedRef.current = detected
                const preset = LLM_PROVIDER_PRESETS.find((p) => p.id === detected)
                if (preset) {
                  setProviderDraft(detected)
                  setBaseUrlDraft(preset.baseUrl)
                  if (preset.defaultModel) setModelDraft(preset.defaultModel)
                }
              } else if (!detected) {
                lastDetectedRef.current = null
              }
            }}
            placeholder="API key (in-memory only)"
            className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
          />
          <button
            type="submit"
            data-agent-check="key-save"
            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
          >
            <KeyRound className="h-3.5 w-3.5" />
            Save
          </button>
        </div>
        {regionWarning && (
          <p className="rounded-lg bg-rose-50 px-2 py-1 text-[10px] text-rose-700">{regionWarning}</p>
        )}
      </form>

      {sessionError && (
        <div className="flex items-start gap-2 border-b border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-800">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{sessionError}</span>
        </div>
      )}

      <div className="custom-scrollbar min-h-[160px] flex-1 space-y-2.5 overflow-y-auto p-3">
        {messages.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            {sessionState === 'booting'
              ? 'Loading official AgentHub AI browser runtime…'
              : 'Ask task_coordinator to search the registry, discover a network URL, or validate an MVP 0.3 manifest.'}
          </p>
        ) : (
          messages.map((m) => (
            <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[88%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-blue-600 text-white'
                    : m.status === 'error'
                      ? 'border border-rose-200 bg-rose-50 text-rose-900'
                      : m.role === 'system'
                        ? 'border border-amber-200 bg-amber-50 text-amber-900'
                        : 'border border-slate-200 bg-slate-50 text-slate-800'
                }`}
              >
                {m.agentName && (
                  <div className="mb-0.5 font-mono text-[10px] font-semibold text-blue-600">
                    {m.agentName}
                  </div>
                )}
                <pre className="whitespace-pre-wrap break-words font-sans">{m.content}</pre>
              </div>
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleSend} className="shrink-0 border-t border-slate-200 bg-slate-50 p-3">
        <div className="flex items-end gap-2">
          <textarea
            data-agent-check="input"
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                if (input.trim() && !execRunning && isReady) void handleSend()
              }
            }}
            disabled={sessionState === 'booting'}
            placeholder="Ask task_coordinator…"
            className="flex-1 resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-blue-500 focus:outline-none disabled:bg-slate-100"
          />
          <button
            type="submit"
            data-agent-check="send"
            disabled={!input.trim() || execRunning || sessionState === 'booting' || !isReady}
            className="inline-flex h-9 items-center gap-1 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {execRunning || sessionState === 'booting' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            Send
          </button>
        </div>
      </form>
    </div>
  )
}
