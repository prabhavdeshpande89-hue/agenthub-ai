import type { LlmSettings } from '../types/agentic'
import { DEFAULT_LLM_SETTINGS, storageService } from './storageService'

type Listener = (next: LlmSettings) => void

/**
 * Single source of truth for LLM/BYOK configuration across Settings, Header,
 * Playground, and the official browser runtime adapter.
 *
 * Security behavior:
 * - Lives in module-level JavaScript memory so internal SPA navigation and
 *   React StrictMode remounts NEVER lose an in-memory API key.
 * - Persists the API key to localStorage ONLY when saveKeyLocally === true.
 * - On full browser reload, restores only persisted fields (apiKey stays ""
 *   unless saveKeyLocally was explicitly enabled).
 * - Never logs, prints, or exposes keys outside the configured LLM provider.
 */
let currentSettings: LlmSettings = storageService.loadLlmSettings()
const listeners = new Set<Listener>()

function emit(): void {
  const snapshot = currentSettings
  for (const listener of listeners) {
    listener(snapshot)
  }
}

export function isByokReady(settings: Pick<LlmSettings, 'apiKey'>): boolean {
  const key = settings.apiKey.trim()
  return Boolean(key && key !== 'demo')
}

export function getLlmConfigSignature(settings: LlmSettings): string {
  const key = settings.apiKey.trim()
  // Never include raw key material in signatures; only presence + length + hash fingerprint.
  let hash = 0
  for (let i = 0; i < key.length; i += 1) {
    hash = ((hash << 5) - hash + key.charCodeAt(i)) | 0
  }
  return [
    settings.providerId,
    settings.baseUrl.trim().replace(/\/$/, ''),
    settings.model.trim(),
    key ? `1:${key.length}:${hash}` : '0',
  ].join('|')
}

export function detectOtariRegionMismatch(apiKey: string, baseUrl: string): string | null {
  const trimmedKey = apiKey.trim()
  const trimmedUrl = baseUrl.trim().toLowerCase()
  if (trimmedKey.startsWith('otk_v1_eu_') && trimmedUrl.includes('api.otari.ai') && !trimmedUrl.includes('eu.api.otari.ai')) {
    return 'This key looks like an EU Otari key (otk_v1_eu_), which requires https://eu.api.otari.ai/api/v1 (US gateway returns HTTP 421).'
  }
  return null
}

const KEY_PREFIX_PROVIDERS: ReadonlyArray<{
  prefix: string
  providerId: LlmSettings['providerId']
}> = [
  { prefix: 'otk_v1_eu_', providerId: 'otari-eu' },
  { prefix: 'otk_', providerId: 'otari-us' },
  { prefix: 'AIza', providerId: 'gemini' },
  { prefix: 'AQ.', providerId: 'gemini' },
  { prefix: 'gsk_', providerId: 'groq' },
  { prefix: 'sk-or-', providerId: 'openrouter' },
  { prefix: 'sk-proj-', providerId: 'openai' },
  { prefix: 'sk-svcacct-', providerId: 'openai' },
  { prefix: 'sk-ant-', providerId: 'anthropic' },
  { prefix: 'hf_', providerId: 'huggingface' },
]

/**
 * Mirrors public/runtime/ui.js prefix detection (longest prefix wins) so pasting
 * a recognized provider key auto-selects the matching OpenAI-compatible router.
 */
export function detectProviderPresetForKey(apiKey: string): LlmSettings['providerId'] | null {
  const trimmed = apiKey.trim()
  if (!trimmed) return null
  let bestId: LlmSettings['providerId'] | null = null
  let bestLen = 0
  for (const entry of KEY_PREFIX_PROVIDERS) {
    if (trimmed.startsWith(entry.prefix) && entry.prefix.length > bestLen) {
      bestId = entry.providerId
      bestLen = entry.prefix.length
    }
  }
  return bestId
}

export const llmConfigStore = {
  getSnapshot(): LlmSettings {
    return currentSettings
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },

  update(next: LlmSettings): LlmSettings {
    const normalized: LlmSettings = {
      ...next,
      baseUrl: next.baseUrl.trim(),
      model: next.model.trim(),
      apiKey: next.apiKey.trim(),
      enabled: isByokReady(next),
    }
    currentSettings = normalized
    storageService.saveLlmSettings(normalized)
    emit()
    return normalized
  },

  forgetKey(): LlmSettings {
    const cleared: LlmSettings = {
      ...currentSettings,
      enabled: false,
      apiKey: '',
      saveKeyLocally: false,
    }
    currentSettings = cleared
    storageService.saveLlmSettings(cleared)
    storageService.clearRuntimeByokKeys()
    emit()
    return cleared
  },

  reset(): LlmSettings {
    currentSettings = { ...DEFAULT_LLM_SETTINGS }
    emit()
    return currentSettings
  },

  /**
   * Re-reads from storage (used for tests or simulating a full browser reload).
   */
  reloadFromStorage(): LlmSettings {
    currentSettings = storageService.loadLlmSettings()
    emit()
    return currentSettings
  },
}
