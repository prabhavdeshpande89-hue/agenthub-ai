import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Terminal,
  XCircle,
} from 'lucide-react'
import { useState } from 'react'
import type { ValidationFinding } from '../../types/agentic'

interface ValidationFindingCardProps {
  finding: ValidationFinding
  index?: number
}

function AnimatedCheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="animate-check-draw h-4.5 w-4.5 shrink-0 text-emerald-500"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9.5" strokeOpacity="0.3" strokeWidth="1.8" />
      <polyline points="7.5 12.5 10.8 15.8 16.8 8.8" />
    </svg>
  )
}

export function ValidationFindingCard({ finding, index = 0 }: ValidationFindingCardProps) {
  const [expanded, setExpanded] = useState(finding.status === 'fail')

  const isPass = finding.status === 'pass'
  const isFail = finding.status === 'fail'
  const isWarn = finding.status === 'warn' || finding.status === 'review'

  const styleMap = isFail
    ? {
        border: 'border-l-rose-500 border-rose-200 dark:border-rose-500/35 dark:border-l-rose-500',
        bg: 'bg-rose-50/55 dark:bg-rose-950/25',
        badge: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300',
        label: 'FAIL',
      }
    : isWarn
      ? {
          border: 'border-l-amber-500 border-amber-200 dark:border-amber-500/35 dark:border-l-amber-500',
          bg: 'bg-amber-50/55 dark:bg-amber-950/25',
          badge: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
          label: finding.status.toUpperCase(),
        }
      : isPass
        ? {
            border: 'border-l-emerald-500 border-slate-200 dark:border-slate-700/80 dark:border-l-emerald-500',
            bg: 'bg-white dark:bg-slate-800/55',
            badge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
            label: 'PASS',
          }
        : {
            border: 'border-l-blue-500 border-blue-200/80 dark:border-blue-500/30 dark:border-l-blue-500',
            bg: 'bg-blue-50/45 dark:bg-blue-950/25',
            badge: 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300',
            label: 'CLI-ONLY',
          }

  return (
    <li
      style={{ animationDelay: `${Math.min(index * 40, 320)}ms` }}
      className={`animate-msg-in rounded-xl border border-l-4 transition hover:shadow-xs ${styleMap.border} ${styleMap.bg}`}
    >
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        aria-expanded={expanded}
        className="flex w-full items-start justify-between gap-3 p-3 text-left"
      >
        <div className="flex min-w-0 items-start gap-2.5">
          <div className="mt-0.5 shrink-0">
            {isPass ? (
              <AnimatedCheckIcon />
            ) : isFail ? (
              <XCircle className="h-4.5 w-4.5 text-rose-500" />
            ) : isWarn ? (
              <AlertTriangle className="h-4.5 w-4.5 text-amber-500" />
            ) : (
              <Terminal className="h-4.5 w-4.5 text-blue-500" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-bold text-slate-900 dark:text-slate-100">
                {finding.code}
              </span>
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {finding.title}
              </span>
            </div>
            {!expanded && (
              <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-600 dark:text-slate-400">
                {finding.message}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold tracking-wide ${styleMap.badge}`}>
            {styleMap.label}
          </span>
          {expanded ? (
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
          )}
        </div>
      </button>

      {expanded && (
        <div className="animate-msg-in space-y-2 border-t border-slate-200/70 px-3 pt-2.5 pb-3 text-xs dark:border-slate-700/70">
          <p className="leading-relaxed text-slate-700 dark:text-slate-200">{finding.message}</p>
          {finding.hint && (
            <p className="rounded-lg bg-slate-100/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-800 dark:bg-slate-900/60 dark:text-slate-200">
              Hint: {finding.hint}
            </p>
          )}
          <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[10px] text-slate-500 dark:text-slate-400">
            <span>id: {finding.id}</span>
            <span>spec: {finding.spec}</span>
            <span>scope: {finding.scope}</span>
          </div>
        </div>
      )}
    </li>
  )
}
