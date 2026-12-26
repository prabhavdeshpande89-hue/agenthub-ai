import {
  AlertCircle,
  CheckCircle2,
  Compass,
  ExternalLink,
  Globe,
  Info,
  LayoutGrid,
  List,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AgentCard } from '../components/AgentCard'
import { AgentDetailDrawer } from '../components/AgentDetailDrawer'
import { StatusBadge } from '../components/StatusBadge'
import { useAgentHub } from '../context/AgentHubContext'
import {
  buildRegisteredAgentFromDiscovery,
  discoverAgentSite,
  normalizeNetworkUrl,
  parseTargetUrl,
} from '../services/discoveryService'
import type { DiscoveryFetchResult } from '../services/discoveryService'
import type { RegisteredAgent, ValidationBadgeState } from '../types/agentic'

type SortOption = 'name-asc' | 'name-desc' | 'date-desc' | 'date-asc' | 'status'
type BridgeFilter = 'all' | 'bridge' | 'none'
type SourceFilter = 'all' | 'seed' | 'user'
type PeerFilter = 'all' | RegisteredAgent['peerMode']

const STATUS_RANK: Record<ValidationBadgeState, number> = {
  validated: 0,
  warnings: 1,
  pending: 2,
  unverified: 3,
  failed: 4,
}

function CardSkeleton() {
  return (
    <div
      className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#334155] dark:bg-[#1E293B]"
      aria-busy="true"
    >
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-700" />
        <div className="flex-1 space-y-2">
          <div className="h-4 w-1/2 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
          <div className="h-3 w-1/3 animate-pulse rounded bg-slate-100 dark:bg-slate-700/60" />
        </div>
      </div>
      <div className="mt-4 space-y-2">
        <div className="h-3 w-full animate-pulse rounded bg-slate-100 dark:bg-slate-700/60" />
        <div className="h-3 w-5/6 animate-pulse rounded bg-slate-100 dark:bg-slate-700/60" />
      </div>
    </div>
  )
}

