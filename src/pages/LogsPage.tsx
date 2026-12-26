import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cpu,
  Download,
  Eye,
  FileSpreadsheet,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Wrench,
  XCircle,
} from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { StatusBadge } from '../components/StatusBadge'
import { ExecutionWaterfall } from '../components/logs/ExecutionWaterfall'
import { LogDetailsDrawer } from '../components/logs/LogDetailsDrawer'
import { LogsCharts } from '../components/logs/LogsCharts'
import { useAgentHub } from '../context/AgentHubContext'
import { llmConfigStore } from '../services/llmConfigStore'
import {
  buildLogsCsv,
  computeLogsKpis,
  extractNetworkName,
  extractToolName,
  filterByDateRange,
  isBusinessRejection,
  sanitizeLogForExport,
} from '../services/logsAnalytics'
import type { DateRangeKey, SortKey, SourceFilterKey } from '../services/logsAnalytics'
import type { ActivityLogEntry, ActivityStatus } from '../types/agentic'

const ObservabilityGlobe3D = lazy(() => import('../components/logs/ObservabilityGlobe3D'))

const PAGE_SIZE = 10

function GlobeFallback({ active }: { active: boolean }) {
  return (
    <div className="relative flex h-full w-full items-center justify-center">
      <span
        className={`h-24 w-24 rounded-full border border-dashed border-cyan-400/70 ${
          active ? 'animate-radar-spin' : 'animate-orb-spin'
        }`}
      />
      <span className="absolute h-14 w-14 rounded-full border border-violet-400/50" />
      <Activity className="absolute h-6 w-6 text-blue-500" />
    </div>
  )
}

