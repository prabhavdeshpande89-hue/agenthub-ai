import {
  CheckCircle2,
  Cpu,
  Eye,
  EyeOff,
  KeyRound,
  Save,
  ShieldAlert,
  Trash2,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useAgentHub } from '../context/AgentHubContext'
import { DEFAULT_RUNTIME_CONFIG, LLM_PROVIDER_PRESETS } from '../data/seedData'
import { detectOtariRegionMismatch } from '../services/llmConfigStore'
import type { LlmProviderPreset } from '../types/agentic'

export function SettingsPage() {
  const { llmSettings, byokReady, runtimeConfig, updateLlmSettings, forgetLlmKey, updateRuntimeConfig, clearAllData } =
    useAgentHub()

  const [providerId, setProviderId] = useState<LlmProviderPreset['id']>(llmSettings.providerId)
  const [baseUrl, setBaseUrl] = useState(llmSettings.baseUrl)
  const [model, setModel] = useState(llmSettings.model)
  const [apiKey, setApiKey] = useState(llmSettings.apiKey)
  const [saveKeyLocally, setSaveKeyLocally] = useState(llmSettings.saveKeyLocally)
  const [showKey, setShowKey] = useState(false)
  const [savedNotice, setSavedNotice] = useState<string | null>(null)

  const [configDraft, setConfigDraft] = useState(runtimeConfig)
  const [runtimeSaved, setRuntimeSaved] = useState(false)
  const [confirmResetOpen, setConfirmResetOpen] = useState(false)

  // Keep form fields synchronized with shared store (e.g., changes from Playground or Clear Data).
  useEffect(() => {
    setProviderId(llmSettings.providerId)
    setBaseUrl(llmSettings.baseUrl)
    setModel(llmSettings.model)
    setApiKey(llmSettings.apiKey)
    setSaveKeyLocally(llmSettings.saveKeyLocally)
  }, [llmSettings])

  const selectedPreset = LLM_PROVIDER_PRESETS.find((p) => p.id === providerId) ?? LLM_PROVIDER_PRESETS[0]
  const regionWarning = detectOtariRegionMismatch(apiKey, baseUrl)

  const handleSelectProvider = (nextId: LlmProviderPreset['id']) => {
    setProviderId(nextId)
    const preset = LLM_PROVIDER_PRESETS.find((p) => p.id === nextId)
    if (preset && nextId !== 'custom') {
      setBaseUrl(preset.baseUrl)
      setModel(preset.defaultModel)
    }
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
    setSavedNotice(
      saveKeyLocally
        ? 'Configuration saved to browser localStorage (origin-scoped).'
        : 'Configuration saved in session memory only (cleared when tab closes).',
    )
    window.setTimeout(() => setSavedNotice(null), 3500)
  }

  const handleClearKey = () => {
    forgetLlmKey()
    setSavedNotice('API key removed from memory, local storage, and runtime slots.')
  }

  const handleSaveRuntime = (event: FormEvent) => {
    event.preventDefault()
    updateRuntimeConfig(configDraft)
    setRuntimeSaved(true)
    window.setTimeout(() => setRuntimeSaved(false), 3000)
  }

  return (
    <div className="space-y-6">
      {/* LLM BYOK Section */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 ring-1 ring-blue-100">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Optional LLM Provider (BYOK)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Discovery, Registry, and Validator work with zero key. Keys configured here are prepared for the official browser runtime and sent <strong>only</strong> to your selected router.
              </p>
            </div>
          </div>
          {byokReady && (
            <button
              type="button"
              onClick={handleClearKey}
              className="rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
            >
              Forget Key
            </button>
          )}
        </div>

        {regionWarning && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            <strong>Region mismatch:</strong> {regionWarning}
          </div>
        )}

        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs leading-relaxed text-amber-900">
          <div className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>Security notice:</strong> Keys are never hardcoded or uploaded to an AgentHub server. Any script running on the same origin can read browser storage, so use a key with a low spending limit and revoke it after hackathon demos.
            </span>
          </div>
        </div>

        <form onSubmit={handleSaveLlm} className="mt-5 space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="llm-provider" className="block text-xs font-semibold text-slate-700">
                LLM Provider
              </label>
              <select
                id="llm-provider"
                value={providerId}
                onChange={(e) => handleSelectProvider(e.target.value as LlmProviderPreset['id'])}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              >
                {LLM_PROVIDER_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-500">{selectedPreset.note}</p>
            </div>

            <div>
              <label htmlFor="llm-model" className="block text-xs font-semibold text-slate-700">
                Model ID
              </label>
              <input
                id="llm-model"
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder={selectedPreset.defaultModel || 'vendor/model-id'}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Choose a model that supports OpenAI-compatible tool calls.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="llm-base-url" className="block text-xs font-semibold text-slate-700">
                Router Base URL
              </label>
              <input
                id="llm-base-url"
                type="url"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="https://api.otari.ai/api/v1"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="llm-api-key" className="block text-xs font-semibold text-slate-700">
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
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-10 pl-3.5 font-mono text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  aria-label={showKey ? 'Hide API key' : 'Show API key'}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={saveKeyLocally}
              onChange={(e) => setSaveKeyLocally(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>
              Remember this API key in origin-scoped <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">localStorage</code> on this browser (unchecked keeps the key in memory for this tab only).
            </span>
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {savedNotice ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                {savedNotice}
              </span>
            ) : (
              <a
                href={selectedPreset.docsUrl}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-medium text-blue-600 hover:text-blue-700"
              >
                Provider documentation
              </a>
            )}
            <button
              type="submit"
              data-agent-check="key-save"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-blue-700"
            >
              <Save className="h-4 w-4" />
              Save LLM Settings
            </button>
          </div>
        </form>
      </section>

      {/* Runtime Configuration */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600 ring-1 ring-violet-100">
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Runtime Guardrail Defaults</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Defaults mirror the official patched nsdeploy browser runtime limits (MVP Profile 0.3 §3.1 &amp; §5).
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveRuntime} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Max Composition Depth</label>
              <input
                type="number"
                min={1}
                max={10}
                value={configDraft.maxCompositionDepth}
                onChange={(e) =>
                  setConfigDraft({ ...configDraft, maxCompositionDepth: Number(e.target.value) })
                }
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Max Peer Calls / Turn</label>
              <input
                type="number"
                min={1}
                max={12}
                value={configDraft.maxPartnerCallsPerTurn}
                onChange={(e) =>
                  setConfigDraft({ ...configDraft, maxPartnerCallsPerTurn: Number(e.target.value) })
                }
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Max Agent Calls / Turn</label>
              <input
                type="number"
                min={1}
                max={50}
                value={configDraft.maxAgentCallsPerTurn}
                onChange={(e) =>
                  setConfigDraft({ ...configDraft, maxAgentCallsPerTurn: Number(e.target.value) })
                }
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Turn Deadline (seconds)</label>
              <input
                type="number"
                min={15}
                max={300}
                value={configDraft.deadlineSeconds}
                onChange={(e) =>
                  setConfigDraft({ ...configDraft, deadlineSeconds: Number(e.target.value) })
                }
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Default Agent Max Steps</label>
              <input
                type="number"
                min={1}
                max={30}
                value={configDraft.defaultMaxSteps}
                onChange={(e) =>
                  setConfigDraft({ ...configDraft, defaultMaxSteps: Number(e.target.value) })
                }
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <label className="flex items-center gap-2.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={configDraft.strictConsentPerCall}
                onChange={(e) =>
                  setConfigDraft({ ...configDraft, strictConsentPerCall: e.target.checked })
                }
                className="rounded border-slate-300 text-blue-600"
              />
              Require explicit visitor consent before every third-party peer or MCP contact
            </label>
            <label className="flex items-center gap-2.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={configDraft.enforcePrivateContextDenyByDefault}
                onChange={(e) =>
                  setConfigDraft({
                    ...configDraft,
                    enforcePrivateContextDenyByDefault: e.target.checked,
                  })
                }
                className="rounded border-slate-300 text-blue-600"
              />
              Enforce deny-by-default <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">sly_data</code> across agent-site boundaries
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => setConfigDraft(DEFAULT_RUNTIME_CONFIG)}
              className="text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              Restore official defaults
            </button>
            <div className="flex items-center gap-3">
              {runtimeSaved && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  Saved
                </span>
              )}
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
              >
                Save Runtime Policy
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* Danger Zone */}
      <section className="rounded-2xl border border-rose-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-rose-800">Clear Local Application Data</h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Removes all user-registered networks, logs, saved LLM settings, and runtime preferences from this browser&apos;s <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">localStorage</code> and restores the initial seed catalog.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-rose-700"
          >
            <Trash2 className="h-4 w-4" />
            Clear Local Data
          </button>
        </div>
      </section>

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
          setConfirmResetOpen(false)
          setSavedNotice('All local application data cleared and defaults restored.')
        }}
      />
    </div>
  )
}
