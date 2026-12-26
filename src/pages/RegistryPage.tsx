import {
  AlertCircle,
  Cable,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Database,
  Lock,
  Network,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { AgentDetailDrawer } from '../components/AgentDetailDrawer'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { RegisterAgentDrawer } from '../components/RegisterAgentDrawer'
import { RegistryActionMenu } from '../components/RegistryActionMenu'
import { StatCard } from '../components/StatCard'
import { StatusBadge } from '../components/StatusBadge'
import { useAgentHub } from '../context/AgentHubContext'
import { normalizeNetworkUrl } from '../services/discoveryService'
import type { RegisteredAgent, ValidationBadgeState } from '../types/agentic'

type SortOption = 'name-asc' | 'name-desc' | 'date-desc' | 'date-asc'
type PeerFilter = 'all' | RegisteredAgent['peerMode']
type SourceFilter = 'all' | 'seed' | 'user'

const PAGE_SIZE = 10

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

export function RegistryPage() {
  const { agents, stats, registerAgent, removeAgent, requestPeerConsent, addLog } = useAgentHub()

  const [registerOpen, setRegisterOpen] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [detailAgent, setDetailAgent] = useState<RegisteredAgent | null>(null)
  const [pendingDelete, setPendingDelete] = useState<RegisteredAgent | null>(null)
  const [notice, setNotice] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null)

  // Search, filters, sort & pagination
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | ValidationBadgeState>('all')
  const [peerFilter, setPeerFilter] = useState<PeerFilter>('all')
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all')
  const [sortBy, setSortBy] = useState<SortOption>('date-desc')
  const [page, setPage] = useState(1)

  const existingNetworkUrls = useMemo(
    () => new Set(agents.map((a) => normalizeNetworkUrl(a.networkUrl))),
    [agents],
  )

  const pendingOrUnverifiedCount = useMemo(
    () =>
      agents.filter(
        (a) => a.validationStatus === 'pending' || a.validationStatus === 'unverified',
      ).length,
    [agents],
  )
  const userRegisteredCount = useMemo(() => agents.filter((a) => !a.isDemoData).length, [agents])
  const bridgeDeclaredCount = useMemo(() => agents.filter((a) => a.sharesBridge).length, [agents])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const matches = agents.filter((agent) => {
      if (statusFilter !== 'all' && agent.validationStatus !== statusFilter) return false
      if (peerFilter !== 'all' && agent.peerMode !== peerFilter) return false
      if (sourceFilter === 'seed' && !agent.isDemoData) return false
      if (sourceFilter === 'user' && agent.isDemoData) return false
      if (!q) return true
      return (
        agent.name.toLowerCase().includes(q) ||
        agent.networkName.toLowerCase().includes(q) ||
        agent.frontMan.toLowerCase().includes(q) ||
        agent.networkUrl.toLowerCase().includes(q) ||
        agent.manifestUrl.toLowerCase().includes(q)
      )
    })

    return [...matches].sort((a, b) => {
      switch (sortBy) {
        case 'name-asc':
          return a.name.localeCompare(b.name)
        case 'name-desc':
          return b.name.localeCompare(a.name)
        case 'date-asc':
          return new Date(a.addedAt).getTime() - new Date(b.addedAt).getTime()
        case 'date-desc':
        default:
          return new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime()
      }
    })
  }, [agents, query, statusFilter, peerFilter, sourceFilter, sortBy])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pagedRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const hasActiveFilters = Boolean(
    query.trim() || statusFilter !== 'all' || peerFilter !== 'all' || sourceFilter !== 'all',
  )

  const resetFilters = () => {
    setQuery('')
    setStatusFilter('all')
    setPeerFilter('all')
    setSourceFilter('all')
    setPage(1)
  }

  const handleRefresh = () => {
    setRefreshing(true)
    window.setTimeout(() => {
      setRefreshing(false)
    }, 260)
  }

  const showNotice = (tone: 'ok' | 'warn', text: string) => {
    setNotice({ tone, text })
  }

  return (
    <div className="space-y-6">
      {/* 1. Page Header */}
      <header className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end dark:border-[#334155]">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-[#F1F5F9]">
            Agent Registry
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
            Manage browser-local Open Agentic Web network records, audit manifests, and register public endpoints with consent.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60 dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#263348]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setRegisterOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700 dark:bg-[#3B82F6] dark:hover:bg-blue-600"
          >
            <Plus className="h-4 w-4" />
            Register Agent
          </button>
        </div>
      </header>

      {/* Dismissible Notification Banner */}
      {notice && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
            notice.tone === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200'
              : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200'
          }`}
        >
          <span className="inline-flex items-center gap-2 font-medium">
            {notice.tone === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            {notice.text}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notification"
            className="rounded p-0.5 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 2. Registry Statistics (6 Actual Metrics) */}
      <section className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6" aria-label="Registry statistics">
        <StatCard label="Total" value={stats.totalAgents} helper="Registered" icon={Database} tone="blue" loading={refreshing} />
        <StatCard label="Validated" value={stats.validatedAgents} helper="User-audited" icon={ShieldCheck} tone="emerald" loading={refreshing} />
        <StatCard label="Pending / Unver." value={pendingOrUnverifiedCount} helper="Needs audit" icon={Clock} tone="amber" loading={refreshing} />
        <StatCard label="Seed Catalog" value={stats.seedAgentsCount} helper="Reference" icon={Lock} tone="slate" loading={refreshing} />
        <StatCard label="User-Registered" value={userRegisteredCount} helper="Added locally" icon={UserPlus} tone="violet" loading={refreshing} />
        <StatCard label="Bridge Declared" value={bridgeDeclaredCount} helper="actions.bridge" icon={Network} tone="blue" loading={refreshing} />
      </section>

      {/* 3. Search, Filter, Sort & Table Console */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-[#334155] dark:bg-[#1E293B]">
        {/* Toolbar */}
        <div className="space-y-3 border-b border-slate-100 p-4 dark:border-[#334155]">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setPage(1)
                }}
                placeholder="Search by agent name, network name, front agent, or URL…"
                aria-label="Search registry table"
                className="h-9.5 w-full rounded-xl border border-slate-200 bg-slate-50 pr-8 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-[#334155] dark:bg-[#162033] dark:text-[#F1F5F9]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('')
                    setPage(1)
                  }}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as 'all' | ValidationBadgeState)
                  setPage(1)
                }}
                aria-label="Filter by validation status"
                className="h-9.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none dark:border-[#334155] dark:bg-[#162033] dark:text-[#F1F5F9]"
              >
                <option value="all">All Statuses</option>
                <option value="validated">Validated</option>
                <option value="warnings">Warnings</option>
                <option value="failed">Failed</option>
                <option value="pending">Pending</option>
                <option value="unverified">Unverified</option>
              </select>

              <select
                value={peerFilter}
                onChange={(e) => {
                  setPeerFilter(e.target.value as PeerFilter)
                  setPage(1)
                }}
                aria-label="Filter by peer policy"
                className="h-9.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none dark:border-[#334155] dark:bg-[#162033] dark:text-[#F1F5F9]"
              >
                <option value="all">All Policies</option>
                <option value="closed">Closed</option>
                <option value="open">Open</option>
                <option value="unspecified">Unspecified</option>
              </select>

              <select
                value={sourceFilter}
                onChange={(e) => {
                  setSourceFilter(e.target.value as SourceFilter)
                  setPage(1)
                }}
                aria-label="Filter by data source"
                className="h-9.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none dark:border-[#334155] dark:bg-[#162033] dark:text-[#F1F5F9]"
              >
                <option value="all">All Sources</option>
                <option value="seed">Seed Catalog</option>
                <option value="user">User-Registered</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort networks"
                className="h-9.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none dark:border-[#334155] dark:bg-[#162033] dark:text-[#F1F5F9]"
              >
                <option value="date-desc">Newest First</option>
                <option value="date-asc">Oldest First</option>
                <option value="name-asc">Name (A–Z)</option>
                <option value="name-desc">Name (Z–A)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-[#94A3B8]">
            <div className="flex flex-wrap items-center gap-2">
              <span>
                Showing <strong className="font-semibold text-slate-900 dark:text-[#F1F5F9]">{filtered.length}</strong> of{' '}
                {agents.length} registered network{agents.length === 1 ? '' : 's'}
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-200 dark:bg-[#162033] dark:text-[#CBD5E1]"
                >
                  <X className="h-3 w-3" />
                  Clear filters
                </button>
              )}
            </div>
            <span className="text-[11px]">
              Validation verifies schema structure only — it does not guarantee trustworthiness.
            </span>
          </div>
        </div>

        {/* Table Body / Empty / Skeleton */}
        {refreshing ? (
          <div className="space-y-3 p-5" aria-busy="true">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-11 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-700/60" />
            ))}
          </div>
        ) : agents.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Database className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
            <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
              Your registry is empty
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8]">
              Register a public CORS-enabled Open Agentic Web network to begin inspecting and validating it.
            </p>
            <button
              type="button"
              onClick={() => setRegisterOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              Register Agent
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Search className="mx-auto h-9 w-9 text-slate-300 dark:text-slate-600" />
            <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
              No matching networks
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8]">
              Adjust or clear your search query and active filters.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9]"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase dark:border-[#334155] dark:bg-[#162033] dark:text-[#94A3B8]">
                <tr>
                  <th className="px-5 py-3">Agent Name</th>
                  <th className="hidden px-3 py-3 md:table-cell">Network</th>
                  <th className="hidden px-3 py-3 lg:table-cell">Front Agent</th>
                  <th className="px-3 py-3">Validation</th>
                  <th className="hidden px-3 py-3 md:table-cell">Peer Policy</th>
                  <th className="hidden px-3 py-3 xl:table-cell">Bridge</th>
                  <th className="hidden px-3 py-3 sm:table-cell">Source</th>
                  <th className="hidden px-3 py-3 xl:table-cell">Registered</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#273449]">
                {pagedRows.map((agent) => (
                  <tr
                    key={agent.id}
                    className="transition hover:bg-slate-50/80 dark:hover:bg-[#263348]/60"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div
                          aria-hidden="true"
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-[11px] font-bold ring-1 ring-inset ${
                            !agent.isDemoData
                              ? 'bg-blue-50 text-blue-700 ring-blue-200/70 dark:bg-[#3B82F6]/15 dark:text-blue-300 dark:ring-[#3B82F6]/30'
                              : 'bg-slate-100 text-slate-600 ring-slate-200 dark:bg-[#162033] dark:text-[#CBD5E1] dark:ring-[#334155]'
                          }`}
                        >
                          {getInitials(agent.name)}
                        </div>
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => setDetailAgent(agent)}
                            className="block truncate text-left font-semibold text-slate-900 hover:text-blue-600 dark:text-[#F1F5F9] dark:hover:text-blue-400"
                          >
                            {agent.name}
                          </button>
                          <p className="truncate font-mono text-[10.5px] text-slate-500 md:hidden dark:text-[#94A3B8]">
                            {agent.networkName}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="hidden px-3 py-3.5 font-mono text-[11px] text-slate-700 md:table-cell dark:text-[#CBD5E1]">
                      {agent.networkName}
                    </td>
                    <td className="hidden px-3 py-3.5 font-mono text-[11px] text-slate-600 lg:table-cell dark:text-[#94A3B8]">
                      {agent.frontMan}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5">
                      <StatusBadge status={agent.validationStatus} />
                    </td>
                    <td className="hidden whitespace-nowrap px-3 py-3.5 capitalize text-slate-600 md:table-cell dark:text-[#94A3B8]">
                      {agent.peerMode}
                    </td>
                    <td className="hidden whitespace-nowrap px-3 py-3.5 xl:table-cell">
                      {agent.sharesBridge ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-violet-50 px-2 py-0.5 text-[10.5px] font-medium text-violet-700 ring-1 ring-inset ring-violet-200/70 dark:bg-[#8B5CF6]/15 dark:text-violet-300 dark:ring-[#8B5CF6]/30">
                          <Cable className="h-3 w-3" />
                          Yes
                        </span>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-500">None</span>
                      )}
                    </td>
                    <td className="hidden whitespace-nowrap px-3 py-3.5 sm:table-cell">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase ring-1 ring-inset ${
                          agent.isDemoData
                            ? 'bg-slate-100 text-slate-500 ring-slate-200 dark:bg-[#0F172A] dark:text-[#94A3B8] dark:ring-[#334155]'
                            : 'bg-blue-50 text-blue-700 ring-blue-200/70 dark:bg-[#3B82F6]/15 dark:text-blue-300 dark:ring-[#3B82F6]/30'
                        }`}
                      >
                        {agent.isDemoData ? 'Seed' : 'User'}
                      </span>
                    </td>
                    <td className="hidden whitespace-nowrap px-3 py-3.5 font-mono text-[11px] text-slate-500 xl:table-cell dark:text-[#94A3B8]">
                      {new Date(agent.addedAt).toLocaleDateString()}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                      <RegistryActionMenu
                        agent={agent}
                        onViewDetails={setDetailAgent}
                        onCopyUrl={(item) =>
                          showNotice('ok', `Copied network URL for "${item.name}".`)
                        }
                        onRemove={setPendingDelete}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-600 dark:border-[#334155] dark:text-[#94A3B8]">
            <span>
              Page <strong className="font-semibold text-slate-900 dark:text-[#F1F5F9]">{safePage}</strong> of{' '}
              {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-[#334155] dark:bg-[#162033] dark:text-[#F1F5F9]"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-[#334155] dark:bg-[#162033] dark:text-[#F1F5F9]"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Registration Side Drawer (remounts cleanly on each open; preserves explicit consent & preview) */}
      {registerOpen && (
        <RegisterAgentDrawer
          open
          existingNetworkUrls={existingNetworkUrls}
          onClose={() => setRegisterOpen(false)}
          onRequestConsent={requestPeerConsent}
          onRegister={registerAgent}
          onLogDiscoveryError={(target, durationMs, error) =>
            addLog({
              agentName: target,
              action: 'Discovery fetch failed during registration',
              category: 'discovery',
              status: 'error',
              durationMs,
              details: error,
              isDemoData: false,
            })
          }
          onRegisteredSuccess={(agent) =>
            showNotice(
              'ok',
              `Registered "${agent.name}" (${agent.networkName}). Run Spec Validator to audit full rules.`,
            )
          }
        />
      )}

      {/* Network Details Drawer (with Copy buttons & optional manifest JSON) */}
      <AgentDetailDrawer
        agent={detailAgent}
        onClose={() => setDetailAgent(null)}
        isRegistered
      />

      {/* Removal Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Remove registered network?"
        description={
          pendingDelete
            ? `This removes "${pendingDelete.name}" from your browser-local AgentHub registry. The remote website is not affected.`
            : ''
        }
        confirmLabel="Remove Network"
        destructive
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            removeAgent(pendingDelete.id)
            showNotice('ok', `Removed "${pendingDelete.name}" from your local registry.`)
          }
          setPendingDelete(null)
        }}
      />
    </div>
  )
}