function useAnimatedNumber(target: number | null): string {
  const [val, setVal] = useState(target ?? 0)
  useEffect(() => {
    if (target === null) return
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      if (reduced || target === 0) {
        setVal(target)
        return
      }
      const p = Math.min(1, (now - start) / 420)
      setVal(Math.round(target * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = window.requestAnimationFrame(tick)
    }
    raf = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(raf)
  }, [target])
  return target === null ? '—' : String(val)
}

function KpiTile({
  label,
  value,
  sub,
  icon: Icon,
  accentClass,
}: {
  label: string
  value: number | null
  sub: string
  icon: typeof Activity
  accentClass: string
}) {
  const animVal = useAnimatedNumber(value)
  return (
    <div className="group rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm dark:border-slate-700/80 dark:bg-[#1e293b]">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</p>
        <span className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${accentClass}`}>
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
      <p className="mt-1.5 font-mono text-2xl font-bold leading-none text-slate-900 dark:text-white">
        {animVal}
        {label === 'Avg Duration' && value !== null ? (
          <span className="ml-0.5 text-xs font-medium text-slate-400">ms</span>
        ) : null}
      </p>
      <p className="mt-1 truncate text-[10px] text-slate-400">{sub}</p>
    </div>
  )
}

export function LogsPage() {
  const { logs, clearLogs, byokReady, llmSettings, confirmedPeers } = useAgentHub()
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | ActivityStatus>('all')
  const [agentFilter, setAgentFilter] = useState<string>('all')
  const [toolFilter, setToolFilter] = useState<string>('all')
  const [dateRange, setDateRange] = useState<DateRangeKey>('all')
  const [sourceFilter, setSourceFilter] = useState<SourceFilterKey>('all')
  const [sortBy, setSortBy] = useState<SortKey>('newest')
  const [page, setPage] = useState(1)
  const [selectedEntry, setSelectedEntry] = useState<ActivityLogEntry | null>(null)
  const [confirmClearOpen, setConfirmClearOpen] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [webglFailed, setWebglFailed] = useState(false)

  const uniqueAgents = useMemo(
    () => Array.from(new Set(logs.map((l) => l.agentName))).sort((a, b) => a.localeCompare(b)),
    [logs],
  )
  const uniqueTools = useMemo(() => {
    const set = new Set<string>()
    for (const l of logs) {
      const t = extractToolName(l)
      if (t) set.add(t)
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [logs])

  const dateScoped = useMemo(() => filterByDateRange(logs, dateRange), [logs, dateRange])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = dateScoped.filter((entry) => {
      if (statusFilter !== 'all' && entry.status !== statusFilter) return false
      if (agentFilter !== 'all' && entry.agentName !== agentFilter) return false
      if (toolFilter !== 'all' && extractToolName(entry) !== toolFilter) return false
      if (sourceFilter === 'real' && entry.isDemoData) return false
      if (sourceFilter === 'demo' && !entry.isDemoData) return false
      if (!q) return true
      const net = extractNetworkName(entry)
      return (
        entry.id.toLowerCase().includes(q) ||
        entry.agentName.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        net.toLowerCase().includes(q) ||
        (entry.details?.toLowerCase().includes(q) ?? false) ||
        entry.category.toLowerCase().includes(q)
      )
    })

    return [...list].sort((a, b) => {
      if (sortBy === 'oldest') return Date.parse(a.timestamp) - Date.parse(b.timestamp)
      if (sortBy === 'duration-desc') return (b.durationMs ?? -1) - (a.durationMs ?? -1)
      if (sortBy === 'duration-asc') return (a.durationMs ?? Number.MAX_SAFE_INTEGER) - (b.durationMs ?? Number.MAX_SAFE_INTEGER)
      return Date.parse(b.timestamp) - Date.parse(a.timestamp)
    })
  }, [dateScoped, query, statusFilter, agentFilter, toolFilter, sourceFilter, sortBy])

  const kpis = useMemo(() => computeLogsKpis(filtered), [filtered])
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const paginated = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage],
  )

  const hasFilters =
    Boolean(query.trim()) ||
    statusFilter !== 'all' ||
    agentFilter !== 'all' ||
    toolFilter !== 'all' ||
    dateRange !== 'all' ||
    sourceFilter !== 'all' ||
    sortBy !== 'newest'

  const resetFilters = () => {
    setQuery('')
    setStatusFilter('all')
    setAgentFilter('all')
    setToolFilter('all')
    setDateRange('all')
    setSourceFilter('all')
    setSortBy('newest')
    setPage(1)
  }

  const handleRefresh = () => {
    setRefreshing(true)
    window.setTimeout(() => setRefreshing(false), 360)
  }

  const handleExportJson = () => {
    const activeKey = llmConfigStore.getSnapshot().apiKey
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      note: 'Client-side AgentHub AI activity log export. API keys are never recorded in logs.',
      entries: filtered.map((e) => sanitizeLogForExport(e, activeKey)),
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `agenthub-activity-logs-${Date.now()}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  const handleExportCsv = () => {
    const activeKey = llmConfigStore.getSnapshot().apiKey
    const csv = buildLogsCsv(filtered, activeKey)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `agenthub-activity-logs-${Date.now()}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      {/* 1. Premium Monitoring Hero + Compact 3D Graphic */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-white via-cyan-50/40 to-violet-50/55 p-6 shadow-xs dark:border-slate-700/80 dark:from-[#0f172a] dark:via-[#0f1e36] dark:to-[#1b1838]">
        <div
          aria-hidden="true"
          className="validator-grid-bg pointer-events-none absolute inset-0 opacity-65"
        />
        <div className="relative grid items-center gap-6 md:grid-cols-12">
          <div className="md:col-span-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/85 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 backdrop-blur dark:border-slate-700 dark:bg-slate-900/75 dark:text-slate-200">
                <span
                  className={`h-2 w-2 rounded-full ${
                    kpis.hasActivePending ? 'animate-ping bg-cyan-500' : 'bg-emerald-500'
                  }`}
                />
                {kpis.hasActivePending ? 'Active executions pending' : 'Runtime Standby'}
              </span>
              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-700 ring-1 ring-blue-200/70 dark:bg-blue-500/15 dark:text-sky-300 dark:ring-blue-500/30">
                {byokReady ? `BYOK (${llmSettings.providerId})` : 'Zero-key mode'}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {confirmedPeers.length} confirmed peer(s)
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Activity Logs &amp; Observability
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Monitor real browser executions, tool calls, validation audits, and timings recorded locally in this browser. Demo catalog entries are always clearly labelled.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <select
                value={dateRange}
                onChange={(e) => {
                  setDateRange(e.target.value as DateRangeKey)
                  setPage(1)
                }}
                aria-label="Filter by date range"
                className="rounded-xl border border-slate-200 bg-white/90 px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-200"
              >
                <option value="all">All Time</option>
                <option value="24h">Last 24 Hours</option>
                <option value="7d">Last 7 Days</option>
                <option value="30d">Last 30 Days</option>
              </select>

              <button
                type="button"
                onClick={handleRefresh}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-white dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-200"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                Refresh
              </button>

              <button
                type="button"
                onClick={handleExportJson}
                disabled={filtered.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                Export JSON
              </button>

              <button
                type="button"
                onClick={handleExportCsv}
                disabled={filtered.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-white disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-200"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Export CSV
              </button>

              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                disabled={logs.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white/90 px-3 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-40 dark:border-rose-500/35 dark:bg-slate-900/80 dark:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear Logs
              </button>
            </div>
          </div>

          <div className="relative flex h-40 flex-col items-center justify-center md:col-span-4 md:h-44">
            {webglFailed ? (
              <GlobeFallback active={kpis.hasActivePending} />
            ) : (
              <Suspense fallback={<GlobeFallback active={kpis.hasActivePending} />}>
                <ObservabilityGlobe3D
                  activePending={kpis.hasActivePending}
                  onWebGLError={() => setWebglFailed(true)}
                />
              </Suspense>
            )}
            <span className="mt-1 rounded-full bg-white/75 px-2 py-0.5 text-[9px] font-medium text-slate-500 backdrop-blur dark:bg-slate-900/70 dark:text-slate-400">
              {kpis.hasActivePending ? 'Live activity pulse' : 'Ambient graphic (idle)'}
            </span>
          </div>
        </div>
      </section>

      {/* 2. Animated KPI Statistics */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
        <KpiTile
          label="Total Executions"
          value={kpis.total}
          sub={`${kpis.realCount} real · ${kpis.demoCount} demo`}
          icon={Activity}
          accentClass="bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400"
        />
        <KpiTile
          label="Successful"
          value={kpis.success}
          sub={kpis.total > 0 ? `${Math.round((kpis.success / kpis.total) * 100)}% of filtered` : 'No data'}
          icon={CheckCircle2}
          accentClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400"
        />
        <KpiTile
          label="Failed"
          value={kpis.error}
          sub="Error status entries"
          icon={XCircle}
          accentClass="bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400"
        />
        <KpiTile
          label="Warnings"
          value={kpis.warning}
          sub="Warn / cancelled"
          icon={AlertTriangle}
          accentClass="bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400"
        />
        <KpiTile
          label="Avg Duration"
          value={kpis.avgDurationMs}
          sub="Measured entries only"
          icon={Clock}
          accentClass="bg-cyan-50 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-400"
        />
        <KpiTile
          label="Agent Calls"
          value={kpis.agentCalls}
          sub="Runtime & collab"
          icon={Cpu}
          accentClass="bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400"
        />
        <KpiTile
          label="Tool Calls"
          value={kpis.toolCalls}
          sub="website_* actions"
          icon={Wrench}
          accentClass="bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400"
        />
        <KpiTile
          label="LLM Requests"
          value={kpis.llmRequests}
          sub="Logged model turns"
          icon={Sparkles}
          accentClass="bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400"
        />
      </section>

      {/* 3. Interactive Analytics Charts */}
      <LogsCharts logs={filtered} />

      {/* 4. Execution Waterfall Timeline */}
      <ExecutionWaterfall logs={filtered} onSelect={setSelectedEntry} />

      {/* 5. Multi-Facet Search & Filter Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]">
        <div className="grid gap-2.5 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              aria-label="Search activity logs"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setPage(1)
              }}
              placeholder="Search action, agent, network, or ID…"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'all' | ActivityStatus)
              setPage(1)
            }}
            aria-label="Filter by status"
            className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-700 md:col-span-2 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200"
          >
            <option value="all">All Statuses</option>
            <option value="success">Success</option>
            <option value="warning">Warning</option>
            <option value="error">Error</option>
            <option value="pending">Pending</option>
            <option value="preview">Preview</option>
          </select>

          <select
            value={agentFilter}
            onChange={(e) => {
              setAgentFilter(e.target.value)
              setPage(1)
            }}
            aria-label="Filter by agent"
            className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-700 md:col-span-2 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200"
          >
            <option value="all">All Agents</option>
            {uniqueAgents.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>

          <select
            value={toolFilter}
            onChange={(e) => {
              setToolFilter(e.target.value)
              setPage(1)
            }}
            aria-label="Filter by tool"
            className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-700 md:col-span-2 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200"
          >
            <option value="all">All Tools</option>
            {uniqueTools.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>

          <select
            value={sourceFilter}
            onChange={(e) => {
              setSourceFilter(e.target.value as SourceFilterKey)
              setPage(1)
            }}
            aria-label="Filter by source"
            className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-700 md:col-span-2 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200"
          >
            <option value="all">Real + Demo</option>
            <option value="real">Real Only</option>
            <option value="demo">Demo Only</option>
          </select>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-500 dark:text-slate-400">
              Showing <strong className="font-mono text-slate-800 dark:text-slate-100">{filtered.length}</strong> of{' '}
              <span className="font-mono">{logs.length}</span> entries
            </span>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <RotateCcw className="h-3 w-3" />
                Clear filters
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="logs-sort" className="text-[11px] text-slate-400">Sort:</label>
            <select
              id="logs-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="duration-desc">Longest Duration</option>
              <option value="duration-asc">Shortest Duration</option>
            </select>
          </div>
        </div>
      </div>

      {/* 6. Professional Activity Logs Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5 dark:border-slate-700/70">
          <div className="flex items-center gap-2">
            <Activity className="h-4.5 w-4.5 text-blue-600 dark:text-blue-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Execution &amp; Platform Activity ({filtered.length})
            </h2>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            API keys &amp; authorization headers are never written to logs
          </span>
        </div>

        {refreshing ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
            ))}
          </div>
        ) : paginated.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Activity className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
            <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
              No activity logs match
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Try resetting your filters, or run a discovery, validation, or zero-key tool action.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-3 py-3">Agent</th>
                  <th className="hidden px-3 py-3 lg:table-cell">Network</th>
                  <th className="px-3 py-3">Timestamp</th>
                  <th className="px-3 py-3 text-right">Duration</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="hidden px-3 py-3 sm:table-cell">Source</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                {paginated.map((entry) => {
                  const rejectedOutcome = isBusinessRejection(entry)
                  return (
                    <tr
                      key={entry.id}
                      className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/60"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-[10px] text-slate-400">
                        {entry.id.slice(0, 12)}
                      </td>
                      <td className="max-w-xs px-4 py-3">
                        <p className="truncate font-medium text-slate-800 dark:text-slate-100">
                          {entry.action}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] capitalize text-slate-400">{entry.category}</span>
                          {rejectedOutcome && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                              Outcome: Refused / Duplicate
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 font-mono text-[11px] font-medium text-slate-700 dark:text-slate-200">
                        {entry.agentName}
                      </td>
                      <td className="hidden whitespace-nowrap px-3 py-3 font-mono text-[11px] text-slate-500 lg:table-cell dark:text-slate-400">
                        {extractNetworkName(entry)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {new Date(entry.timestamp).toLocaleString()}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-mono text-[11px] text-slate-600 dark:text-slate-300">
                        {entry.durationMs === null ? '—' : `${entry.durationMs} ms`}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <StatusBadge status={entry.status} />
                      </td>
                      <td className="hidden whitespace-nowrap px-3 py-3 sm:table-cell">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            entry.isDemoData
                              ? 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                              : 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-sky-300'
                          }`}
                        >
                          {entry.isDemoData ? 'Demo' : 'Real'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedEntry(entry)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-blue-300 hover:text-blue-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-blue-500"
                        >
                          <Eye className="h-3 w-3" />
                          View
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-500 dark:border-slate-700/70">
            <span>
              Page <strong className="text-slate-800 dark:text-slate-100">{safePage}</strong> of {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>

      <LogDetailsDrawer entry={selectedEntry} onClose={() => setSelectedEntry(null)} />

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear all activity logs?"
        description="This permanently clears your browser-local activity log history."
        confirmLabel="Clear Logs"
        destructive
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          clearLogs()
          setSelectedEntry(null)
          setConfirmClearOpen(false)
        }}
      />
    </div>
  )
}
