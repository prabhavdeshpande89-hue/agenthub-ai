import { getLlmConfigSignature, isByokReady } from './llmConfigStore'
import { diagnoseLocalRuntimeFailure } from './runtimeDiagnostics'
import { buildSessionKey } from './sessionController'
import type { ManagedSessionLike } from './sessionController'
import type {
  AgentNetworkDocument,
  LlmSettings,
  RegisteredAgent,
  RuntimeConfig,
} from '../types/agentic'
import type {
  OfficialRuntimeModule,
  RuntimeActionCatalogEntry,
  RuntimeActionConfirmItem,
  RuntimeConsentInfo,
  RuntimeEngine,
  RuntimeTraceEvent,
} from '../types/runtime'

export type RuntimeIntegrationStatus = 'idle' | 'loading' | 'ready' | 'error'
export type RuntimeCompileState = 'idle' | 'booting' | 'ready' | 'error'
export { diagnoseLocalRuntimeFailure }

export interface RuntimeExecutionResult {
  ok: boolean
  status: 'completed' | 'cancelled' | 'error' | 'no-key'
  text: string
  durationMs: number
  mode: 'llm-runtime' | 'deterministic-action'
  turnId?: string
  error?: string
}

export interface RuntimeHooks {
  onConsent: (info: RuntimeConsentInfo) => Promise<'allow' | 'always' | 'decline'>
  onActionConfirm: (items: RuntimeActionConfirmItem[]) => Promise<boolean>
  onTraceEvent?: (event: RuntimeTraceEvent) => void
  onAnswerDelta?: (delta: string) => void
}

let cachedRuntimeModule: OfficialRuntimeModule | null = null

export function redactPotentialSecrets(value: string, activeKey?: string): string {
  let out = value
  if (activeKey && activeKey.trim().length >= 8) {
    out = out.split(activeKey.trim()).join('<redacted-key>')
  }
  out = out
    .replace(/\b(sk-ant-|sk-or-|sk-proj-|sk-|otk_|AIza|gsk_|hf_|gh[pousr]_)[A-Za-z0-9_-]{8,}\b/g, '$1<redacted>')
    .replace(/Bearer\s+[A-Za-z0-9._-]{16,}/gi, 'Bearer <redacted>')
  return out
}

/**
 * Loads the official patched nsdeploy runtime verbatim from /runtime/index.js
 * using native browser ESM import (excluded from Vite bundling).
 */
export async function loadOfficialRuntime(): Promise<OfficialRuntimeModule> {
  if (cachedRuntimeModule) return cachedRuntimeModule
  const runtimeUrl = new URL('/runtime/index.js', window.location.origin).href
  let mod: OfficialRuntimeModule
  try {
    mod = (await import(/* @vite-ignore */ runtimeUrl)) as OfficialRuntimeModule
  } catch (err) {
    const baseMsg = err instanceof Error ? err.message : String(err)
    const diagnosed = await diagnoseLocalRuntimeFailure(window.location.origin, baseMsg)
    throw new Error(`Failed to import ${runtimeUrl}: ${diagnosed}`)
  }
  if (!mod || typeof mod.Engine !== 'function' || typeof mod.TraceBus !== 'function') {
    throw new Error('Official runtime at /runtime/index.js did not export Engine and TraceBus.')
  }
  cachedRuntimeModule = mod
  return mod
}

