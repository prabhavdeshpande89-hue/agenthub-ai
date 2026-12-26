import {
  Cable,
  Check,
  Copy,
  ExternalLink,
  Lock,
  PlayCircle,
  Plus,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { JsonPreview } from './JsonPreview'
import { StatusBadge } from './StatusBadge'
import type { RegisteredAgent } from '../types/agentic'

interface AgentDetailDrawerProps {
  agent: RegisteredAgent | null
  onClose: () => void
  onRegister?: (agent: RegisteredAgent) => void
  isRegistered?: boolean
}

function CopyableUrlRow({ label, url }: { label: string; url: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-[#334155] dark:bg-[#162033]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase dark:text-[#94A3B8]">
          {label}
        </span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10.5px] font-medium text-slate-700 transition hover:bg-slate-50 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1] dark:hover:bg-[#1E293B]"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <p className="mt-1 break-all font-mono text-[11px] text-slate-800 dark:text-[#F1F5F9]">
        {url}
      </p>
    </div>
  )
}

export function AgentDetailDrawer({
  agent,
  onClose,
  onRegister,
  isRegistered = true,
}: AgentDetailDrawerProps) {
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (!agent) return
    headingRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [agent, onClose])

  if (!agent) return null

  const networkJsonUrl = (() => {
    const networks = agent.rawManifest?.networks
    if (!Array.isArray(networks) || !agent.manifestUrl) return null
    const entry = networks.find((n) => n.name === agent.networkName) ?? networks[0]
    if (!entry?.hocon) return null
    try {
      const base = agent.manifestUrl.slice(0, agent.manifestUrl.lastIndexOf('/') + 1)
      return new URL(entry.hocon, base).href
    } catch {
      return null
    }
  })()

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="agent-drawer-title"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-[#334155] dark:bg-[#0F172A]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-[#334155]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="agent-drawer-title"
                ref={headingRef}
                tabIndex={-1}
                className="truncate text-lg font-semibold text-slate-900 outline-none dark:text-[#F1F5F9]"
              >
                {agent.name}
              </h2>
              <StatusBadge status={agent.validationStatus} />
            </div>
            <p className="mt-0.5 truncate font-mono text-xs text-slate-500 dark:text-[#94A3B8]">
              {agent.networkName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close agent details"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#1E293B] dark:hover:text-[#F1F5F9]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="custom-scrollbar flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <p className="text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
            {agent.description}
          </p>

          {/* Metadata Grid */}
          <dl className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-2 dark:border-[#334155] dark:bg-[#1E293B]">
            <div>
              <dt className="font-medium text-slate-500 dark:text-[#94A3B8]">Front Agent</dt>
              <dd className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-[#F1F5F9]">
                {agent.frontMan}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-slate-500 dark:text-[#94A3B8]">Peer Policy</dt>
              <dd className="mt-0.5 inline-flex items-center gap-1 capitalize text-slate-900 dark:text-[#F1F5F9]">
                <Lock className="h-3.5 w-3.5 text-slate-400" />
                {agent.peerMode}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-slate-500 dark:text-[#94A3B8]">Action Bridge</dt>
              <dd className="mt-0.5 inline-flex items-center gap-1 text-slate-900 dark:text-[#F1F5F9]">
                <Cable className="h-3.5 w-3.5 text-violet-500" />
                {agent.sharesBridge ? 'Declared' : 'Not declared'}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-slate-500 dark:text-[#94A3B8]">Data Source</dt>
              <dd className="mt-0.5 text-slate-900 dark:text-[#F1F5F9]">
                {agent.isDemoData ? agent.sourceLabel || 'Curated seed catalog' : 'User-registered URL'}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-slate-500 dark:text-[#94A3B8]">Declared Agents</dt>
              <dd className="mt-0.5 font-mono text-slate-900 dark:text-[#F1F5F9]">
                {agent.agentCount > 0 ? agent.agentCount : 'Unknown (unfetched)'}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-slate-500 dark:text-[#94A3B8]">Added Date</dt>
              <dd className="mt-0.5 font-mono text-slate-900 dark:text-[#F1F5F9]">
                {new Date(agent.addedAt).toLocaleDateString()}
              </dd>
            </div>
          </dl>

          {/* Public URLs with Copy */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-[#94A3B8]">
              Public Specification URLs
            </h3>
            <CopyableUrlRow label="Published Network URL" url={agent.networkUrl} />
            <CopyableUrlRow label="Manifest URL" url={agent.manifestUrl} />
            {networkJsonUrl && <CopyableUrlRow label="Network JSON URL" url={networkJsonUrl} />}
            {!agent.isLocalOnly && <CopyableUrlRow label="Site URL" url={agent.siteUrl} />}
          </div>

          {agent.rawManifest && (
            <div>
              <h3 className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-[#94A3B8]">
                Fetched Manifest Artifact
              </h3>
              <JsonPreview
                title="agent-manifest.json"
                content={JSON.stringify(agent.rawManifest, null, 2)}
                maxHeightClass="max-h-56"
              />
            </div>
          )}

          {/* Capabilities & Tags */}
          <div>
            <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-[#94A3B8]">
              Capabilities &amp; Tags
            </h3>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {agent.capabilities.map((cap) => (
                <span
                  key={cap}
                  className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 ring-1 ring-inset ring-blue-200/70 dark:bg-[#3B82F6]/15 dark:text-blue-300 dark:ring-[#3B82F6]/30"
                >
                  {cap}
                </span>
              ))}
              {agent.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-[11px] text-slate-600 dark:bg-[#1E293B] dark:text-[#94A3B8]"
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>

          {/* Sample Queries */}
          {agent.sampleQueries.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-[#94A3B8]">
                Sample Queries
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-600 dark:text-[#CBD5E1]">
                {agent.sampleQueries.map((sample) => (
                  <li
                    key={sample}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-[#334155] dark:bg-[#1E293B]"
                  >
                    {sample}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Security & Trust Disclaimer */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs leading-relaxed text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <div className="flex items-start gap-2">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                Structural validation never guarantees that an external agent is trustworthy or safe from prompt injection. API keys and private <code className="font-mono text-[11px]">sly_data</code> are never displayed here or sent to peers.
              </span>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-slate-50/80 px-6 py-3.5 dark:border-[#334155] dark:bg-[#1E293B]/60">
          {!agent.isLocalOnly && (
            <Link
              to={`/validator?url=${encodeURIComponent(agent.manifestUrl)}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:bg-[#1E293B]"
            >
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Validate Network
            </Link>
          )}
          {!agent.isLocalOnly && (
            <a
              href={agent.siteUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:bg-[#1E293B]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Visit Website
            </a>
          )}
          {onRegister && !isRegistered && (
            <button
              type="button"
              onClick={() => onRegister(agent)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 text-xs font-medium text-blue-700 hover:bg-blue-100 dark:border-[#3B82F6]/40 dark:bg-[#3B82F6]/15 dark:text-blue-300"
            >
              <Plus className="h-3.5 w-3.5" />
              Register Agent
            </button>
          )}
          {isRegistered && (
            <Link
              to={`/playground?agent=${encodeURIComponent(agent.id)}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-4 text-xs font-medium text-white hover:bg-blue-700 dark:bg-[#3B82F6] dark:hover:bg-blue-600"
            >
              <PlayCircle className="h-4 w-4" />
              Open Playground
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}
