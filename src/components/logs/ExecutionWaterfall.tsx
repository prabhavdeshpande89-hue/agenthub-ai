import { ChevronDown, ChevronRight, GitCommitHorizontal } from 'lucide-react'
import { useMemo, useState } from 'react'
import { classifyWaterfallRole } from '../../services/logsAnalytics'
import type { ActivityLogEntry } from '../../types/agentic'

interface ExecutionWaterfallProps {
  logs: ActivityLogEntry[]
  onSelect: (entry: ActivityLogEntry) => void
}

export function ExecutionWaterfall({ logs, onSelect }: ExecutionWaterfallProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const items = useMemo(() => {
    const timed = logs.slice(0, 14).reverse()
    const maxDur = Math.max(
      1,
      ...timed.map((e) => (typeof e.durationMs === 'number' && e.durationMs > 0 ? e.durationMs : 1)),
    )
    return timed.map((entry, idx) => {
      const role = classifyWaterfallRole(entry)
      const hasDuration = typeof entry.durationMs === 'number' && entry.durationMs > 0
      const widthPct = hasDuration ? Math.max(8, Math.round((entry.durationMs! / maxDur) * 100)) : 6
      return { entry, role, hasDuration, widthPct, idx }
    })
  }, [logs])

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitCommitHorizontal className="h-4.5 w-4.5 text-violet-600 dark:text-violet-400" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Execution Waterfall Timeline
          </h2>
        </div>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          Duration-scaled bars from actual records (no invented spans)
        </span>
      </div>

      {items.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-400 dark:border-slate-700">
          No executions in the current filter.
        </div>
      ) : (
        <div className="mt-4 space-y-2">
          {items.map(({ entry, role, hasDuration, widthPct }) => {
            const isOpen = expandedId === entry.id
            const barColor =
              entry.status === 'error'
                ? '#f43f5e'
                : entry.status === 'warning'
                  ? '#f59e0b'
                  : role.color

            return (
              <div
                key={entry.id}
                className="rounded-xl border border-slate-100 bg-slate-50/60 transition hover:border-slate-200 dark:border-slate-700/70 dark:bg-slate-800/40 dark:hover:border-slate-600"
              >
                <div className="grid items-center gap-2 px-3 py-2 sm:grid-cols-12">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : entry.id)}
                    className="flex min-w-0 items-center gap-1.5 text-left sm:col-span-5"
                    style={{ paddingLeft: role.depth * 14 }}
                  >
                    {isOpen ? (
                      <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    )}
                    <span
                      className="rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase text-white"
                      style={{ backgroundColor: role.color }}
                    >
                      {role.label}
                    </span>
                    <span className="truncate text-xs font-medium text-slate-800 dark:text-slate-100">
                      {entry.agentName}
                    </span>
                  </button>

                  <div className="flex items-center gap-2 sm:col-span-5">
                    <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-200/70 dark:bg-slate-700/60">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          entry.status === 'pending' ? 'animate-pulse' : ''
                        }`}
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: barColor,
                          opacity: hasDuration ? 0.92 : 0.4,
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 font-mono text-[10px] text-slate-500 sm:col-span-2 dark:text-slate-400">
                    <span>{hasDuration ? `${entry.durationMs}ms` : 'n/a'}</span>
                    <button
                      type="button"
                      onClick={() => onSelect(entry)}
                      className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-sans text-[10px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                    >
                      Inspect
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="animate-msg-in border-t border-slate-200/70 px-3 py-2 text-[11px] text-slate-600 dark:border-slate-700/70 dark:text-slate-300">
                    <p className="font-medium text-slate-800 dark:text-slate-100">{entry.action}</p>
                    {entry.details && <p className="mt-0.5 leading-relaxed">{entry.details}</p>}
                    <p className="mt-1 font-mono text-[10px] text-slate-400">
                      {new Date(entry.timestamp).toLocaleString()} · status: {entry.status} · source:{' '}
                      {entry.isDemoData ? 'demo' : 'real'}
                    </p>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
