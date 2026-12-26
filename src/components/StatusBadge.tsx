import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  ShieldQuestion,
  XCircle,
} from 'lucide-react'
import type { ActivityStatus, CheckStatus, ValidationBadgeState } from '../types/agentic'

type AnyStatus = ValidationBadgeState | CheckStatus | ActivityStatus

const CONFIG: Record<
  AnyStatus,
  { label: string; className: string; icon: typeof CheckCircle2 }
> = {
  validated: {
    label: 'Validated',
    className: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    icon: CheckCircle2,
  },
  pass: {
    label: 'PASS',
    className: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    icon: CheckCircle2,
  },
  success: {
    label: 'Success',
    className: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    icon: CheckCircle2,
  },
  warnings: {
    label: 'Warnings',
    className: 'bg-amber-50 text-amber-700 ring-amber-200',
    icon: AlertTriangle,
  },
  warn: {
    label: 'WARN',
    className: 'bg-amber-50 text-amber-700 ring-amber-200',
    icon: AlertTriangle,
  },
  warning: {
    label: 'Warning',
    className: 'bg-amber-50 text-amber-700 ring-amber-200',
    icon: AlertTriangle,
  },
  failed: {
    label: 'Failed',
    className: 'bg-rose-50 text-rose-700 ring-rose-200',
    icon: XCircle,
  },
  fail: {
    label: 'FAIL',
    className: 'bg-rose-50 text-rose-700 ring-rose-200',
    icon: XCircle,
  },
  error: {
    label: 'Error',
    className: 'bg-rose-50 text-rose-700 ring-rose-200',
    icon: XCircle,
  },
  pending: {
    label: 'Pending',
    className: 'bg-blue-50 text-blue-700 ring-blue-200',
    icon: Clock,
  },
  preview: {
    label: 'Preview',
    className: 'bg-violet-50 text-violet-700 ring-violet-200',
    icon: Info,
  },
  review: {
    label: 'REVIEW',
    className: 'bg-violet-50 text-violet-700 ring-violet-200',
    icon: ShieldQuestion,
  },
  unverified: {
    label: 'Unverified',
    className: 'bg-slate-100 text-slate-600 ring-slate-200',
    icon: Clock,
  },
  info: {
    label: 'INFO',
    className: 'bg-blue-50 text-blue-700 ring-blue-200',
    icon: Info,
  },
}

interface StatusBadgeProps {
  status: AnyStatus
  label?: string
}

export function StatusBadge({ status, label }: StatusBadgeProps) {
  const cfg = CONFIG[status]
  const Icon = cfg.icon
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${cfg.className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      {label ?? cfg.label}
    </span>
  )
}
