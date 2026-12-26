import {
  AlertCircle,
  Bot,
  ChevronDown,
  ChevronRight,
  Clock,
  Cpu,
  Globe,
  GitCommitHorizontal,
  ShieldAlert,
  Sparkles,
  Wrench,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import type { TimelineEvent } from '../../services/playgroundGraph'

type FilterKey = 'all' | 'agent' | 'model_call' | 'tool' | 'consent' | 'error'

interface ExecutionTimelineProps {
  events: TimelineEvent[]
  networkLabel: string
}

function iconForKind(kind: string) {
  if (kind === 'agent') return Bot
  if (kind === 'model_call') return Sparkles
  if (kind === 'tool') return Wrench
  if (kind === 'remote_fetch' || kind === 'remote_call') return Globe
  if (kind === 'consent') return ShieldAlert
  if (kind === 'compile' || kind === 'action_catalog') return Cpu
  return GitCommitHorizontal
}

export function ExecutionTimeline({ events, networkLabel }: ExecutionTimelineProps) {
  const [filter, setFilter] = useState<FilterKey>('all')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const summary = useMemo(() => {
    let agentCalls = 0
    let modelCalls = 0
    let toolCalls = 0
    let totalDurationMs = 0
    for (const ev of events) {
      if (ev.kind === 'agent') agentCalls += 1
      if (ev.kind === 'model_call') modelCalls += 1
      if (ev.kind === 'tool') toolCalls += 1
      if (typeof ev.durationMs === 'number' && ev.kind !== 'run') {
        totalDurationMs += ev.durationMs
      }
    }
    const runEvent = [...events].reverse().find((e) => e.kind === 'run' && typeof e.durationMs === 'number')
    return {
      agentCalls,
      modelCalls,
      toolCalls,
      totalDurationMs: runEvent?.durationMs ?? totalDurationMs,
    }
  }, [events])

  const filtered = useMemo(() => {
    if (filter === 'all') return events
    if (filter === 'error') return events.filter((e) => e.status === 'error')
    return events.filter((e) => e.kind === filter)
  }, [events, filter])

  return (
    <div className="flex h-full flex-col">
      {/* Real execution summary metrics */}
      <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50 p-2 dark:border-slate-700/80 dark:bg-slate-800/60">
        {[
          { label: 'Agents', value: summary.agentCalls },
          { label: 'LLM', value: summary.modelCalls },
          { label: 'Tools', value: summary.toolCalls },
          { label: 'Time', value: summary.totalDurationMs > 0 ? `${summary.totalDurationMs}ms` : '—' },
        ].map((stat) => (
          <div key={stat.label} className="text-center">
            <p className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
              {stat.value}
            </p>
            <p className="text-[9px] font-medium uppercase tracking-wide text-slate-500">
              {stat.label}
            </p>
          </div>
        ))}
      </div>

      {/* Filter pills */}
      <div className="mt-2.5 flex flex-wrap gap-1">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'agent', label: 'Agents' },
            { id: 'model_call', label: 'LLM' },
            { id: 'tool', label: 'Tools' },
            { id: 'consent', label: 'Consent' },
            { id: 'error', label: 'Errors' },
          ] as Array<{ id: FilterKey; label: string }>
        ).map((pill) => (
          <button
            key={pill.id}
            type="button"
            onClick={() => setFilter(pill.id)}
            className={`rounded-lg px-2 py-0.5 text-[10px] font-medium transition ${
              filter === pill.id
                ? 'bg-blue-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            {pill.label}
          </button>
        ))}
      </div>

      {/* Timeline list */}
      {filtered.length === 0 ? (
        <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800/30">
          <Clock className="h-5 w-5 text-slate-300 dark:text-slate-600" />
          <p className="mt-2">
            {events.length === 0 ? (
              <>
                Real <code className="font-mono">TraceBus</code> events for{' '}
                <strong className="font-medium text-slate-700 dark:text-slate-200">
                  {networkLabel}
                </strong>{' '}
                appear here live during execution.
              </>
            ) : (
              'No events match the selected filter.'
            )}
          </p>
        </div>
      ) : (
        <ol className="custom-scrollbar mt-3 flex-1 space-y-2.5 overflow-y-auto border-l-2 border-slate-200 pl-3.5 pr-1 dark:border-slate-700">
          {filtered.map((item) => {
            const Icon = iconForKind(item.kind)
            const isOpen = expandedId === item.id
            const dotClass =
              item.status === 'ok'
                ? 'bg-emerald-500'
                : item.status === 'error'
                  ? 'bg-rose-500'
                  : 'bg-blue-500 animate-pulse'

            return (
              <li key={item.id} className="relative animate-msg-in">
                <span
                  className={`absolute -left-[20px] top-2.5 h-2.5 w-2.5 rounded-full ring-4 ring-white dark:ring-[#1e293b] ${dotClass}`}
                />
                <div className="rounded-xl border border-slate-200/80 bg-white p-2.5 transition hover:border-slate-300 dark:border-slate-700/80 dark:bg-slate-800/70 dark:hover:border-slate-600">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : item.id)}
                    className="flex w-full items-start justify-between gap-2 text-left"
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <Icon className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
                      <span className="truncate text-[11px] font-semibold text-slate-900 dark:text-slate-100">
                        {item.label}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {item.durationMs !== undefined && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9px] font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                          {item.durationMs}ms
                        </span>
                      )}
                      {isOpen ? (
                        <ChevronDown className="h-3 w-3 text-slate-400" />
                      ) : (
                        <ChevronRight className="h-3 w-3 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {!isOpen && item.detail && (
                    <p className="mt-1 line-clamp-1 text-[10px] text-slate-500 dark:text-slate-400">
                      {item.detail}
                    </p>
                  )}

                  {isOpen && (
                    <div className="mt-2 space-y-1.5 border-t border-slate-100 pt-2 text-[10px] dark:border-slate-700">
                      {item.status === 'error' && (
                        <div className="flex items-center gap-1 font-medium text-rose-600 dark:text-rose-400">
                          <AlertCircle className="h-3 w-3" />
                          Execution error
                        </div>
                      )}
                      {item.detail && (
                        <p className="break-words leading-relaxed text-slate-600 dark:text-slate-300">
                          {item.detail}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-[9px] text-slate-400">
                        <span>kind: {item.kind}</span>
                        <span>phase: {item.phase}</span>
                        <span>{new Date(item.timestamp).toLocaleTimeString()}</span>
                      </div>
                    </div>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
