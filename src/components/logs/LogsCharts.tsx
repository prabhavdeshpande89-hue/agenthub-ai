import { BarChart3, Clock, Cpu, PieChart, Sparkles, Wrench } from 'lucide-react'
import { useMemo, useState } from 'react'
import { extractToolName, isLlmRequestEntry } from '../../services/logsAnalytics'
import type { ActivityLogEntry } from '../../types/agentic'

interface LogsChartsProps {
  logs: ActivityLogEntry[]
}

export function LogsCharts({ logs }: LogsChartsProps) {
  const [hoveredStatus, setHoveredStatus] = useState<string | null>(null)
  const [hoveredPoint, setHoveredPoint] = useState<{ label: string; count: number } | null>(null)

  // 1. Execution Activity Area Chart (bucketed by real day from entry.timestamp)
  const activitySeries = useMemo(() => {
    const counts = new Map<string, number>()
    for (const entry of logs) {
      const d = new Date(entry.timestamp)
      if (Number.isNaN(d.getTime())) continue
      const key = d.toISOString().slice(0, 10)
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    return Array.from(counts.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, count]) => ({ date, label: date.slice(5), count }))
  }, [logs])

  // 2. Status Distribution Donut
  const statusCounts = useMemo(() => {
    const map = { success: 0, warning: 0, error: 0, other: 0 }
    for (const e of logs) {
      if (e.status === 'success') map.success += 1
      else if (e.status === 'warning') map.warning += 1
      else if (e.status === 'error') map.error += 1
      else map.other += 1
    }
    return map
  }, [logs])

  // 3. Agent Distribution
  const agentBars = useMemo(() => {
    const map = new Map<string, number>()
    for (const e of logs) {
      map.set(e.agentName, (map.get(e.agentName) ?? 0) + 1)
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
  }, [logs])

  // 4. Website Tool Usage
  const toolBars = useMemo(() => {
    const map = new Map<string, number>()
    for (const e of logs) {
      const tool = extractToolName(e)
      if (tool) map.set(tool, (map.get(tool) ?? 0) + 1)
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1])
  }, [logs])

  // 5. Recorded Execution Durations
  const durationEntries = useMemo(
    () =>
      logs
        .filter((e): e is ActivityLogEntry & { durationMs: number } => typeof e.durationMs === 'number' && Number.isFinite(e.durationMs))
        .slice(0, 12)
        .reverse(),
    [logs],
  )

  // 6. Model Request Distribution (honest real-only count)
  const llmCount = useMemo(() => logs.filter(isLlmRequestEntry).length, [logs])

  // 7. Activity Heatmap (only when real history spans >= 2 distinct days)
  const showHeatmap = activitySeries.length >= 2

  const maxArea = Math.max(1, ...activitySeries.map((p) => p.count))
  const areaPoints = activitySeries.map((p, idx) => {
    const x = activitySeries.length === 1 ? 160 : 24 + (idx / (activitySeries.length - 1)) * 272
    const y = 104 - (p.count / maxArea) * 78
    return { ...p, x, y }
  })
  const linePath = areaPoints.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ')
  const areaPath =
    areaPoints.length > 0
      ? `${linePath} L${areaPoints[areaPoints.length - 1].x},108 L${areaPoints[0].x},108 Z`
      : ''

  // Donut geometry
  const donutSegments = [
    { key: 'success', label: 'Success', count: statusCounts.success, color: '#10b981' },
    { key: 'warning', label: 'Warning', count: statusCounts.warning, color: '#f59e0b' },
    { key: 'error', label: 'Error', count: statusCounts.error, color: '#f43f5e' },
    { key: 'other', label: 'Pending / Preview', count: statusCounts.other, color: '#3b82f6' },
  ]
  const donutTotal = Math.max(1, logs.length)
  const radius = 44
  const circumference = 2 * Math.PI * radius
  let off = 0
  const arcs = donutSegments
    .filter((s) => s.count > 0)
    .map((s) => {
      const dash = (s.count / donutTotal) * circumference
      const curOff = -off
      off += dash
      return { ...s, dash, offset: curOff }
    })
  const activeDonut = donutSegments.find((s) => s.key === hoveredStatus)

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      {/* Execution Activity Area Chart */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-5 dark:border-slate-700/80 dark:bg-[#1e293b]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Execution Activity (by Date)
            </h3>
          </div>
          {hoveredPoint ? (
            <span className="font-mono text-[10px] font-semibold text-blue-600 dark:text-sky-400">
              {hoveredPoint.label}: {hoveredPoint.count}
            </span>
          ) : (
            <span className="text-[10px] text-slate-400">{activitySeries.length} active day(s)</span>
          )}
        </div>

        {activitySeries.length === 0 ? (
          <div className="flex h-36 items-center justify-center text-xs text-slate-400">
            No timestamped activity in selected range.
          </div>
        ) : (
          <svg viewBox="0 0 320 128" className="mt-2 h-36 w-full" role="img" aria-label="Execution activity area chart">
            <defs>
              <linearGradient id="logsAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.38" />
                <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.02" />
              </linearGradient>
            </defs>
            {[28, 68, 108].map((y) => (
              <line key={y} x1="16" y1={y} x2="304" y2={y} stroke="var(--border-subtle)" strokeWidth="1" />
            ))}
            {areaPoints.length > 1 && (
              <>
                <path d={areaPath} fill="url(#logsAreaGrad)" />
                <path d={linePath} fill="none" stroke="#3b82f6" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </>
            )}
            {areaPoints.map((p) => (
              <g
                key={p.date}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredPoint({ label: p.date, count: p.count })}
                onMouseLeave={() => setHoveredPoint(null)}
              >
                <circle cx={p.x} cy={p.y} r="4.5" fill="#3b82f6" stroke="var(--bg-surface)" strokeWidth="2" />
                <text x={p.x} y="122" textAnchor="middle" fill="var(--text-muted)" fontSize="8.5" fontFamily="ui-monospace, monospace">
                  {p.label}
                </text>
              </g>
            ))}
          </svg>
        )}
      </div>

      {/* Status Distribution Donut */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-3 dark:border-slate-700/80 dark:bg-[#1e293b]">
        <div className="flex items-center gap-2">
          <PieChart className="h-4 w-4 text-violet-600 dark:text-violet-400" />
          <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Status Distribution
          </h3>
        </div>

        <div className="mt-2 flex flex-col items-center">
          <div className="relative h-28 w-28">
            <svg viewBox="0 0 112 112" className="h-full w-full -rotate-90" role="img" aria-label="Status distribution donut chart">
              <circle cx="56" cy="56" r={radius} fill="none" stroke="var(--border-subtle)" strokeWidth="12" />
              {arcs.map((seg) => (
                <circle
                  key={seg.key}
                  cx="56"
                  cy="56"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={hoveredStatus === seg.key ? 15 : 12}
                  strokeDasharray={`${seg.dash} ${circumference}`}
                  strokeDashoffset={seg.offset}
                  opacity={hoveredStatus && hoveredStatus !== seg.key ? 0.35 : 1}
                  className="cursor-pointer transition-all duration-200"
                  onMouseEnter={() => setHoveredStatus(seg.key)}
                  onMouseLeave={() => setHoveredStatus(null)}
                />
              ))}
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono text-lg font-bold leading-none text-slate-900 dark:text-white">
                {activeDonut ? activeDonut.count : logs.length}
              </span>
              <span className="mt-0.5 text-[9px] font-medium uppercase text-slate-500">
                {activeDonut ? activeDonut.label : 'Entries'}
              </span>
            </div>
          </div>

          <div className="mt-2 grid w-full grid-cols-2 gap-x-4 gap-y-1.5 text-[10px]">
            {donutSegments.map((s) => (
              <div
                key={s.key}
                className="flex items-center justify-between gap-1 text-slate-600 dark:text-slate-300"
                onMouseEnter={() => setHoveredStatus(s.key)}
                onMouseLeave={() => setHoveredStatus(null)}
              >
                <span className="inline-flex items-center gap-1 truncate">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                  {s.label}
                </span>
                <span className="font-mono font-semibold">{s.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Execution Duration Chart */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-4 dark:border-slate-700/80 dark:bg-[#1e293b]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Recorded Durations (ms)
            </h3>
          </div>
          <span className="text-[10px] text-slate-400">{durationEntries.length} sample(s)</span>
        </div>

        {durationEntries.length === 0 ? (
          <div className="flex h-36 items-center justify-center text-center text-xs text-slate-400">
            No duration timings recorded yet.
          </div>
        ) : (
          <div className="mt-3 flex h-32 items-end gap-2 border-b border-slate-200 pb-0.5 dark:border-slate-700">
            {(() => {
              const maxDur = Math.max(1, ...durationEntries.map((e) => e.durationMs))
              return durationEntries.map((e) => {
                const barPx = Math.max(10, Math.round((e.durationMs / maxDur) * 92))
                const bgStyle =
                  e.status === 'error'
                    ? '#f43f5e'
                    : e.status === 'warning'
                      ? '#f59e0b'
                      : 'linear-gradient(to top, #2563eb, #22d3ee)'
                return (
                  <div
                    key={e.id}
                    className="group flex flex-1 flex-col items-center justify-end gap-1"
                    title={`${e.agentName}: ${e.durationMs}ms`}
                  >
                    <span className="font-mono text-[9px] font-medium text-slate-500 transition group-hover:text-cyan-400 dark:text-slate-400">
                      {e.durationMs}
                    </span>
                    <div
                      className="w-full max-w-[32px] rounded-t-md shadow-xs transition-all duration-300 group-hover:brightness-110"
                      style={{ height: `${barPx}px`, background: bgStyle }}
                    />
                  </div>
                )
              })
            })()}
          </div>
        )}
      </div>

      {/* Agent Distribution Bars */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-5 dark:border-slate-700/80 dark:bg-[#1e293b]">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Agent &amp; Subsystem Distribution
          </h3>
        </div>

        {agentBars.length === 0 ? (
          <p className="mt-6 text-center text-xs text-slate-400">No entries recorded.</p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {(() => {
              const max = Math.max(1, agentBars[0][1])
              return agentBars.map(([name, count]) => (
                <div key={name} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate font-mono font-medium text-slate-700 dark:text-slate-200">
                      {name}
                    </span>
                    <span className="font-mono text-slate-500 dark:text-slate-400">{count}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-500 to-teal-400 transition-all duration-500"
                      style={{ width: `${Math.max(4, Math.round((count / max) * 100))}%` }}
                    />
                  </div>
                </div>
              ))
            })()}
          </div>
        )}
      </div>

      {/* Website Tool Usage */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-4 dark:border-slate-700/80 dark:bg-[#1e293b]">
        <div className="flex items-center gap-2">
          <Wrench className="h-4 w-4 text-violet-600 dark:text-violet-400" />
          <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Website Tool Usage
          </h3>
        </div>

        {toolBars.length === 0 ? (
          <div className="flex h-28 items-center justify-center text-center text-xs text-slate-400">
            No <code className="mx-1 font-mono">website_*</code> tool calls logged yet.
          </div>
        ) : (
          <div className="mt-3 space-y-2">
            {(() => {
              const max = Math.max(1, toolBars[0][1])
              return toolBars.slice(0, 6).map(([tool, count]) => (
                <div key={tool} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="truncate font-mono text-slate-700 dark:text-slate-200">{tool}</span>
                    <span className="font-mono font-semibold text-violet-600 dark:text-violet-400">{count}</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all duration-500"
                      style={{ width: `${Math.max(5, Math.round((count / max) * 100))}%` }}
                    />
                  </div>
                </div>
              ))
            })()}
          </div>
        )}
      </div>

      {/* Model Requests & Conditional Activity Heatmap */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-3 dark:border-slate-700/80 dark:bg-[#1e293b]">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-blue-500" />
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Model Requests &amp; Heatmap
            </h3>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-white">
            {llmCount}
          </p>
          <p className="text-[10px] leading-snug text-slate-500 dark:text-slate-400">
            {llmCount > 0
              ? 'Recorded LLM-related log entries in current filter.'
              : 'No model request entries logged yet (zero-key runs do not call models).'}
          </p>
        </div>

        {showHeatmap ? (
          <div className="flex flex-wrap gap-1 pt-1">
            {activitySeries.map((day) => {
              const intensity = Math.min(4, Math.ceil((day.count / maxArea) * 4))
              const shades = [
                'bg-slate-100 dark:bg-slate-800',
                'bg-blue-200 dark:bg-blue-900',
                'bg-blue-400 dark:bg-blue-700',
                'bg-violet-500 dark:bg-violet-500',
                'bg-cyan-400 dark:bg-cyan-400',
              ]
              return (
                <div
                  key={day.date}
                  title={`${day.date}: ${day.count} entries`}
                  className={`h-4 w-4 rounded-sm ${shades[intensity]}`}
                />
              )
            })}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-slate-200 px-2.5 py-2 text-[10px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
            Heatmap appears once logs span 2+ distinct days.
          </div>
        )}
      </div>
    </div>
  )
}