export function deriveOriginBase(networkOrManifestUrl: string): string {
  const trimmed = networkOrManifestUrl.trim().replace(/[#?].*$/, '')
  const parsed = new URL(trimmed)
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('Target URL must use https:// (or http:// for loopback dev testing).')
  }
  if (parsed.pathname.endsWith('/agent-manifest.json')) {
    return `${parsed.origin}${parsed.pathname.slice(0, -'/agent-manifest.json'.length)}`.replace(/\/$/, '')
  }
  if (parsed.pathname.endsWith('/') || parsed.pathname === '' || parsed.pathname.endsWith('.html')) {
    const dir = parsed.pathname.endsWith('.html')
      ? parsed.pathname.slice(0, parsed.pathname.lastIndexOf('/'))
      : parsed.pathname.replace(/\/$/, '')
    return `${parsed.origin}${dir}`.replace(/\/$/, '')
  }
  const segs = parsed.pathname.split('/').filter(Boolean)
  const last = segs[segs.length - 1]
  if (last && !last.includes('.')) {
    const parent = segs.slice(0, -1)
    return `${parsed.origin}${parent.length ? '/' + parent.join('/') : ''}`.replace(/\/$/, '')
  }
  return `${parsed.origin}${parsed.pathname.slice(0, parsed.pathname.lastIndexOf('/'))}`.replace(/\/$/, '')
}

export interface AgentRuntimeSession extends ManagedSessionLike {
  readonly engine: RuntimeEngine
  readonly targetId: string
  readonly originBase: string
  readonly networkName: string
  readonly frontMan: string
  readonly isExternalPeer: boolean
  readonly configSignature: string
  readonly sessionKey: string
  readonly hasByokKey: boolean
  readonly actionsCatalog: RuntimeActionCatalogEntry[]
  readonly validationWarnings: string[]
  isDisposed(): boolean
  runTurn(prompt: string): Promise<RuntimeExecutionResult>
  runDeterministicAction(
    actionName: string,
    args: Record<string, unknown>,
  ): Promise<{ ok: boolean; status: string; result?: unknown; error?: string; durationMs: number }>
  reset(): void
  dispose(): void
}

/**
 * Creates and compiles a live official runtime Engine session for either:
 * - AgentHub AI itself (window.location.origin), or
 * - An explicitly approved external Open Agentic Web peer (fetch-and-run-locally).
 *
 * Keys are passed strictly to the Engine's LLM router client and NEVER to peers.
 */
export async function createRuntimeSession(params: {
  targetId?: string
  originBase: string
  isExternalPeer: boolean
  llmSettings: LlmSettings
  runtimeConfig: RuntimeConfig
  hooks: RuntimeHooks
}): Promise<AgentRuntimeSession> {
  const { originBase, isExternalPeer, llmSettings, hooks } = params
  const targetId = params.targetId || originBase
  const runtime = await loadOfficialRuntime()
  const trace = new runtime.TraceBus()

  let disposed = false

  const traceListener = (ev: CustomEvent<RuntimeTraceEvent>) => {
    if (disposed) return
    hooks.onTraceEvent?.(ev.detail)
  }
  trace.addEventListener('event', traceListener)

  const hasKey = isByokReady(llmSettings)
  const configSignature = getLlmConfigSignature(llmSettings)
  const sandboxWorkerUrl = new URL('/runtime/sandbox-worker.js', window.location.origin).href

  const engine = new runtime.Engine({
    originUrl: originBase,
    trace,
    sandboxWorkerUrl,
    byokKey: hasKey ? llmSettings.apiKey.trim() : '',
    routerOverride: hasKey ? llmSettings.baseUrl.trim() : '',
    modelOverride: hasKey ? llmSettings.model.trim() : '',
  })

  engine.onConsent = hooks.onConsent
  engine.onActionConfirm = hooks.onActionConfirm
  if (hooks.onAnswerDelta) {
    engine.onAnswerDelta = hooks.onAnswerDelta
  }

  let loaded
  try {
    loaded = await engine.loadTop()
  } catch (err) {
    disposed = true
    trace.removeEventListener('event', traceListener)
    const rawMsg = redactPotentialSecrets(
      err instanceof Error ? err.message : String(err),
      llmSettings.apiKey,
    )
    if (!isExternalPeer) {
      const diagnosed = await diagnoseLocalRuntimeFailure(originBase, rawMsg)
      throw new Error(diagnosed)
    }
    throw new Error(
      `${rawMsg} (target: ${originBase}/agent-manifest.json — verify HTTPS, CORS Access-Control-Allow-Origin: *, and peer availability)`,
    )
  }

  const scope = { base: engine.top!.base, network: loaded.network.name }
  const actionsCatalog = engine.actions.catalog(scope)
  const sessionKey = buildSessionKey(targetId, engine.top!.base, configSignature)

  return {
    engine,
    targetId,
    originBase: engine.top!.base,
    networkName: loaded.network.name,
    frontMan: loaded.network.findFrontMan(),
    isExternalPeer,
    configSignature,
    sessionKey,
    hasByokKey: hasKey && Boolean(engine.byokKey && engine.byokKey !== 'demo'),
    actionsCatalog,
    validationWarnings: loaded.validation.warnings ?? [],

    isDisposed() {
      return disposed
    },

    async runTurn(prompt: string): Promise<RuntimeExecutionResult> {
      const started = performance.now()
      if (disposed) {
        return {
          ok: false,
          status: 'cancelled',
          text: 'Runtime session was cancelled or closed.',
          durationMs: 0,
          mode: 'llm-runtime',
        }
      }
      if (!engine.mockLLM && !engine.publisherFundedLLM && (!engine.byokKey || engine.byokKey === 'demo')) {
        return {
          ok: false,
          status: 'no-key',
          text: 'An LLM API key is required for natural-language multi-agent turns. Add your key in Settings (or inline AI model settings), or run the Deterministic Zero-Key Actions below without a key.',
          durationMs: Math.round(performance.now() - started),
          mode: 'llm-runtime',
        }
      }
      try {
        const res = await engine.runTurn(prompt)
        if (disposed) {
          return {
            ok: false,
            status: 'cancelled',
            text: 'Execution cancelled before result was displayed.',
            durationMs: Math.round(performance.now() - started),
            mode: 'llm-runtime',
          }
        }
        return {
          ok: true,
          status: 'completed',
          text: res.text || '(Agent completed without text output.)',
          durationMs: Math.round(performance.now() - started),
          mode: 'llm-runtime',
          turnId: res.turnId,
        }
      } catch (err) {
        const message = redactPotentialSecrets(
          err instanceof Error ? err.message : String(err),
          llmSettings.apiKey,
        )
        return {
          ok: false,
          status: 'error',
          text: `Runtime execution failed: ${message}`,
          error: message,
          durationMs: Math.round(performance.now() - started),
          mode: 'llm-runtime',
        }
      }
    },

    async runDeterministicAction(actionName: string, args: Record<string, unknown>) {
      const started = performance.now()
      const currentScope = { base: engine.top!.base, network: loaded.network.name }
      const entry = engine.actions.catalog(currentScope).find((item) => item.name === actionName)
      if (!entry) {
        return {
          ok: false,
          status: 'error',
          error: `Action "${actionName}" is not registered on ${currentScope.network}.`,
          durationMs: Math.round(performance.now() - started),
        }
      }
      try {
        const plan = engine.actions.prepare({
          kind: 'action',
          action: entry.ref,
          arguments: args,
        })
        const invocationId =
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `det-${Date.now()}`
        const receipts = await engine.actions.execute(
          plan,
          async (items) => {
            if (items.every((item) => item.effect === 'read')) return true
            return hooks.onActionConfirm(items)
          },
          invocationId,
        )
        if (!receipts) {
          return {
            ok: false,
            status: 'cancelled',
            error: 'Visitor declined confirmation; action did not run.',
            durationMs: Math.round(performance.now() - started),
          }
        }
        const first = receipts[0]
        if (first.status !== 'succeeded') {
          return {
            ok: false,
            status: first.status,
            error: first.error || `Action finished with status "${first.status}".`,
            durationMs: Math.round(performance.now() - started),
          }
        }
        return {
          ok: true,
          status: 'succeeded',
          result: first.result,
          durationMs: Math.round(performance.now() - started),
        }
      } catch (err) {
        return {
          ok: false,
          status: 'error',
          error: redactPotentialSecrets(err instanceof Error ? err.message : String(err), llmSettings.apiKey),
          durationMs: Math.round(performance.now() - started),
        }
      }
    },

    reset() {
      engine.resetHistory()
    },

    dispose() {
      disposed = true
      trace.removeEventListener('event', traceListener)
      engine.resetHistory()
    },
  }
}

export interface AgentRuntimeService {
  readonly status: 'official-runtime'
  readonly runtimeSource: string
  loadNetwork(agent: RegisteredAgent): Promise<{ ok: boolean; network?: AgentNetworkDocument; error?: string }>
  createSession(params: {
    targetId?: string
    originBase: string
    isExternalPeer: boolean
    llmSettings: LlmSettings
    runtimeConfig: RuntimeConfig
    hooks: RuntimeHooks
  }): Promise<AgentRuntimeSession>
}

export const officialRuntimeService: AgentRuntimeService = {
  status: 'official-runtime',
  runtimeSource: 'public/runtime/index.js (verbatim agentic-web patched nsdeploy runtime, Apache 2.0)',

  async loadNetwork(agent) {
    if (agent.rawNetwork) {
      return { ok: true, network: agent.rawNetwork }
    }
    return { ok: false, error: 'Use createSession() to fetch, compile, and validate live via the official runtime.' }
  },

  createSession: createRuntimeSession,
}
