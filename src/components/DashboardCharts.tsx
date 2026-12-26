import { BarChart3, Info } from 'lucide-react'
import type { ActivityActionCategory, ActivityLogEntry, RegisteredAgent } from '../types/agentic'

interface DonutSegment {
  label: string
  count: number
  color: string
  dotClass: string
}

function ChartSkeleton({ heightClass = 'h-44' }: { heightClass?: string }) {
  return (
    <div className={`flex flex-col justify-center gap-3 ${heightClass}`} aria-busy="true">
      <div className="h-4 w-3/4 animate-pulse rounded bg-slate-100 dark:bg-slate-700/70" />
      <div className="h-4 w-1/2 animate-pulse rounded bg-slate-100 dark:bg-slate-700/70" />
      <div className="h-4 w-5/6 animate-pulse rounded bg-slate-100 dark:bg-slate-700/70" />
      <div className="h-4 w-2/3 animate-pulse rounded bg-slate-100 dark:bg-slate-700/70" />
    </div>
  )
}

function EmptyChartState({ message }: { message: string }) {
  return (
    <div className="flex h-44 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center dark:border-[#334155] dark:bg-[#162033]/60">
      <BarChart3 className="h-6 w-6 text-slate-300 dark:text-slate-600" />
      <p className="mt-2 max-w-xs text-xs leading-relaxed text-slate-500 dark:text-[#94A3B8]">
        {message}
      </p>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* 1. Network Validation Status Donut Chart                                   */
/* -------------------------------------------------------------------------- */

export function ValidationDonutChart({
  agents,
  loading,
}: {
  agents: RegisteredAgent[]
  loading?: boolean
}) {
  const counts = {
    validated: agents.filter((a) => a.validationStatus === 'validated').length,
    warnings: agents.filter((a) => a.validationStatus === 'warnings').length,
    failed: agents.filter((a) => a.validationStatus === 'failed').length,
    pending: agents.filter((a) => a.validationStatus === 'pending').length,
    unverified: agents.filter((a) => a.validationStatus === 'unverified').length,
  }
  const total = agents.length

  const segments: DonutSegment[] = [
    { label: 'Validated', count: counts.validated, color: '#10b981', dotClass: 'bg-emerald-500' },
    { label: 'Warnings', count: counts.warnings, color: '#f59e0b', dotClass: 'bg-amber-500' },
    { label: 'Failed', count: counts.failed, color: '#f43f5e', dotClass: 'bg-rose-500' },
    { label: 'Pending', count: counts.pending, color: '#3b82f6', dotClass: 'bg-blue-500' },
    { label: 'Unverified', count: counts.unverified, color: '#64748b', dotClass: 'bg-slate-500' },
  ]

  const radius = 50
  const circumference = 2 * Math.PI * radius
  const computedArcs = segments
    .filter((s) => s.count > 0)
    .reduce<Array<DonutSegment & { length: number; offset: number }>>((acc, seg) => {
      const length = total > 0 ? (seg.count / total) * circumference : 0
      const prev = acc[acc.length - 1]
      const offset = prev ? prev.offset + prev.length : 0
      return [...acc, { ...seg, length, offset }]
    }, [])

  return (
    <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#334155] dark:bg-[#1E293B]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
            Network Validation Status
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-[#94A3B8]">
            Current registry posture across all {total} catalog entries.
          </p>
        </div>
        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-medium text-slate-600 dark:bg-[#162033] dark:text-[#94A3B8]">
          Live State
        </span>
      </div>

      <div className="mt-5 flex-1">
        {loading ? (
          <ChartSkeleton />
        ) : total === 0 ? (
          <EmptyChartState message="No networks are registered yet. Add a public URL in Agent Registry." />
        ) : (
          <div className="flex flex-col items-center gap-5 sm:flex-row">
            <div className="relative h-36 w-36 shrink-0">
              <svg
                viewBox="0 0 128 128"
                className="h-full w-full -rotate-90"
                role="img"
                aria-label={`Validation status donut chart: ${segments.map((s) => `${s.label} ${s.count}`).join(', ')}`}
              >
                <circle
                  cx="64"
                  cy="64"
                  r={radius}
                  fill="none"
                  stroke="var(--border-subtle)"
                  strokeWidth="14"
                />
                {computedArcs.map((arc) => (
                  <circle
                    key={arc.label}
                    cx="64"
                    cy="64"
                    r={radius}
                    fill="none"
                    stroke={arc.color}
                    strokeWidth="14"
                    strokeDasharray={`${arc.length} ${circumference}`}
                    strokeDashoffset={-arc.offset}
                    strokeLinecap="butt"
                    className="transition-all duration-300"
                  >
                    <title>{`${arc.label}: ${arc.count}`}</title>
                  </circle>
                ))}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-2xl font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  {total}
                </span>
                <span className="text-[10px] font-medium text-slate-500 uppercase dark:text-[#94A3B8]">
                  Networks
                </span>
              </div>
            </div>

            <ul className="w-full flex-1 space-y-2 text-xs">
              {segments.map((seg) => (
                <li key={seg.label} className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-slate-600 dark:text-[#94A3B8]">
                    <span className={`h-2.5 w-2.5 rounded-full ${seg.dotClass}`} />
                    {seg.label}
                  </span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    {seg.count}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/* 2. Seed Entries vs. User-Registered Entries Chart                          */
/* -------------------------------------------------------------------------- */

export function SeedVsUserChart({
  agents,
  loading,
}: {
  agents: RegisteredAgent[]
  loading?: boolean
}) {
  const seedCount = agents.filter((a) => a.isDemoData).length
  const userCount = agents.filter((a) => !a.isDemoData).length
  const total = agents.length
  const seedPct = total > 0 ? Math.round((seedCount / total) * 100) : 0
  const userPct = total > 0 ? 100 - seedPct : 0

  return (
    <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#334155] dark:bg-[#1E293B]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
            Seed vs. User-Registered Entries
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-[#94A3B8]">
            Distinguishes curated demo catalog records from entries you added.
          </p>
        </div>
        <span className="rounded-md bg-violet-50 px-2 py-0.5 font-mono text-[10px] font-medium text-violet-700 ring-1 ring-inset ring-violet-200/70 dark:bg-[#8B5CF6]/15 dark:text-violet-300 dark:ring-[#8B5CF6]/30">
          Origin Split
        </span>
      </div>

      <div className="mt-5 flex flex-1 flex-col justify-between gap-4">
        {loading ? (
          <ChartSkeleton heightClass="h-36" />
        ) : total === 0 ? (
          <EmptyChartState message="No catalog entries loaded." />
        ) : (
          <>
            <div>
              <div
                className="flex h-4 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#162033]"
                role="img"
                aria-label={`Seed entries ${seedCount}, user-registered entries ${userCount}`}
              >
                {seedCount > 0 && (
                  <div
                    style={{ width: `${seedPct}%` }}
                    className="bg-slate-400 transition-all duration-300 dark:bg-slate-500"
                    title={`Seed / demo: ${seedCount}`}
                  />
                )}
                {userCount > 0 && (
                  <div
                    style={{ width: `${userPct}%` }}
                    className="bg-blue-600 transition-all duration-300 dark:bg-[#3B82F6]"
                    title={`User-registered: ${userCount}`}
                  />
                )}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-[#334155] dark:bg-[#162033]">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-[#94A3B8]">
                    <span className="h-2 w-2 rounded-full bg-slate-400 dark:bg-slate-500" />
                    Seed / Demo
                  </div>
                  <p className="mt-1.5 font-mono text-xl font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    {seedCount}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                    {seedPct}% of catalog
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-[#334155] dark:bg-[#162033]">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-[#94A3B8]">
                    <span className="h-2 w-2 rounded-full bg-blue-600 dark:bg-[#3B82F6]" />
                    User-Registered
                  </div>
                  <p className="mt-1.5 font-mono text-xl font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    {userCount}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                    {userPct}% of catalog
                  </p>
                </div>
              </div>
            </div>

            <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-[#94A3B8]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
              Seed entries are reference records only and are never counted as validated or live-connected peers.
            </p>
          </>
        )}
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/* 3. Real Execution Activity Chart (by Category, Demo Excluded)              */
/* -------------------------------------------------------------------------- */

const CATEGORY_LABELS: ReadonlyArray<{ key: ActivityActionCategory; label: string; colorClass: string }> = [
  { key: 'runtime', label: 'Runtime', colorClass: 'bg-blue-600 dark:bg-[#3B82F6]' },
  { key: 'discovery', label: 'Discovery', colorClass: 'bg-violet-600 dark:bg-[#8B5CF6]' },
  { key: 'validation', label: 'Validation', colorClass: 'bg-emerald-500' },
  { key: 'registry', label: 'Registry', colorClass: 'bg-sky-500' },
  { key: 'collaboration', label: 'Peers', colorClass: 'bg-amber-500' },
  { key: 'settings', label: 'Settings', colorClass: 'bg-slate-400' },
]

export function ExecutionActivityChart({
  logs,
  loading,
}: {
  logs: ActivityLogEntry[]
  loading?: boolean
}) {
  const realLogs = logs.filter((l) => !l.isDemoData)
  const demoCount = logs.length - realLogs.length
  const counts = CATEGORY_LABELS.map((cat) => ({
    ...cat,
    count: realLogs.filter((l) => l.category === cat.key).length,
  }))
  const maxCount = Math.max(1, ...counts.map((c) => c.count))

  return (
    <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#334155] dark:bg-[#1E293B]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
            Execution Activity (Real Events)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-[#94A3B8]">
            Actual actions recorded in this browser ({realLogs.length} real
            {demoCount > 0 ? `, ${demoCount} demo excluded` : ''}).
          </p>
        </div>
        <span className="rounded-md bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-medium text-blue-700 ring-1 ring-inset ring-blue-200/70 dark:bg-[#3B82F6]/15 dark:text-blue-300 dark:ring-[#3B82F6]/30">
          By Category
        </span>
      </div>

      <div className="mt-5 flex-1">
        {loading ? (
          <ChartSkeleton />
        ) : realLogs.length === 0 ? (
          <EmptyChartState message="No real execution events yet. Run a zero-key tool, validate a manifest, or execute a Playground task." />
        ) : (
          <div className="space-y-3">
            {counts.map((row) => {
              const pct = row.count > 0 ? Math.max(6, Math.round((row.count / maxCount) * 100)) : 0
              return (
                <div key={row.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-[#CBD5E1]">
                      {row.label}
                    </span>
                    <span className="font-mono text-slate-500 dark:text-[#94A3B8]">
                      {row.count}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#162033]">
                    <div
                      style={{ width: `${pct}%` }}
                      className={`h-full rounded-full transition-all duration-300 ${row.colorClass}`}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/* 4. Execution Status Distribution (Success / Warning / Error, Real Only)    */
/* -------------------------------------------------------------------------- */

export function ExecutionDistributionChart({
  logs,
  loading,
}: {
  logs: ActivityLogEntry[]
  loading?: boolean
}) {
  const realLogs = logs.filter((l) => !l.isDemoData)
  const successCount = realLogs.filter((l) => l.status === 'success').length
  const warningCount = realLogs.filter((l) => l.status === 'warning').length
  const errorCount = realLogs.filter((l) => l.status === 'error').length
  const trackedTotal = successCount + warningCount + errorCount

  const bars = [
    {
      label: 'Success',
      count: successCount,
      pct: trackedTotal > 0 ? Math.round((successCount / trackedTotal) * 100) : 0,
      barClass: 'bg-emerald-500',
      badgeClass: 'text-emerald-700 dark:text-emerald-400',
    },
    {
      label: 'Warning',
      count: warningCount,
      pct: trackedTotal > 0 ? Math.round((warningCount / trackedTotal) * 100) : 0,
      barClass: 'bg-amber-500',
      badgeClass: 'text-amber-700 dark:text-amber-400',
    },
    {
      label: 'Error',
      count: errorCount,
      pct: trackedTotal > 0 ? Math.round((errorCount / trackedTotal) * 100) : 0,
      barClass: 'bg-rose-500',
      badgeClass: 'text-rose-700 dark:text-rose-400',
    },
  ]

  return (
    <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#334155] dark:bg-[#1E293B]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
            Outcome Distribution
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-[#94A3B8]">
            Success, warning, and error breakdown across real logs only.
          </p>
        </div>
        <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30">
          {trackedTotal} Total
        </span>
      </div>

      <div className="mt-5 flex-1">
        {loading ? (
          <ChartSkeleton />
        ) : trackedTotal === 0 ? (
          <EmptyChartState message="No real execution outcomes recorded yet. Demo entries are excluded from this chart." />
        ) : (
          <div className="flex h-full flex-col justify-between gap-5">
            {/* Stacked summary strip */}
            <div
              className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#162033]"
              role="img"
              aria-label={`Outcome distribution: ${successCount} success, ${warningCount} warning, ${errorCount} error`}
            >
              {bars.map(
                (b) =>
                  b.count > 0 && (
                    <div
                      key={b.label}
                      style={{ width: `${(b.count / trackedTotal) * 100}%` }}
                      className={`${b.barClass} transition-all duration-300`}
                      title={`${b.label}: ${b.count}`}
                    />
                  ),
              )}
            </div>

            <div className="space-y-3">
              {bars.map((b) => (
                <div
                  key={b.label}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 dark:border-[#334155] dark:bg-[#162033]"
                >
                  <div className="flex items-center gap-2.5">
                    <span className={`h-2.5 w-2.5 rounded-full ${b.barClass}`} />
                    <span className="text-xs font-medium text-slate-700 dark:text-[#CBD5E1]">
                      {b.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-xs">
                    <span className="text-slate-500 dark:text-[#94A3B8]">{b.pct}%</span>
                    <span className={`w-6 text-right font-semibold ${b.badgeClass}`}>
                      {b.count}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
