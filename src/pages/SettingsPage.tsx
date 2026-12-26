import {
  CheckCircle2,
  Cpu,
  Database,
  Download,
  Eye,
  EyeOff,
  Globe,
  Info,
  KeyRound,
  Loader2,
  Lock,
  Palette,
  RefreshCw,
  Save,
  Server,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wifi,
} from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ArchitectureDiagram } from '../components/ArchitectureDiagram'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { AppearancePreviews } from '../components/settings/AppearancePreviews'
import { ConnectionFlowViz } from '../components/settings/ConnectionFlowViz'
import type { ConnectionCheckState } from '../components/settings/ConnectionFlowViz'
import { SettingsAboutSection } from '../components/settings/SettingsAboutSection'
import { useAgentHub } from '../context/AgentHubContext'
import { DEFAULT_RUNTIME_CONFIG, LLM_PROVIDER_PRESETS } from '../data/seedData'
import { detectOtariRegionMismatch } from '../services/llmConfigStore'
import { redactPotentialSecrets } from '../services/runtimeService'
import { useTheme } from '../services/themeStore'
import type { LlmProviderPreset } from '../types/agentic'

const ConfigNodes3D = lazy(() => import('../components/settings/ConfigNodes3D'))
const SecurityShield3D = lazy(() => import('../components/validator/SecurityShield3D'))

type SettingsTab = 'providers' | 'runtime' | 'appearance' | 'security' | 'storage' | 'about'

function ConfigFallback() {
  return (
    <div className="relative flex h-full w-full items-center justify-center">
      <span className="h-24 w-24 animate-orb-spin rounded-full border border-dashed border-blue-400/60" />
      <Cpu className="absolute h-6 w-6 text-violet-500" />
    </div>
  )
}

