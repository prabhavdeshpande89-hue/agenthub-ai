import { CheckCircle2, Cloud, Cpu, Globe, Loader2, ShieldAlert, XCircle } from 'lucide-react'

export type ConnectionCheckState = 'zero-key' | 'saved-untested' | 'testing' | 'reachable' | 'error'

interface ConnectionFlowVizProps {
  state: ConnectionCheckState
  providerLabel: string
  baseUrl: string
  detailMessage: string | null
}

export function ConnectionFlowViz({
  state,
  providerLabel,
  baseUrl,
  detailMessage,
}: ConnectionFlowVizProps) {
  const accent =
    state === 'reachable'
      ? '#10b981'
      : state === 'error'
        ? '#f43f5e'
        : state === 'testing'
          ? '#06b6d4'
          : state === 'saved-untested'
            ? '#f59e0b'
            : '#64748b'

  const statusMeta = {
    'zero-key': { label: 'Zero-key mode', icon: Globe, cls: 'text-slate-600 dark:text-slate-300' },
    'saved-untested': { label: 'Key saved · Not verified', icon: ShieldAlert, cls: 'text-amber-700 dark:text-amber-300' },
    testing: { label: 'Testing endpoint…', icon: Loader2, cls: 'text-cyan-700 dark:text-cyan-300' },
    reachable: { label: 'Endpoint reachable', icon: CheckCircle2, cls: 'text-emerald-700 dark:text-emerald-300' },
    error: { label: 'Connection check failed', icon: XCircle, cls: 'text-rose-700 dark:text-rose-300' },
  }[state]

  const StatusIcon = statusMeta.icon

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 topology-grid dark:border-slate-700/80 dark:bg-[#0b1120]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Credential &amp; Request Flow
        </span>
        <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${statusMeta.cls}`}>
          <StatusIcon className={`h-3.5 w-3.5 ${state === 'testing' ? 'animate-spin' : ''}`} />
          {statusMeta.label}
        </span>
      </div>

      {/* Browser -> Official Runtime -> Model Provider */}
      <div className="grid items-center gap-2 sm:grid-cols-[1fr_auto_1fr_auto_1fr]">
        {/* Node 1: Browser */}
        <div className="rounded-xl border border-blue-200 bg-white p-3 text-center shadow-xs dark:border-blue-500/35 dark:bg-slate-800/90">
          <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
            <Globe className="h-4 w-4" />
          </div>
          <p className="mt-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">Browser</p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">In-memory by default</p>
        </div>

        {/* Connector 1 */}
        <div className="hidden w-12 sm:block">
          <svg viewBox="0 0 60 16" className="h-4 w-full" aria-hidden="true">
            <line
              x1="0"
              y1="8"
              x2="60"
              y2="8"
              stroke={state === 'zero-key' ? '#94a3b8' : '#3b82f6'}
              strokeWidth="2"
              className={state === 'testing' ? 'animate-edge-flow' : state !== 'zero-key' ? 'animate-agent-flow' : undefined}
            />
          </svg>
        </div>

        {/* Node 2: Official Runtime */}
        <div className="rounded-xl border border-violet-200 bg-white p-3 text-center shadow-xs dark:border-violet-500/35 dark:bg-slate-800/90">
          <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400">
            <Cpu className="h-4 w-4" />
          </div>
          <p className="mt-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
            Official Runtime
          </p>
          <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400">/runtime/index.js</p>
        </div>

        {/* Connector 2 */}
        <div className="hidden w-12 sm:block">
          <svg viewBox="0 0 60 16" className="h-4 w-full" aria-hidden="true">
            <line
              x1="0"
              y1="8"
              x2="60"
              y2="8"
              stroke={accent}
              strokeWidth="2"
              className={state === 'testing' ? 'animate-edge-flow' : state === 'reachable' ? 'animate-agent-flow' : undefined}
              strokeDasharray={state === 'zero-key' ? '3 4' : undefined}
            />
          </svg>
        </div>

        {/* Node 3: Configured Provider */}
        <div
          className="rounded-xl border bg-white p-3 text-center shadow-xs transition-colors dark:bg-slate-800/90"
          style={{ borderColor: accent }}
        >
          <div
            className={`mx-auto flex h-8 w-8 items-center justify-center rounded-lg ${
              state === 'testing' ? 'animate-pulse' : ''
            }`}
            style={{ backgroundColor: `${accent}1f`, color: accent }}
          >
            <Cloud className="h-4 w-4" />
          </div>
          <p className="mt-1.5 truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
            {state === 'zero-key' ? 'No Provider Key' : providerLabel}
          </p>
          <p className="truncate font-mono text-[10px] text-slate-500 dark:text-slate-400">
            {baseUrl || 'Unconfigured'}
          </p>
        </div>
      </div>

      {detailMessage && (
        <p className="mt-3 rounded-lg border border-slate-200/80 bg-white/85 px-3 py-2 text-[11px] text-slate-700 dark:border-slate-700 dark:bg-slate-900/75 dark:text-slate-300">
          {detailMessage}
        </p>
      )}
    </div>
  )
}
