import type { LucideIcon } from 'lucide-react'

interface StatCardProps {
  label: string
  value: string | number
  helper?: string
  icon: LucideIcon
  tone?: 'blue' | 'violet' | 'emerald' | 'amber' | 'slate'
  loading?: boolean
}

const TONE_MAP = {
  blue: 'bg-blue-50 text-blue-600 ring-blue-200/70 dark:bg-[#3B82F6]/15 dark:text-blue-400 dark:ring-[#3B82F6]/30',
  violet: 'bg-violet-50 text-violet-600 ring-violet-200/70 dark:bg-[#8B5CF6]/15 dark:text-violet-400 dark:ring-[#8B5CF6]/30',
  emerald: 'bg-emerald-50 text-emerald-600 ring-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-400 dark:ring-emerald-500/30',
  amber: 'bg-amber-50 text-amber-600 ring-amber-200/70 dark:bg-amber-500/15 dark:text-amber-400 dark:ring-amber-500/30',
  slate: 'bg-slate-100 text-slate-600 ring-slate-200 dark:bg-[#162033] dark:text-[#94A3B8] dark:ring-[#334155]',
} as const

export function StatCard({
  label,
  value,
  helper,
  icon: Icon,
  tone = 'blue',
  loading = false,
}: StatCardProps) {
  return (
    <div className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition duration-150 hover:border-slate-300 hover:shadow-sm dark:border-[#334155] dark:bg-[#1E293B] dark:hover:border-slate-500">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-semibold tracking-[0.06em] text-slate-500 uppercase dark:text-[#94A3B8]">
            {label}
          </p>
          {loading ? (
            <div className="mt-2.5 space-y-2" aria-busy="true" aria-label={`Loading ${label}`}>
              <div className="h-7 w-16 animate-pulse rounded-md bg-slate-200/80 dark:bg-slate-700" />
              <div className="h-3 w-28 animate-pulse rounded bg-slate-100 dark:bg-slate-700/60" />
            </div>
          ) : (
            <>
              <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
                {value}
              </p>
              {helper && (
                <p className="mt-1 truncate text-xs text-slate-500 dark:text-[#94A3B8]">
                  {helper}
                </p>
              )}
            </>
          )}
        </div>
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset transition-transform duration-150 group-hover:scale-[1.03] ${TONE_MAP[tone]}`}
        >
          <Icon className="h-4.5 w-4.5" strokeWidth={1.8} />
        </div>
      </div>
    </div>
  )
}