export function SettingsPage() {
  const {
    agents,
    logs,
    confirmedPeers,
    llmSettings,
    byokReady,
    runtimeConfig,
    updateLlmSettings,
    forgetLlmKey,
    updateRuntimeConfig,
    clearAllData,
  } = useAgentHub()
  const { mode: themeMode } = useTheme()

  const [activeTab, setActiveTab] = useState<SettingsTab>('providers')
  const [providerId, setProviderId] = useState<LlmProviderPreset['id']>(llmSettings.providerId)
  const [baseUrl, setBaseUrl] = useState(llmSettings.baseUrl)
  const [model, setModel] = useState(llmSettings.model)
  const [apiKey, setApiKey] = useState(llmSettings.apiKey)
  const [saveKeyLocally, setSaveKeyLocally] = useState(llmSettings.saveKeyLocally)
  const [showKey, setShowKey] = useState(false)
  const [savedNotice, setSavedNotice] = useState<string | null>(null)

  const [connState, setConnState] = useState<ConnectionCheckState>(
    byokReady ? 'saved-untested' : 'zero-key',
  )
  const [connDetail, setConnDetail] = useState<string | null>(null)

  const [configDraft, setConfigDraft] = useState(runtimeConfig)
  const [runtimeSaved, setRuntimeSaved] = useState(false)
  const [confirmResetOpen, setConfirmResetOpen] = useState(false)
  const [webglFailed, setWebglFailed] = useState(false)
  const [shieldWebglFailed, setShieldWebglFailed] = useState(false)

  // Keep form fields synchronized with shared store (e.g., changes from Playground or Clear Data).
  useEffect(() => {
    setProviderId(llmSettings.providerId)
    setBaseUrl(llmSettings.baseUrl)
    setModel(llmSettings.model)
    setApiKey(llmSettings.apiKey)
    setSaveKeyLocally(llmSettings.saveKeyLocally)
  }, [llmSettings])

  const selectedPreset =
    LLM_PROVIDER_PRESETS.find((p) => p.id === providerId) ?? LLM_PROVIDER_PRESETS[0]
  const regionWarning = detectOtariRegionMismatch(apiKey, baseUrl)

  const effectiveConnState: ConnectionCheckState =
    connState === 'testing' || connState === 'reachable' || connState === 'error'
      ? connState
      : byokReady || apiKey.trim().length > 0
        ? 'saved-untested'
        : 'zero-key'

  const handleSelectProvider = (nextId: LlmProviderPreset['id']) => {
    setProviderId(nextId)
    const preset = LLM_PROVIDER_PRESETS.find((p) => p.id === nextId)
    if (preset && nextId !== 'custom') {
      setBaseUrl(preset.baseUrl)
      setModel(preset.defaultModel)
    }
    setConnState(apiKey.trim() ? 'saved-untested' : 'zero-key')
    setConnDetail(null)
    setSavedNotice(null)
  }

  const handleSaveLlm = (event: FormEvent) => {
    event.preventDefault()
    updateLlmSettings({
      enabled: Boolean(apiKey.trim()),
      providerId,
      baseUrl: baseUrl.trim(),
      model: model.trim(),
      apiKey: apiKey.trim(),
      saveKeyLocally,
    })
    setConnState(apiKey.trim() ? 'saved-untested' : 'zero-key')
    setConnDetail(
      apiKey.trim()
        ? 'Configuration saved. Click "Test Connection" to check endpoint reachability — saving a key does not verify it automatically.'
        : 'Operating in zero-key mode.',
    )
    setSavedNotice(
      saveKeyLocally
        ? 'Configuration saved to browser localStorage (origin-scoped).'
        : 'Configuration saved in session memory only (cleared when tab closes).',
    )
    window.setTimeout(() => setSavedNotice(null), 3500)
  }

  const handleResetForm = () => {
    setProviderId(llmSettings.providerId)
    setBaseUrl(llmSettings.baseUrl)
    setModel(llmSettings.model)
    setApiKey(llmSettings.apiKey)
    setSaveKeyLocally(llmSettings.saveKeyLocally)
    setConnState(byokReady ? 'saved-untested' : 'zero-key')
    setConnDetail(null)
  }

  const handleTestConnection = async () => {
    const cleanUrl = baseUrl.trim().replace(/\/$/, '')
    const cleanKey = apiKey.trim()
    if (!cleanUrl || !/^https?:\/\//i.test(cleanUrl)) {
      setConnState('error')
      setConnDetail('Enter a valid HTTPS (or loopback HTTP) Router Base URL before testing.')
      return
    }
    if (!cleanKey) {
      setConnState('error')
      setConnDetail('Enter an API key first to test authenticated endpoint reachability.')
      return
    }

    setConnState('testing')
    setConnDetail(`Probing ${cleanUrl}/models…`)
    const started = performance.now()
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 10000)

    try {
      const resp = await fetch(`${cleanUrl}/models`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${cleanKey}` },
        credentials: 'omit',
        signal: controller.signal,
      })
      const ms = Math.round(performance.now() - started)
      if (resp.ok) {
        setConnState('reachable')
        setConnDetail(`Endpoint responded HTTP ${resp.status} in ${ms}ms. Actual tool-calling model acceptance still runs in Playground.`)
      } else {
        setConnState('error')
        setConnDetail(`Provider responded HTTP ${resp.status} (${resp.statusText || 'Error'}) in ${ms}ms. Check key, region, or endpoint.`)
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err)
      setConnState('error')
      setConnDetail(
        `Request failed (${redactPotentialSecrets(raw, cleanKey)}). This may indicate CORS blocking, offline network, or an unreachable router URL.`,
      )
    } finally {
      window.clearTimeout(timer)
    }
  }

  const handleClearKey = () => {
    forgetLlmKey()
    setConnState('zero-key')
    setConnDetail(null)
    setSavedNotice('API key removed from memory, local storage, and runtime slots.')
  }

  const handleSaveRuntime = (event: FormEvent) => {
    event.preventDefault()
    // Mandatory protections remain strictly enforced regardless of form edits.
    updateRuntimeConfig({
      ...configDraft,
      strictConsentPerCall: true,
      enforcePrivateContextDenyByDefault: true,
    })
    setRuntimeSaved(true)
    window.setTimeout(() => setRuntimeSaved(false), 3000)
  }

  const handleExportSafeConfig = () => {
    const safePayload = {
      exportedAt: new Date().toISOString(),
      note: 'Sanitized AgentHub AI settings export. API keys are NEVER included.',
      themeMode,
      provider: {
        id: llmSettings.providerId,
        baseUrl: llmSettings.baseUrl,
        model: llmSettings.model,
        hasKeyConfigured: byokReady,
        saveKeyLocally: llmSettings.saveKeyLocally,
      },
      runtimeConfig,
      storageCounts: {
        registeredNetworks: agents.length,
        activityLogs: logs.length,
        confirmedPeers: confirmedPeers.length,
      },
    }
    const blob = new Blob([JSON.stringify(safePayload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `agenthub-settings-safe-${Date.now()}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const tabs: Array<{ id: SettingsTab; label: string; icon: typeof KeyRound }> = [
    { id: 'providers', label: 'AI Providers', icon: KeyRound },
    { id: 'runtime', label: 'Runtime Config', icon: Cpu },
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'security', label: 'Security & Privacy', icon: ShieldCheck },
    { id: 'storage', label: 'Local Storage', icon: Database },
    { id: 'about', label: 'About', icon: Info },
  ]

  const featuredProviderIds: Array<LlmProviderPreset['id']> = [
    'otari-us',
    'gemini',
    'openrouter',
    'openai',
    'custom',
  ]

  return (
    <div className="space-y-6">
      {/* 1. Premium Compact Header + 3D Configuration Illustration */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-white via-blue-50/45 to-violet-50/55 p-6 shadow-xs dark:border-slate-700/80 dark:from-[#0f172a] dark:via-[#111d38] dark:to-[#1d1838]">
        <div
          aria-hidden="true"
          className="validator-grid-bg pointer-events-none absolute inset-0 opacity-65"
        />
        <div className="relative grid items-center gap-6 md:grid-cols-12">
          <div className="md:col-span-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/80 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Official Runtime Ready
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  byokReady
                    ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-200/70 dark:bg-blue-500/15 dark:text-sky-300 dark:ring-blue-500/30'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {byokReady ? `BYOK saved (${llmSettings.providerId})` : 'Zero-key mode'}
              </span>
              {savedNotice && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200">
                  <CheckCircle2 className="h-3 w-3" />
                  Saved
                </span>
              )}
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Settings &amp; Control Centre
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Configure optional BYOK model providers, inspect official browser runtime guardrails, customize workspace appearance, and manage browser-local storage.
            </p>
          </div>

          <div className="flex h-40 items-center justify-center md:col-span-4 md:h-44">
            {webglFailed ? (
              <ConfigFallback />
            ) : (
              <Suspense fallback={<ConfigFallback />}>
                <ConfigNodes3D
                  byokReady={byokReady}
                  onWebGLError={() => setWebglFailed(true)}
                />
              </Suspense>
            )}
          </div>
        </div>
      </section>

      {/* 2. Section Navigation Tabs */}
      <nav
        aria-label="Settings sections"
        className="custom-scrollbar flex gap-1.5 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]"
      >
        {tabs.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              aria-current={active ? 'page' : undefined}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                active
                  ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          )
        })}
      </nav>

      {/* 3. AI Providers Tab */}
      {activeTab === 'providers' && (
        <div className="animate-msg-in space-y-5">
          {/* Quick Provider Cards */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {/* Zero-Key Mode Card */}
            <button
              type="button"
              onClick={() => {
                if (byokReady) handleClearKey()
                setApiKey('')
                setConnState('zero-key')
                setConnDetail('Zero-key mode active: discovery, validation, registry, and all 7 deterministic tools work without a key.')
              }}
              className={`group rounded-2xl border p-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 ${
                !byokReady && !apiKey.trim()
                  ? 'border-emerald-500 bg-emerald-50/55 ring-2 ring-emerald-500/20 dark:border-emerald-400 dark:bg-emerald-500/10'
                  : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700/80 dark:bg-[#1e293b]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                  <Globe className="h-4 w-4" />
                </span>
                {!byokReady && !apiKey.trim() && (
                  <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[9px] font-bold text-white">
                    ACTIVE
                  </span>
                )}
              </div>
              <p className="mt-2.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                Zero-Key Mode
              </p>
              <p className="mt-0.5 line-clamp-2 text-[10px] text-slate-500 dark:text-slate-400">
                All deterministic tools run with no API key.
              </p>
            </button>

            {featuredProviderIds.map((pid) => {
              const preset = LLM_PROVIDER_PRESETS.find((p) => p.id === pid)!
              const selected = providerId === pid && (Boolean(apiKey.trim()) || byokReady)
              const Icon = pid === 'gemini' ? Sparkles : pid === 'custom' ? Server : KeyRound
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => handleSelectProvider(pid)}
                  className={`group rounded-2xl border p-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 ${
                    selected
                      ? 'border-blue-500 bg-blue-50/55 ring-2 ring-blue-500/20 dark:border-blue-400 dark:bg-blue-500/10'
                      : providerId === pid
                        ? 'border-violet-300 bg-violet-50/35 dark:border-violet-500/50 dark:bg-violet-500/10'
                        : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700/80 dark:bg-[#1e293b]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-sky-400">
                      <Icon className="h-4 w-4" />
                    </span>
                    {selected && (
                      <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[9px] font-bold text-white">
                        SELECTED
                      </span>
                    )}
                  </div>
                  <p className="mt-2.5 truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {preset.name.replace('Hosted ', '').replace('Google AI Studio (', '').replace(')', '')}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[10px] text-slate-500 dark:text-slate-400">
                    {preset.keyPrefixHint}
                  </p>
                </button>
              )
            })}
          </div>

          {/* Connection Flow Visualization */}
          <ConnectionFlowViz
            state={effectiveConnState}
            providerLabel={selectedPreset.name}
            baseUrl={baseUrl}
            detailMessage={connDetail}
          />

          {/* API Configuration Form */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-700/80 dark:bg-[#1e293b]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Provider &amp; API Configuration
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Keys are sent <strong>only</strong> to your selected router endpoint and never uploaded to AgentHub servers.
                </p>
              </div>
              {byokReady && (
                <button
                  type="button"
                  onClick={handleClearKey}
                  className="rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-500/35 dark:text-rose-400"
                >
                  Forget Key
                </button>
              )}
            </div>

            {regionWarning && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-500/35 dark:bg-rose-950/40 dark:text-rose-200">
                <strong>Region mismatch:</strong> {regionWarning}
              </div>
            )}

            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs leading-relaxed text-amber-900 dark:border-amber-500/35 dark:bg-amber-950/25 dark:text-amber-200">
              <div className="flex items-start gap-2">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  <strong>BYOK security notice:</strong> Use a low-spend key for browser demos. Any script running on the same origin can inspect browser storage.
                </span>
              </div>
            </div>

            <form onSubmit={handleSaveLlm} className="mt-5 space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label htmlFor="llm-provider" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    LLM Provider
                  </label>
                  <select
                    id="llm-provider"
                    value={providerId}
                    onChange={(e) => handleSelectProvider(e.target.value as LlmProviderPreset['id'])}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100"
                  >
                    {LLM_PROVIDER_PRESETS.map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.name}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {selectedPreset.note}
                  </p>
                </div>

                <div>
                  <label htmlFor="llm-model" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Model ID
                  </label>
                  <input
                    id="llm-model"
                    type="text"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder={selectedPreset.defaultModel || 'vendor/model-id'}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100"
                  />
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Choose a model supporting OpenAI-compatible tool calls.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label htmlFor="llm-base-url" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Router Base URL
                  </label>
                  <input
                    id="llm-base-url"
                    type="url"
                    value={baseUrl}
                    onChange={(e) => setBaseUrl(e.target.value)}
                    placeholder="https://api.otari.ai/api/v1"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label htmlFor="llm-api-key" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    API Key (Optional)
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="llm-api-key"
                      data-agent-check="key"
                      type={showKey ? 'text' : 'password'}
                      autoComplete="off"
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder={`Paste key (${selectedPreset.keyPrefixHint})`}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-10 pl-3.5 font-mono text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((v) => !v)}
                      aria-label={showKey ? 'Hide API key' : 'Show API key'}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                    >
                      {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={saveKeyLocally}
                  onChange={(e) => setSaveKeyLocally(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>
                  Remember this API key in origin-scoped{' '}
                  <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] dark:bg-slate-800">
                    localStorage
                  </code>{' '}
                  (unchecked keeps the key in memory for this tab only).
                </span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-3">
                  {savedNotice ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" />
                      {savedNotice}
                    </span>
                  ) : (
                    <a
                      href={selectedPreset.docsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-medium text-blue-600 hover:underline dark:text-sky-400"
                    >
                      Provider documentation
                    </a>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleResetForm}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Reset
                  </button>
                  <button
                    type="button"
                    disabled={connState === 'testing'}
                    onClick={() => void handleTestConnection()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-200 bg-cyan-50 px-3.5 py-2 text-xs font-semibold text-cyan-800 hover:bg-cyan-100 disabled:opacity-60 dark:border-cyan-500/40 dark:bg-cyan-500/15 dark:text-cyan-300"
                  >
                    {connState === 'testing' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Wifi className="h-3.5 w-3.5" />
                    )}
                    Test Connection
                  </button>
                  <button
                    type="submit"
                    data-agent-check="key-save"
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save LLM Settings
                  </button>
                </div>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* 4. Runtime Configuration Tab */}
      {activeTab === 'runtime' && (
        <div className="animate-msg-in space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Runtime Engine', value: '/runtime/index.js', sub: 'Apache 2.0 verbatim' },
              { label: 'Spec Profile', value: 'MVP Profile 0.3', sub: 'Official Agentic Web' },
              { label: 'Front Agent', value: 'task_coordinator', sub: '3 local agents · 7 tools' },
              { label: 'Active Mode', value: byokReady ? 'BYOK' : 'Zero-Key', sub: byokReady ? llmSettings.providerId : 'Deterministic tools' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]"
              >
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{item.label}</p>
                <p className="mt-1 font-mono text-sm font-bold text-slate-900 dark:text-white">{item.value}</p>
                <p className="mt-0.5 text-[10px] text-slate-400">{item.sub}</p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]">
            <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
              Published Network Architecture
            </h2>
            <ArchitectureDiagram />
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-700/80 dark:bg-[#1e293b]">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Runtime Guardrail Defaults
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Defaults mirror the official patched nsdeploy browser runtime limits (MVP Profile 0.3 §3.1 &amp; §5).
            </p>

            <form onSubmit={handleSaveRuntime} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  { key: 'maxCompositionDepth', label: 'Max Composition Depth', min: 1, max: 10 },
                  { key: 'maxPartnerCallsPerTurn', label: 'Max Peer Calls / Turn', min: 1, max: 12 },
                  { key: 'maxAgentCallsPerTurn', label: 'Max Agent Calls / Turn', min: 1, max: 50 },
                  { key: 'deadlineSeconds', label: 'Turn Deadline (seconds)', min: 15, max: 300 },
                  { key: 'defaultMaxSteps', label: 'Default Agent Max Steps', min: 1, max: 30 },
                ].map((field) => (
                  <div key={field.key}>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {field.label}
                    </label>
                    <input
                      type="number"
                      min={field.min}
                      max={field.max}
                      value={configDraft[field.key as keyof typeof configDraft] as number}
                      onChange={(e) =>
                        setConfigDraft({ ...configDraft, [field.key]: Number(e.target.value) })
                      }
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100"
                    />
                  </div>
                ))}
              </div>

              {/* Mandatory locked security policies (cannot be disabled) */}
              <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 text-xs text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/25 dark:text-emerald-200">
                <div className="flex items-center gap-2">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    <strong>Mandatory:</strong> Explicit user consent is always required before contacting third-party peers or running irreversible actions (`register_agent`).
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    <strong>Mandatory:</strong> Deny-by-default <code className="font-mono">sly_data</code> boundary protection cannot be disabled.
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setConfigDraft(DEFAULT_RUNTIME_CONFIG)}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  Restore official defaults
                </button>
                <div className="flex items-center gap-3">
                  {runtimeSaved && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" />
                      Saved
                    </span>
                  )}
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    Save Runtime Policy
                  </button>
                </div>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* 5. Appearance Tab */}
      {activeTab === 'appearance' && (
        <section className="animate-msg-in rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-700/80 dark:bg-[#1e293b]">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Workspace Appearance
          </h2>
          <p className="mt-0.5 mb-5 text-xs text-slate-500 dark:text-slate-400">
            Applied globally across all pages and persisted in <code className="font-mono">localStorage</code>.
          </p>
          <AppearancePreviews />
        </section>
      )}

      {/* 6. Security & Privacy Tab */}
      {activeTab === 'security' && (
        <div className="animate-msg-in grid gap-5 lg:grid-cols-12">
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-gradient-to-br from-white via-emerald-50/40 to-blue-50/40 p-5 shadow-xs lg:col-span-5 dark:border-slate-700/80 dark:from-[#0f172a] dark:via-[#0d2224] dark:to-[#101c34]">
            <div className="h-52 w-full">
              {shieldWebglFailed ? (
                <div className="flex h-full items-center justify-center">
                  <ShieldCheck className="h-20 w-20 text-emerald-500" />
                </div>
              ) : (
                <Suspense
                  fallback={
                    <div className="flex h-full items-center justify-center">
                      <ShieldCheck className="h-20 w-20 text-emerald-500" />
                    </div>
                  }
                >
                  <SecurityShield3D
                    state="pass"
                    onWebGLError={() => setShieldWebglFailed(true)}
                  />
                </Suspense>
              )}
            </div>
            <p className="mt-2 text-center text-xs font-semibold text-slate-900 dark:text-slate-100">
              Client-Side Security Architecture
            </p>
            <p className="mt-1 text-center text-[11px] text-slate-500 dark:text-slate-400">
              No AgentHub backend holds your keys or agent state.
            </p>
          </div>

          <div className="space-y-3 lg:col-span-7">
            {[
              {
                title: 'BYOK Credential Handling',
                body: 'API keys stay in memory by default and are persisted only if you opt into localStorage. Keys are sent solely to your configured LLM router — never to external agent peers or activity logs.',
              },
              {
                title: 'Explicit Consent Gates',
                body: 'MVP Profile 0.3 §3.2 requires your approval before loading any external peer manifest or executing state-changing actions like register_agent.',
              },
              {
                title: 'Private Context Isolation',
                body: 'sly_data is denied by default across agent-site boundaries so private runtime context never leaks to external networks.',
              },
              {
                title: 'External Network Trust Limitations',
                body: 'Structural schema validation does NOT guarantee an external agent is honest, secure, or immune to prompt injection. Only approve trusted origins.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]"
              >
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </h3>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 7. Local Storage Tab */}
      {activeTab === 'storage' && (
        <div className="animate-msg-in space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Registry Entries', value: agents.length, sub: 'Seed + user-registered' },
              { label: 'Activity Logs', value: logs.length, sub: 'Stored in localStorage' },
              { label: 'Confirmed Peers', value: confirmedPeers.length, sub: 'Session approvals' },
              { label: 'Key Storage', value: llmSettings.saveKeyLocally ? 'localStorage' : 'In-Memory', sub: byokReady ? 'Key present' : 'Zero-key mode' },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]"
              >
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{s.label}</p>
                <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white">{s.value}</p>
                <p className="mt-0.5 text-[10px] text-slate-400">{s.sub}</p>
              </div>
            ))}
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Export Sanitized Configuration
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Downloads provider metadata, theme mode, runtime guardrails, and storage counts. API keys are <strong>never</strong> included.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportSafeConfig}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
              >
                <Download className="h-4 w-4" />
                Export JSON
              </button>
            </div>
          </section>

          <section className="rounded-2xl border border-rose-200 bg-white p-5 shadow-xs dark:border-rose-500/35 dark:bg-[#1e293b]">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-base font-semibold text-rose-800 dark:text-rose-300">
                  Clear Local Application Data
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                  Removes all user-registered networks, logs, saved LLM settings, and runtime preferences from this browser&apos;s <code className="font-mono">localStorage</code> and restores initial defaults.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-rose-700"
              >
                <Trash2 className="h-4 w-4" />
                Clear Local Data
              </button>
            </div>
          </section>
        </div>
      )}

      {/* 8. About Tab */}
      {activeTab === 'about' && (
        <div className="animate-msg-in">
          <SettingsAboutSection />
        </div>
      )}

      <ConfirmDialog
        open={confirmResetOpen}
        title="Clear all local AgentHub data?"
        description="This deletes your saved LLM settings (including any locally stored API key), custom registered networks, and activity logs from this browser."
        confirmLabel="Clear Everything"
        destructive
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          clearAllData()
          setApiKey('')
          setSaveKeyLocally(false)
          setConnState('zero-key')
          setConnDetail(null)
          setConfirmResetOpen(false)
          setSavedNotice('All local application data cleared and defaults restored.')
        }}
      />
    </div>
  )
}
