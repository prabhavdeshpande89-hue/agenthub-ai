import {
  Compass,
  ExternalLink,
  Eye,
  PlayCircle,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { StatusBadge } from '../components/StatusBadge'
import { useAgentHub } from '../context/AgentHubContext'
import type { RegisteredAgent, ValidationBadgeState } from '../types/agentic'

export function DiscoverPage() {
  const { agents } = useAgentHub()
  const [query, setQuery] = useState('')
  const [capabilityFilter, setCapabilityFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | ValidationBadgeState>('all')
  const [selectedAgent, setSelectedAgent] = useState<RegisteredAgent | null>(null)

  const allCapabilities = useMemo(() => {
    const set = new Set<string>()
    for (const agent of agents) {
      for (const cap of agent.capabilities) set.add(cap)
    }
    return Array.from(set).sort()
  }, [agents])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return agents.filter((agent) => {
      if (statusFilter !== 'all' && agent.validationStatus !== statusFilter) return false
      if (capabilityFilter !== 'all' && !agent.capabilities.includes(capabilityFilter)) return false
      if (!q) return true
      return (
        agent.name.toLowerCase().includes(q) ||
        agent.description.toLowerCase().includes(q) ||
        agent.networkName.toLowerCase().includes(q) ||
        agent.capabilities.some((cap) => cap.toLowerCase().includes(q)) ||
        agent.tags.some((tag) => tag.toLowerCase().includes(q))
      )
    })
  }, [agents, query, capabilityFilter, statusFilter])

  return (
    <div className="space-y-6">
      {/* Filter Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search agents by name, network, capability, or tag…"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={capabilityFilter}
              onChange={(e) => setCapabilityFilter(e.target.value)}
              aria-label="Filter by capability"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 focus:border-blue-500 focus:bg-white focus:outline-none"
            >
              <option value="all">All Capabilities</option>
              {allCapabilities.map((cap) => (
                <option key={cap} value={cap}>
                  {cap}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | ValidationBadgeState)}
              aria-label="Filter by validation status"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 focus:border-blue-500 focus:bg-white focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="validated">Validated</option>
              <option value="warnings">Warnings</option>
              <option value="failed">Failed</option>
              <option value="pending">Pending</option>
              <option value="unverified">Unverified</option>
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Showing <strong className="font-semibold text-slate-800">{filtered.length}</strong> of{' '}
            {agents.length} registered agents
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
            Seed entries sourced from agentic-web reference docs (unverified live until audited)
          </span>
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <Compass className="mx-auto h-10 w-10 text-slate-300" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">No matching agents found</h2>
          <p className="mt-1 text-sm text-slate-500">
            Try clearing your search or capability filter, or register a custom public agent URL.
          </p>
          <div className="mt-5 flex justify-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setQuery('')
                setCapabilityFilter('all')
                setStatusFilter('all')
              }}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Reset Filters
            </button>
            <Link
              to="/registry"
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Register Agent
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((agent) => (
            <article
              key={agent.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300 hover:shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-semibold text-slate-900">{agent.name}</h2>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
                      {agent.networkName}
                    </p>
                  </div>
                  <StatusBadge status={agent.validationStatus} />
                </div>

                <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-slate-600">
                  {agent.description}
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {agent.capabilities.map((cap) => (
                    <span
                      key={cap}
                      className="rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-700"
                    >
                      {cap}
                    </span>
                  ))}
                  {agent.isLocalOnly && (
                    <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-700">
                      Localhost only
                    </span>
                  )}
                  {agent.isDemoData && (
                    <span className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-500">
                      Seed data
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setSelectedAgent(agent)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  <Eye className="h-3.5 w-3.5" />
                  View Details
                </button>
                <Link
                  to={`/playground?agent=${encodeURIComponent(agent.id)}`}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-blue-700"
                >
                  <PlayCircle className="h-3.5 w-3.5" />
                  Launch Agent
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Details Modal */}
      {selectedAgent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="agent-detail-title"
          onClick={() => setSelectedAgent(null)}
        >
          <div
            className="custom-scrollbar max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 id="agent-detail-title" className="text-xl font-semibold text-slate-900">
                    {selectedAgent.name}
                  </h2>
                  <StatusBadge status={selectedAgent.validationStatus} />
                </div>
                <p className="mt-1 font-mono text-xs text-slate-500">{selectedAgent.networkUrl}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAgent(null)}
                aria-label="Close details"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-slate-600">{selectedAgent.description}</p>

            <dl className="mt-5 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-2">
              <div>
                <dt className="font-medium text-slate-500">Front Agent</dt>
                <dd className="mt-0.5 font-mono text-slate-900">{selectedAgent.frontMan}</dd>
              </div>
              <div>
                <dt className="font-medium text-slate-500">Peer Policy</dt>
                <dd className="mt-0.5 capitalize text-slate-900">{selectedAgent.peerMode}</dd>
              </div>
              <div>
                <dt className="font-medium text-slate-500">Bridge Sharing</dt>
                <dd className="mt-0.5 text-slate-900">
                  {selectedAgent.sharesBridge ? 'Action bridge declared' : 'Not declared'}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-slate-500">Source</dt>
                <dd className="mt-0.5 text-slate-900">{selectedAgent.sourceLabel || 'Custom URL'}</dd>
              </div>
            </dl>

            <div className="mt-5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Capabilities
              </h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {selectedAgent.capabilities.map((cap) => (
                  <span key={cap} className="rounded-lg bg-violet-50 px-2.5 py-1 text-xs font-medium text-violet-700">
                    {cap}
                  </span>
                ))}
              </div>
            </div>

            {selectedAgent.sampleQueries.length > 0 && (
              <div className="mt-5">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Sample Queries
                </h3>
                <ul className="mt-2 space-y-1.5 text-sm text-slate-600">
                  {selectedAgent.sampleQueries.map((sample) => (
                    <li key={sample} className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
                      {sample}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              {!selectedAgent.isLocalOnly && (
                <Link
                  to={`/validator?url=${encodeURIComponent(selectedAgent.manifestUrl)}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Validate Manifest
                </Link>
              )}
              {!selectedAgent.isLocalOnly && (
                <a
                  href={selectedAgent.siteUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ExternalLink className="h-4 w-4" />
                  Open Site
                </a>
              )}
              <Link
                to={`/playground?agent=${encodeURIComponent(selectedAgent.id)}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                <PlayCircle className="h-4 w-4" />
                Launch in Playground
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
