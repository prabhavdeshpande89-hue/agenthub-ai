import { AlertTriangle, CheckCircle2, Terminal, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ValidationReport } from '../../types/agentic'

interface ValidatorDonutChartProps {
  report: ValidationReport
}

function useAnimatedCount(target: number, durationMs = 520): number {
  const [val, setVal] = useState(0)

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    const start = performance.now()
    let raf = 0
    const tick = (now: number) => {
      if (reduced || target === 0) {
        setVal(target)
        return
      }
      const p = Math.min(1, (now - start) / durationMs)
      const eased = 1 - Math.pow(1 - p, 3)
      setVal(Math.round(target * eased))
      if (p < 1) raf = window.requestAnimationFrame(tick)
    }
    raf = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(raf)
  }, [target, durationMs])

  return val
}

export function ValidatorDonutChart({ report }: ValidatorDonutChartProps) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null)

  const passCount = report.counts.pass
  const warnCount = report.counts.warn + report.counts.review
  const failCount = report.counts.fail
  const cliCount = report.counts.info

  const animPass = useAnimatedCount(passCount)
  const animWarn = useAnimatedCount(warnCount)
  const animFail = useAnimatedCount(failCount)
  const animCli = useAnimatedCount(cliCount)

  const segments = [
    { key: 'pass', label: 'Passed', count: passCount, anim: animPass, color: '#10b981', bg: 'bg-emerald-50 text-emerald-700 ring-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30', icon: CheckCircle2 },
    { key: 'warn', label: 'Warning', count: warnCount, anim: animWarn, color: '#f59e0b', bg: 'bg-amber-50 text-amber-700 ring-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30', icon: AlertTriangle },
    { key: 'fail', label: 'Errors', count: failCount, anim: animFail, color: '#f43f5e', bg: 'bg-rose-50 text-rose-700 ring-rose-200/70 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30', icon: XCircle },
    { key: 'cli', label: 'CLI-Only', count: cliCount, anim: animCli, color: '#3b82f6', bg: 'bg-blue-50 text-blue-700 ring-blue-200/70 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-500/30', icon: Terminal },
  ]

  const total = Math.max(1, passCount + warnCount + failCount + cliCount)
  const radius = 50
  const circumference = 2 * Math.PI * radius
  const activeSeg = segments.find((s) => s.key === hoveredKey)

  let runningOffset = 0
  const arcs = segments
    .filter((s) => s.count > 0)
    .map((s) => {
      const frac = s.count / total
      const dash = frac * circumference
      const offset = -runningOffset
      runningOffset += dash
      return { ...s, dash, offset, pct: Math.round(frac * 100) }
    })

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      {/* Interactive SVG Donut Chart */}
      <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
        <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90" role="img" aria-label="Validation check distribution">
          <circle
            cx="64"
            cy="64"
            r={radius}
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth="14"
          />
          {arcs.map((seg) => {
            const isActive = hoveredKey === seg.key
            return (
              <circle
                key={seg.key}
                cx="64"
                cy="64"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={isActive ? 17 : 14}
                strokeDasharray={`${seg.dash} ${circumference}`}
                strokeDashoffset={seg.offset}
                className="cursor-pointer transition-all duration-300"
                opacity={hoveredKey && !isActive ? 0.35 : 1}
                onMouseEnter={() => setHoveredKey(seg.key)}
                onMouseLeave={() => setHoveredKey(null)}
                onClick={() => setHoveredKey(isActive ? null : seg.key)}
              />
            )
          })}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-mono text-2xl font-bold leading-none text-slate-900 dark:text-white">
            {activeSeg ? activeSeg.anim : animPass + animWarn + animFail + animCli}
          </span>
          <span className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {activeSeg ? `${activeSeg.label} (${Math.round((activeSeg.count / total) * 100)}%)` : 'Total Checks'}
          </span>
        </div>
      </div>

      {/* Animated Counter Cards */}
      <div className="grid w-full flex-1 grid-cols-2 gap-2.5">
        {segments.map((seg) => {
          const Icon = seg.icon
          const isActive = hoveredKey === seg.key
          return (
            <button
              key={seg.key}
              type="button"
              onMouseEnter={() => setHoveredKey(seg.key)}
              onMouseLeave={() => setHoveredKey(null)}
              onClick={() => setHoveredKey(isActive ? null : seg.key)}
              className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-left ring-1 transition-all duration-200 ${seg.bg} ${
                isActive ? 'scale-[1.02] shadow-sm' : ''
              }`}
            >
              <div>
                <div className="font-mono text-xl font-bold leading-none">{seg.anim}</div>
                <div className="mt-1 text-[11px] font-medium opacity-90">{seg.label}</div>
              </div>
              <Icon className="h-5 w-5 opacity-80" />
            </button>
          )
        })}
      </div>
    </div>
  )
}
