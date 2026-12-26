import type {
  ActivityLogEntry,
  LlmSettings,
  RegisteredAgent,
  RuntimeConfig,
} from '../types/agentic'
import { DEFAULT_RUNTIME_CONFIG, SAMPLE_DEMO_LOGS, SEED_REGISTERED_AGENTS } from '../data/seedData'

const KEYS = {
  registry: 'agenthub.registry.v1',
  logs: 'agenthub.logs.v1',
  llmSettings: 'agenthub.llm_settings.v1',
  runtimeConfig: 'agenthub.runtime_config.v1',
} as const

export const DEFAULT_LLM_SETTINGS: LlmSettings = {
  enabled: false,
  providerId: 'otari-us',
  baseUrl: 'https://api.otari.ai/api/v1',
  model: 'alibaba/qwen3.8-flash',
  apiKey: '',
  saveKeyLocally: false,
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function syncSeedCatalogMetadata(entries: RegisteredAgent[]): RegisteredAgent[] {
  const seedById = new Map(SEED_REGISTERED_AGENTS.map((item) => [item.id, item]))
  let changed = false
  const next = entries.map((item) => {
    if (!item.isDemoData) return item
    const canonical = seedById.get(item.id)
    if (!canonical) return item
    if (item.id === 'seed-agent-atlas' && item.frontMan === 'agent_atlas' && canonical.frontMan === 'atlas_guide') {
      changed = true
      return { ...item, frontMan: canonical.frontMan }
    }
    return item
  })
  if (changed && typeof window !== 'undefined') {
    window.localStorage.setItem(KEYS.registry, JSON.stringify(next))
  }
  return next
}

export const storageService = {
  loadRegistry(): RegisteredAgent[] {
    if (typeof window === 'undefined') return SEED_REGISTERED_AGENTS
    const saved = safeParse<RegisteredAgent[] | null>(window.localStorage.getItem(KEYS.registry), null)
    if (!Array.isArray(saved) || saved.length === 0) return SEED_REGISTERED_AGENTS
    return syncSeedCatalogMetadata(saved)
  },

  saveRegistry(entries: RegisteredAgent[]): void {
    if (typeof window === 'undefined') return
    window.localStorage.setItem(KEYS.registry, JSON.stringify(entries))
  },

  loadLogs(): ActivityLogEntry[] {
    if (typeof window === 'undefined') return SAMPLE_DEMO_LOGS
    const saved = safeParse<ActivityLogEntry[] | null>(window.localStorage.getItem(KEYS.logs), null)
    if (!Array.isArray(saved) || saved.length === 0) return SAMPLE_DEMO_LOGS
    return saved
  },

  saveLogs(entries: ActivityLogEntry[]): void {
    if (typeof window === 'undefined') return
    window.localStorage.setItem(KEYS.logs, JSON.stringify(entries.slice(0, 200)))
  },

  loadLlmSettings(): LlmSettings {
    if (typeof window === 'undefined') return DEFAULT_LLM_SETTINGS
    const saved = safeParse<Partial<LlmSettings> | null>(window.localStorage.getItem(KEYS.llmSettings), null)
    if (!saved) return DEFAULT_LLM_SETTINGS
    return {
      ...DEFAULT_LLM_SETTINGS,
      ...saved,
      apiKey: saved.saveKeyLocally && typeof saved.apiKey === 'string' ? saved.apiKey : '',
    }
  },

  saveLlmSettings(settings: LlmSettings): void {
    if (typeof window === 'undefined') return
    const toPersist: LlmSettings = {
      ...settings,
      apiKey: settings.saveKeyLocally ? settings.apiKey : '',
    }
    window.localStorage.setItem(KEYS.llmSettings, JSON.stringify(toPersist))
  },

  loadRuntimeConfig(): RuntimeConfig {
    if (typeof window === 'undefined') return DEFAULT_RUNTIME_CONFIG
    const saved = safeParse<Partial<RuntimeConfig> | null>(window.localStorage.getItem(KEYS.runtimeConfig), null)
    if (!saved) return DEFAULT_RUNTIME_CONFIG
    return { ...DEFAULT_RUNTIME_CONFIG, ...saved }
  },

  saveRuntimeConfig(config: RuntimeConfig): void {
    if (typeof window === 'undefined') return
    window.localStorage.setItem(KEYS.runtimeConfig, JSON.stringify(config))
  },

  clearRuntimeByokKeys(): void {
    if (typeof window === 'undefined') return
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith('nsweb-byok-')) {
        window.localStorage.removeItem(key)
      }
    }
    try {
      for (const key of Object.keys(window.sessionStorage)) {
        if (key.startsWith('nsweb-byok-')) {
          window.sessionStorage.removeItem(key)
        }
      }
    } catch {
      // Ignore sessionStorage restrictions.
    }
    if (typeof document !== 'undefined') {
      document.cookie = 'nsweb_byok_profiles_v1=; Path=/; Max-Age=0; SameSite=Lax'
    }
  },

  clearAllLocalData(): void {
    if (typeof window === 'undefined') return
    Object.values(KEYS).forEach((key) => {
      window.localStorage.removeItem(key)
    })
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith('nsdeploy-link-v1::')) {
        window.localStorage.removeItem(key)
      }
    }
    storageService.clearRuntimeByokKeys()
  },
}