export function DiscoverPage() {
  const { agents, registerAgent, requestPeerConsent, addLog } = useAgentHub()

  // Search, filter & view state
  const [query, setQuery] = useState('')
  const [capabilityFilter, setCapabilityFilter] = useState('all')
  const [tagFilter, setTagFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | ValidationBadgeState>('all')
  const [peerFilter, setPeerFilter] = useState<PeerFilter>('all')
  const [bridgeFilter, setBridgeFilter] = useState<BridgeFilter>('all')
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all')
  const [sortBy, setSortBy] = useState<SortOption>('name-asc')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [selectedAgent, setSelectedAgent] = useState<RegisteredAgent | null>(null)

  // Live Network Discovery state
  const [discoverUrl, setDiscoverUrl] = useState('')
  const [discoverLoading, setDiscoverLoading] = useState(false)
  const [discoverError, setDiscoverError] = useState<string | null>(null)
  const [discoverCorsHint, setDiscoverCorsHint] = useState(false)
  const [liveResult, setLiveResult] = useState<DiscoveryFetchResult | null>(null)
  const [liveCandidate, setLiveCandidate] = useState<RegisteredAgent | null>(null)
  const [registerNotice, setRegisterNotice] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null)

  const allCapabilities = useMemo(() => {
    const set = new Set<string>()
    for (const agent of agents) {
      for (const cap of agent.capabilities) set.add(cap)
    }
    return Array.from(set).sort()
  }, [agents])

  const allTags = useMemo(() => {
    const set = new Set<string>()
    for (const agent of agents) {
      for (const tag of agent.tags) set.add(tag)
    }
    return Array.from(set).sort()
  }, [agents])

  const registeredUrlSet = useMemo(
    () => new Set(agents.map((a) => normalizeNetworkUrl(a.networkUrl))),
    [agents],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const matches = agents.filter((agent) => {
      if (statusFilter !== 'all' && agent.validationStatus !== statusFilter) return false
      if (capabilityFilter !== 'all' && !agent.capabilities.includes(capabilityFilter)) return false
      if (tagFilter !== 'all' && !agent.tags.includes(tagFilter)) return false
      if (peerFilter !== 'all' && agent.peerMode !== peerFilter) return false
      if (bridgeFilter === 'bridge' && !agent.sharesBridge) return false
      if (bridgeFilter === 'none' && agent.sharesBridge) return false
      if (sourceFilter === 'seed' && !agent.isDemoData) return false
      if (sourceFilter === 'user' && agent.isDemoData) return false
      if (!q) return true
      return (
        agent.name.toLowerCase().includes(q) ||
        agent.description.toLowerCase().includes(q) ||
        agent.networkName.toLowerCase().includes(q) ||
        agent.frontMan.toLowerCase().includes(q) ||
        agent.capabilities.some((cap) => cap.toLowerCase().includes(q)) ||
        agent.tags.some((tag) => tag.toLowerCase().includes(q))
      )
    })

    return [...matches].sort((a, b) => {
      switch (sortBy) {
        case 'name-desc':
          return b.name.localeCompare(a.name)
        case 'date-desc':
          return new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime()
        case 'date-asc':
          return new Date(a.addedAt).getTime() - new Date(b.addedAt).getTime()
        case 'status':
          return STATUS_RANK[a.validationStatus] - STATUS_RANK[b.validationStatus] || a.name.localeCompare(b.name)
        case 'name-asc':
        default:
          return a.name.localeCompare(b.name)
      }
    })
  }, [agents, query, capabilityFilter, tagFilter, statusFilter, peerFilter, bridgeFilter, sourceFilter, sortBy])

  const hasActiveFilters = Boolean(
    query.trim() ||
      capabilityFilter !== 'all' ||
      tagFilter !== 'all' ||
      statusFilter !== 'all' ||
      peerFilter !== 'all' ||
      bridgeFilter !== 'all' ||
      sourceFilter !== 'all',
  )

  const resetFilters = () => {
    setQuery('')
    setCapabilityFilter('all')
    setTagFilter('all')
    setStatusFilter('all')
    setPeerFilter('all')
    setBridgeFilter('all')
    setSourceFilter('all')
  }

  const runLiveDiscovery = async (event?: FormEvent) => {
    event?.preventDefault()
    const raw = discoverUrl.trim()
    setDiscoverError(null)
    setDiscoverCorsHint(false)
    setRegisterNotice(null)
    setLiveResult(null)
    setLiveCandidate(null)

    if (!raw) {
      setDiscoverError('Enter a public HTTPS site, manifest, or network URL to discover.')
      return
    }

    let parsed: ReturnType<typeof parseTargetUrl>
    try {
      parsed = parseTargetUrl(raw)
    } catch (err) {
      setDiscoverError(err instanceof Error ? err.message : 'Invalid URL format.')
      return
    }

    const targetOrigin = new URL(parsed.manifestUrl).origin
    if (typeof window !== 'undefined' && targetOrigin !== window.location.origin) {
      const decision = await requestPeerConsent({
        kind: 'network',
        peerLabel: new URL(parsed.manifestUrl).hostname,
        peerOrigin: targetOrigin,
        requestText: `Fetch public agent-manifest.json and declared network JSON from ${parsed.manifestUrl} (credentials omitted). Your API key will NOT be sent.`,
      })
      if (decision === 'decline') {
        setDiscoverError(`Consent declined. No network request was sent to ${targetOrigin}.`)
        return
      }
    }

    setDiscoverLoading(true)
    const result = await discoverAgentSite(raw)
    setDiscoverLoading(false)

    if (!result.ok) {
      setDiscoverError(result.error || 'Discovery request failed.')
      setDiscoverCorsHint(Boolean(result.corsHint))
      addLog({
        agentName: targetOrigin,
        action: 'Live network discovery failed',
        category: 'discovery',
        status: 'error',
        durationMs: result.durationMs,
        details: result.error,
        isDemoData: false,
      })
      return
    }

    const candidate = buildRegisteredAgentFromDiscovery(result)
    setLiveResult(result)
    setLiveCandidate(candidate)
    addLog({
      agentName: candidate?.name || targetOrigin,
      action: `Discovered network "${result.requestedNetworkName || 'default'}"`,
      category: 'discovery',
      status: 'success',
      durationMs: result.durationMs,
      details: result.manifestUrl,
      isDemoData: false,
    })
  }

  const handleRegisterAgent = (agent: RegisteredAgent) => {
    const res = registerAgent(agent)
    if (res.added) {
      setRegisterNotice({ tone: 'ok', text: `Registered "${agent.name}" into your browser-local registry.` })
    } else {
      setRegisterNotice({ tone: 'warn', text: res.reason || 'This network is already registered.' })
    }
  }

  const liveAlreadyRegistered = liveCandidate
    ? registeredUrlSet.has(normalizeNetworkUrl(liveCandidate.networkUrl))
    : false

  return (
    <div className="space-y-6">
      {/* 1. Page Header */}
      <header className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end dark:border-[#334155]">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-[#F1F5F9]">
            Discover Agents
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
            Decentralized directory for exploring published Open Agentic Web manifests, capabilities, and live network definitions.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 font-mono text-xs font-medium text-blue-700 ring-1 ring-inset ring-blue-200/80 dark:bg-[#3B82F6]/15 dark:text-blue-300 dark:ring-[#3B82F6]/30">
            <Compass className="h-3.5 w-3.5" />
            {agents.length} networks available
          </span>
        </div>
      </header>

      {/* 2. Live Network Discovery Form */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 dark:border-[#334155] dark:bg-[#1E293B]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600 ring-1 ring-inset ring-violet-200/70 dark:bg-[#8B5CF6]/15 dark:text-violet-400 dark:ring-[#8B5CF6]/30">
              <Globe className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                Live Network Discovery
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                Fetch a live <code className="font-mono text-[11px]">agent-manifest.json</code> and network JSON from any public HTTPS URL (consent-gated for external origins).
              </p>
            </div>
          </div>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-medium text-slate-600 dark:bg-[#162033] dark:text-[#94A3B8]">
            §3.2 Discovery
          </span>
        </div>

        <form onSubmit={(e) => void runLiveDiscovery(e)} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Globe className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={discoverUrl}
              onChange={(e) => {
                setDiscoverUrl(e.target.value)
                if (discoverError) setDiscoverError(null)
              }}
              placeholder="https://peer.example/agent_network or https://peer.example/agent-manifest.json"
              aria-label="Website URL for live network discovery"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pr-4 pl-10 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-[#334155] dark:bg-[#162033] dark:text-[#F1F5F9]"
            />
          </div>
          <button
            type="submit"
            disabled={discoverLoading}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-60 dark:bg-[#3B82F6] dark:hover:bg-blue-600"
          >
            {discoverLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            {discoverLoading ? 'Discovering…' : 'Discover'}
          </button>
        </form>

        {/* Loading skeleton */}
        {discoverLoading && (
          <div className="mt-4">
            <CardSkeleton />
          </div>
        )}

        {/* Error state with Retry */}
        {discoverError && !discoverLoading && (
          <div className="mt-4 flex flex-col justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 text-xs text-rose-800 sm:flex-row sm:items-center dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium">{discoverError}</p>
                {discoverCorsHint && (
                  <p className="mt-1 text-[11px] opacity-90">
                    Tip: Ensure the remote server serves <code className="font-mono">Access-Control-Allow-Origin: *</code> on both manifest and network JSON.
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void runLiveDiscovery()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-500/40 dark:bg-[#0F172A] dark:text-rose-300"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        )}

        {/* Live Discovered Network Result */}
        {liveResult && liveCandidate && !discoverLoading && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/10">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    {liveCandidate.name}
                  </h4>
                  <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-emerald-800 uppercase dark:bg-emerald-500/20 dark:text-emerald-300">
                    Live Fetched · {liveResult.durationMs}ms
                  </span>
                  {liveAlreadyRegistered && (
                    <span className="rounded-md bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-800 dark:bg-[#3B82F6]/20 dark:text-blue-300">
                      Already in Registry
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-[#CBD5E1]">
                  {liveCandidate.description}
                </p>
              </div>
              <StatusBadge status="pending" label="Not Yet Audited" />
            </div>

            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 font-mono text-[11px] text-slate-600 dark:text-[#94A3B8]">
              <span>network: {liveCandidate.networkName}</span>
              <span>front_man: {liveCandidate.frontMan}</span>
              <span>peer_policy: {liveCandidate.peerMode}</span>
              <span>bridge: {liveCandidate.sharesBridge ? 'declared' : 'none'}</span>
              {liveCandidate.agentCount > 0 && <span>agents: {liveCandidate.agentCount}</span>}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px]">
              <a
                href={liveResult.manifestUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-mono text-blue-700 hover:underline dark:text-blue-400"
              >
                agent-manifest.json
                <ExternalLink className="h-3 w-3" />
              </a>
              {liveResult.networkJsonUrl && (
                <a
                  href={liveResult.networkJsonUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-blue-700 hover:underline dark:text-blue-400"
                >
                  network JSON
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-emerald-200/80 pt-3 dark:border-emerald-500/20">
              <button
                type="button"
                onClick={() => handleRegisterAgent(liveCandidate)}
                disabled={liveAlreadyRegistered}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-medium text-white transition hover:bg-blue-700 disabled:opacity-50 dark:bg-[#3B82F6]"
              >
                <Plus className="h-3.5 w-3.5" />
                {liveAlreadyRegistered ? 'Registered' : 'Register Agent'}
              </button>
              <Link
                to={`/validator?url=${encodeURIComponent(liveResult.manifestUrl)}`}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9]"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                Validate Network
              </Link>
              <button
                type="button"
                onClick={() => setSelectedAgent(liveCandidate)}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9]"
              >
                View Details
              </button>
            </div>

            {registerNotice && (
              <p
                className={`mt-2.5 text-xs font-medium ${
                  registerNotice.tone === 'ok'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {registerNotice.text}
              </p>
            )}
          </div>
        )}
      </section>

      {/* 3. Search, Filters, Sort & View Mode Toolbar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 dark:border-[#334155] dark:bg-[#1E293B]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by agent, network, front agent, capability, or tag…"
              aria-label="Search agent directory"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pr-9 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-[#334155] dark:bg-[#162033] dark:text-[#F1F5F9]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-[#F1F5F9]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort agents"
              className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none dark:border-[#334155] dark:bg-[#162033] dark:text-[#F1F5F9]"
            >
              <option value="name-asc">Sort: Name (A–Z)</option>
              <option value="name-desc">Sort: Name (Z–A)</option>
              <option value="date-desc">Sort: Newest Added</option>
              <option value="date-asc">Sort: Oldest Added</option>
              <option value="status">Sort: Validation Status</option>
            </select>

            <div
              className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-[#334155] dark:bg-[#162033]"
              role="group"
              aria-label="Directory view mode"
            >
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-pressed={viewMode === 'grid'}
                aria-label="Grid view"
                className={`rounded-lg p-1.5 transition ${
                  viewMode === 'grid'
                    ? 'bg-white text-blue-600 shadow-xs ring-1 ring-slate-200 dark:bg-[#1E293B] dark:text-blue-400 dark:ring-[#334155]'
                    : 'text-slate-500 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-pressed={viewMode === 'list'}
                aria-label="List view"
                className={`rounded-lg p-1.5 transition ${
                  viewMode === 'list'
                    ? 'bg-white text-blue-600 shadow-xs ring-1 ring-slate-200 dark:bg-[#1E293B] dark:text-blue-400 dark:ring-[#334155]'
                    : 'text-slate-500 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
                }`}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Multi-facet filter row */}
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          <select
            value={capabilityFilter}
            onChange={(e) => setCapabilityFilter(e.target.value)}
            aria-label="Filter by capability"
            className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none dark:border-[#334155] dark:bg-[#162033] dark:text-[#F1F5F9]"
          >
            <option value="all">All Capabilities</option>
            {allCapabilities.map((cap) => (
              <option key={cap} value={cap}>
                {cap}
              </option>
            ))}
          </select>

          <select
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            aria-label="Filter by tag"
            className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none dark:border-[#334155] dark:bg-[#162033] dark:text-[#F1F5F9]"
          >
            <option value="all">All Tags</option>
            {allTags.map((tag) => (
              <option key={tag} value={tag}>
                #{tag}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ValidationBadgeState)}
            aria-label="Filter by validation status"
            className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none dark:border-[#334155] dark:bg-[#162033] dark:text-[#F1F5F9]"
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
            onChange={(e) => setPeerFilter(e.target.value as PeerFilter)}
            aria-label="Filter by peer policy"
            className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none dark:border-[#334155] dark:bg-[#162033] dark:text-[#F1F5F9]"
          >
            <option value="all">All Peer Policies</option>
            <option value="closed">Closed</option>
            <option value="open">Open</option>
            <option value="unspecified">Unspecified</option>
          </select>

          <select
            value={bridgeFilter}
            onChange={(e) => setBridgeFilter(e.target.value as BridgeFilter)}
            aria-label="Filter by bridge availability"
            className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none dark:border-[#334155] dark:bg-[#162033] dark:text-[#F1F5F9]"
          >
            <option value="all">Bridge: All</option>
            <option value="bridge">Bridge Declared</option>
            <option value="none">No Bridge</option>
          </select>

          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as SourceFilter)}
            aria-label="Filter by data source"
            className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none dark:border-[#334155] dark:bg-[#162033] dark:text-[#F1F5F9]"
          >
            <option value="all">Source: All</option>
            <option value="seed">Seed Catalog</option>
            <option value="user">User-Registered</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-[#94A3B8]">
          <div className="flex flex-wrap items-center gap-2.5">
            <span>
              Showing <strong className="font-semibold text-slate-900 dark:text-[#F1F5F9]">{filtered.length}</strong> of{' '}
              {agents.length} networks
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 transition hover:bg-slate-200 dark:bg-[#162033] dark:text-[#CBD5E1] dark:hover:bg-[#263348]"
              >
                <X className="h-3 w-3" />
                Clear filters
              </button>
            )}
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px]">
            <Info className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            Static seed entries are reference metadata — validation does not establish trustworthiness.
          </span>
        </div>
      </section>

      {/* 4. Directory Results (Grid or Compact List) */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-[#334155] dark:bg-[#1E293B]">
          <Compass className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
          <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
            No matching agents found
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
            Try clearing your search or filters, or discover a live public agent network above.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9]"
              >
                Clear Filters
              </button>
            )}
            <Link
              to="/registry"
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 dark:bg-[#3B82F6]"
            >
              Manage Registry
            </Link>
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((agent) => (
            <AgentCard
              key={agent.id}
              agent={agent}
              viewMode="grid"
              onViewDetails={setSelectedAgent}
              isRegistered
            />
          ))}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((agent) => (
            <AgentCard
              key={agent.id}
              agent={agent}
              viewMode="list"
              onViewDetails={setSelectedAgent}
              isRegistered
            />
          ))}
        </div>
      )}

      {/* 5. Agent Details Slide-Over Drawer */}
      <AgentDetailDrawer
        agent={selectedAgent}
        onClose={() => setSelectedAgent(null)}
        onRegister={
          selectedAgent && liveCandidate && selectedAgent.id === liveCandidate.id
            ? handleRegisterAgent
            : undefined
        }
        isRegistered={
          selectedAgent
            ? registeredUrlSet.has(selectedAgent.networkUrl.replace(/\/$/, '').toLowerCase())
            : true
        }
      />
    </div>
  )
}
