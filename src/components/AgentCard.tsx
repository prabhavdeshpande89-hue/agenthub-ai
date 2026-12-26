import {
  Cable,
  ExternalLink,
  Eye,
  Lock,
  PlayCircle,
  Plus,
  ShieldCheck,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { StatusBadge } from './StatusBadge'
import type { RegisteredAgent } from '../types/agentic'

function getInitials(name: string): string {
  const words = name
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (words.length === 0) return 'AG'
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return `${words[0][0]}${words[1][0]}`.toUpperCase()
}

function getAvatarTone(agent: RegisteredAgent): string {
  if (agent.peerMode === 'open') {
    return 'bg-violet-50 text-violet-700 ring-violet-200/80 dark:bg-[#8B5CF6]/15 dark:text-violet-300 dark:ring-[#8B5CF6]/30'
  }
  if (!agent.isDemoData) {
    return 'bg-blue-50 text-blue-700 ring-blue-200/80 dark:bg-[#3B82F6]/15 dark:text-blue-300 dark:ring-[#3B82F6]/30'
  }
  return 'bg-slate-100 text-slate-700 ring-slate-200 dark:bg-[#162033] dark:text-[#CBD5E1] dark:ring-[#334155]'
}

interface AgentCardProps {
  agent: RegisteredAgent
  viewMode: 'grid' | 'list'
  onViewDetails: (agent: RegisteredAgent) => void
  onRegister?: (agent: RegisteredAgent) => void
  isRegistered?: boolean
}

export function AgentCard({
  agent,
  viewMode,
  onViewDetails,
  onRegister,
  isRegistered = true,
}: AgentCardProps) {
  const initials = getInitials(agent.name)
  const avatarTone = getAvatarTone(agent)

  if (viewMode === 'list') {
    return (
      <article className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-slate-300 hover:shadow-sm lg:flex-row lg:items-center dark:border-[#334155] dark:bg-[#1E293B] dark:hover:border-slate-500">
        <div className="flex min-w-0 flex-1 items-start gap-3.5">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-bold ring-1 ring-inset ${avatarTone}`}
            aria-hidden="true"
          >
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                {agent.name}
              </h3>
              <span className="font-mono text-[11px] text-slate-500 dark:text-[#94A3B8]">
                {agent.networkName}
              </span>
              <StatusBadge status={agent.validationStatus} />
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase ring-1 ring-inset ${
                  agent.isDemoData
                    ? 'bg-slate-100 text-slate-500 ring-slate-200 dark:bg-[#0F172A] dark:text-[#94A3B8] dark:ring-[#334155]'
                    : 'bg-blue-50 text-blue-700 ring-blue-200/70 dark:bg-[#3B82F6]/15 dark:text-blue-300 dark:ring-[#3B82F6]/30'
                }`}
              >
                {agent.isDemoData ? 'Seed' : 'User'}
              </span>
            </div>
            <p className="mt-1 line-clamp-1 text-xs text-slate-600 dark:text-[#94A3B8]">
              {agent.description}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-[#94A3B8]">
              <span className="font-mono">front: {agent.frontMan}</span>
              <span className="inline-flex items-center gap-1 capitalize">
                <Lock className="h-3 w-3" />
                {agent.peerMode}
              </span>
              {agent.sharesBridge && (
                <span className="inline-flex items-center gap-1 text-violet-700 dark:text-violet-400">
                  <Cable className="h-3 w-3" />
                  Bridge
                </span>
              )}
              {agent.isLocalOnly && (
                <span className="text-amber-700 dark:text-amber-400">Localhost only</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onViewDetails(agent)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-[#334155] dark:bg-[#162033] dark:text-[#F1F5F9] dark:hover:bg-[#263348]"
          >
            <Eye className="h-3.5 w-3.5" />
            Details
          </button>
          {!agent.isLocalOnly && (
            <Link
              to={`/validator?url=${encodeURIComponent(agent.manifestUrl)}`}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-[#334155] dark:bg-[#162033] dark:text-[#F1F5F9] dark:hover:bg-[#263348]"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              Validate
            </Link>
          )}
          {onRegister && !isRegistered && (
            <button
              type="button"
              onClick={() => onRegister(agent)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 text-xs font-medium text-blue-700 transition hover:bg-blue-100 dark:border-[#3B82F6]/40 dark:bg-[#3B82F6]/15 dark:text-blue-300"
            >
              <Plus className="h-3.5 w-3.5" />
              Register
            </button>
          )}
          <Link
            to={`/playground?agent=${encodeURIComponent(agent.id)}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-medium text-white transition hover:bg-blue-700 dark:bg-[#3B82F6] dark:hover:bg-blue-600"
          >
            <PlayCircle className="h-3.5 w-3.5" />
            Playground
          </Link>
        </div>
      </article>
    )
  }

  return (
    <article className="group flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition duration-150 hover:border-slate-300 hover:shadow-sm dark:border-[#334155] dark:bg-[#1E293B] dark:hover:border-slate-500">
      <div>
        {/* Card top: avatar + title + status */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-bold ring-1 ring-inset ${avatarTone}`}
              aria-hidden="true"
            >
              {initials}
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-[15px] font-semibold text-slate-900 dark:text-[#F1F5F9]">
                {agent.name}
              </h3>
              <p className="truncate font-mono text-[11px] text-slate-500 dark:text-[#94A3B8]">
                {agent.networkName}
              </p>
            </div>
          </div>
          <StatusBadge status={agent.validationStatus} />
        </div>

        {/* Description */}
        <p className="mt-3.5 line-clamp-3 min-h-[3.75rem] text-xs leading-relaxed text-slate-600 sm:text-[13px] dark:text-[#94A3B8]">
          {agent.description}
        </p>

        {/* Metadata strip */}
        <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-[#273449] dark:text-[#94A3B8]">
          <span className="truncate font-mono">
            front: <strong className="font-medium text-slate-700 dark:text-[#CBD5E1]">{agent.frontMan}</strong>
          </span>
          <span className="inline-flex items-center gap-1 capitalize">
            <Lock className="h-3 w-3 shrink-0" />
            {agent.peerMode}
          </span>
          {agent.sharesBridge && (
            <span className="inline-flex items-center gap-1 font-medium text-violet-700 dark:text-violet-400">
              <Cable className="h-3 w-3 shrink-0" />
              Bridge
            </span>
          )}
        </div>

        {/* Capabilities & origin badges */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {agent.capabilities.slice(0, 4).map((cap) => (
            <span
              key={cap}
              className="rounded-md bg-blue-50 px-2 py-0.5 text-[10.5px] font-medium text-blue-700 ring-1 ring-inset ring-blue-100 dark:bg-[#3B82F6]/12 dark:text-blue-300 dark:ring-[#3B82F6]/25"
            >
              {cap}
            </span>
          ))}
          {agent.capabilities.length > 4 && (
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10.5px] font-medium text-slate-600 dark:bg-[#162033] dark:text-[#94A3B8]">
              +{agent.capabilities.length - 4}
            </span>
          )}
          <span
            className={`rounded-md px-2 py-0.5 text-[10.5px] font-medium ${
              agent.isDemoData
                ? 'bg-slate-100 text-slate-500 dark:bg-[#0F172A] dark:text-[#94A3B8]'
                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/12 dark:text-emerald-300'
            }`}
          >
            {agent.isDemoData ? 'Seed catalog' : 'User-registered'}
          </span>
          {agent.isLocalOnly && (
            <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[10.5px] font-medium text-amber-700 dark:bg-amber-500/12 dark:text-amber-300">
              Localhost only
            </span>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5 dark:border-[#273449]">
        <button
          type="button"
          onClick={() => onViewDetails(agent)}
          className="inline-flex h-8.5 flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-[#334155] dark:bg-[#162033] dark:text-[#F1F5F9] dark:hover:bg-[#263348]"
        >
          <Eye className="h-3.5 w-3.5" />
          Details
        </button>

        {onRegister && !isRegistered && (
          <button
            type="button"
            onClick={() => onRegister(agent)}
            className="inline-flex h-8.5 items-center justify-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 text-xs font-medium text-blue-700 transition hover:bg-blue-100 dark:border-[#3B82F6]/40 dark:bg-[#3B82F6]/15 dark:text-blue-300"
          >
            <Plus className="h-3.5 w-3.5" />
            Register
          </button>
        )}

        <Link
          to={`/playground?agent=${encodeURIComponent(agent.id)}`}
          className="inline-flex h-8.5 flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-medium text-white transition hover:bg-blue-700 dark:bg-[#3B82F6] dark:hover:bg-blue-600"
        >
          <PlayCircle className="h-3.5 w-3.5" />
          Playground
        </Link>

        {!agent.isLocalOnly && (
          <div className="flex w-full items-center justify-between gap-2 pt-0.5 text-[11px]">
            <Link
              to={`/validator?url=${encodeURIComponent(agent.manifestUrl)}`}
              className="inline-flex items-center gap-1 font-medium text-slate-500 transition hover:text-emerald-600 dark:text-[#94A3B8] dark:hover:text-emerald-400"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Validate Network
            </Link>
            <a
              href={agent.siteUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-slate-500 transition hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]"
            >
              Visit Website
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        )}
      </div>
    </article>
  )
}
