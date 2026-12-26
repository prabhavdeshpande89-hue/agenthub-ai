import {
  Activity,
  ArrowRight,
  Bot,
  CheckCircle2,
  Compass,
  Cpu,
  Database,
  Info,
  KeyRound,
  Network,
  PlayCircle,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  UserPlus,
  Zap,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ExecutionActivityChart,
  ExecutionDistributionChart,
  SeedVsUserChart,
  ValidationDonutChart,
} from '../components/DashboardCharts'
import { StatCard } from '../components/StatCard'
import { StatusBadge } from '../components/StatusBadge'
import { useAgentHub } from '../context/AgentHubContext'
import { LLM_PROVIDER_PRESETS } from '../data/seedData'

const LOCAL_AGENTS = ['task_coordinator', 'discovery_agent', 'validation_agent'] as const
const LOCAL_TOOLS_COUNT = 7

export function DashboardPage() {
  const {
    agents,
    logs,
    stats,
    llmSettings,
    byokReady,
    runtimeConfig,
    runtimeService,
    confirmedPeers,
  } = useAgentHub()

  const [refreshing, setRefreshing] = useState(false)
  const [manifestCheck, setManifestCheck] = useState<{
    status: 'idle' | 'ok' | 'error'
    detail: string
  }>({ status: 'idle', detail: 'Not probed in this view' })
  const [lastRefreshed, setLastRefreshed] = useState<string | null>(null)

  const checkLocalManifest = useCallback(async (withSkeleton: boolean) => {
    if (withSkeleton) setRefreshing(true)
    const started = performance.now()
    try {
      const resp = await fetch('/agent-manifest.json', { cache: 'no-store' })
      if (!resp.ok) {
        setManifestCheck({ status: 'error', detail: `HTTP ${resp.status}` })
      } else {
        const data = (await resp.json()) as { networks?: Array<{ name?: string; front_man?: string }> }
        const entry = data.networks?.[0]
        setManifestCheck({
          status: 'ok',
          detail: entry?.name
            ? `200 OK · ${entry.name} (${entry.front_man || 'front_man'})`
            : '200 OK',
        })
      }
    } catch (err) {
      setManifestCheck({
        status: 'error',
        detail: err instanceof Error ? err.message : 'Probe failed',
      })
    } finally {
      const elapsed = performance.now() - started
      if (withSkeleton) {
        const remaining = Math.max(0, 260 - elapsed)
        if (remaining > 0) {
          await new Promise((r) => window.setTimeout(r, remaining))
        }
        setRefreshing(false)
      }
      setLastRefreshed(new Date().toISOString())
    }
  }, [])

  useEffect(() => {
    let active = true
    fetch('/agent-manifest.json', { cache: 'no-store' })
      .then(async (resp) => {
        if (!active) return
        if (!resp.ok) {
          setManifestCheck({ status: 'error', detail: `HTTP ${resp.status}` })
          return
        }
        const data = (await resp.json()) as { networks?: Array<{ name?: string; front_man?: string }> }
        if (!active) return
        const entry = data.networks?.[0]
        setManifestCheck({
          status: 'ok',
          detail: entry?.name
            ? `200 OK · ${entry.name} (${entry.front_man || 'front_man'})`
            : '200 OK',
        })
        setLastRefreshed(new Date().toISOString())
      })
      .catch((err) => {
        if (!active) return
        setManifestCheck({
          status: 'error',
          detail: err instanceof Error ? err.message : 'Probe failed',
        })
        setLastRefreshed(new Date().toISOString())
      })
    return () => {
      active = false
    }
  }, [])

  const userRegisteredCount = agents.filter((a) => !a.isDemoData).length
  const bridgeDeclaredCount = agents.filter((a) => a.sharesBridge).length
  const providerPreset = LLM_PROVIDER_PRESETS.find((p) => p.id === llmSettings.providerId)
  const recentLogs = logs.slice(0, 7)
  const runtimeMounted = runtimeService.status === 'official-runtime'

  const quickActions = [
    {
      to: '/discover',
      title: 'Discover Network',
      description: 'Browse public manifests and capabilities',
      icon: Compass,
      accent: 'text-violet-600 bg-violet-50 ring-violet-200/70 dark:bg-[#8B5CF6]/15 dark:text-violet-400 dark:ring-[#8B5CF6]/30',
    },
    {
      to: '/registry',
      title: 'Register Agent',
      description: 'Add a public HTTPS network URL locally',
      icon: Database,
      accent: 'text-blue-600 bg-blue-50 ring-blue-200/70 dark:bg-[#3B82F6]/15 dark:text-blue-400 dark:ring-[#3B82F6]/30',
    },
    {
      to: '/playground',
      title: 'Launch Playground',
      description: 'Run zero-key tools or multi-agent turns',
      icon: PlayCircle,
      accent: 'text-blue-600 bg-blue-50 ring-blue-200/70 dark:bg-[#3B82F6]/15 dark:text-blue-400 dark:ring-[#3B82F6]/30',
    },
    {
      to: '/validator',
      title: 'Validate Specification',
      description: 'Audit JSON against MVP Profile 0.3',
      icon: ShieldCheck,
      accent: 'text-emerald-600 bg-emerald-50 ring-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-400 dark:ring-emerald-500/30',
    },
    {
      to: '/logs',
      title: 'View Activity Logs',
      description: 'Inspect execution spans and durations',
      icon: ScrollText,
      accent: 'text-slate-600 bg-slate-100 ring-slate-200 dark:bg-[#162033] dark:text-[#94A3B8] dark:ring-[#334155]',
    },
    {
      to: '/settings',
      title: 'Configure LLM Provider',
      description: byokReady ? `Active: ${providerPreset?.name ?? llmSettings.providerId}` : 'Add optional BYOK API key',
      icon: KeyRound,
      accent: 'text-amber-600 bg-amber-50 ring-amber-200/70 dark:bg-amber-500/15 dark:text-amber-400 dark:ring-amber-500/30',
    },
  ]

  return (
    <div className="space-y-6">
      {/* 1. Dashboard Header */}
      <header className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end dark:border-[#334155]">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-[#F1F5F9]">
            Overview
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
            Live workspace posture for registered Open Agentic Web networks, browser runtime tools, and activity logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset ${
              runtimeMounted
                ? 'bg-emerald-50 text-emerald-700 ring-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30'
                : 'bg-amber-50 text-amber-700 ring-amber-200/80'
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${runtimeMounted ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            {runtimeMounted ? 'Official runtime ready' : 'Runtime pending'}
          </span>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset ${
              byokReady
                ? 'bg-blue-50 text-blue-700 ring-blue-200/80 dark:bg-[#3B82F6]/15 dark:text-blue-300 dark:ring-[#3B82F6]/30'
                : 'bg-slate-100 text-slate-600 ring-slate-200 dark:bg-[#1E293B] dark:text-[#94A3B8] dark:ring-[#334155]'
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${byokReady ? 'bg-blue-500' : 'bg-slate-400'}`} />
            {byokReady ? `BYOK · ${llmSettings.providerId}` : 'Zero-key mode'}
          </span>

          <button
            type="button"
            onClick={() => void checkLocalManifest(true)}
            disabled={refreshing}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60 dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#263348]"
            title={lastRefreshed ? `Last checked ${new Date(lastRefreshed).toLocaleTimeString()}` : 'Refresh workspace state'}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </header>

      {/* 2. KPI Statistics Cards (6 Actual Metrics) */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Workspace metrics">
        <StatCard
          label="Total Registered Networks"
          value={stats.totalAgents}
          helper={`${stats.seedAgentsCount} curated seed catalog`}
          icon={Database}
          tone="blue"
          loading={refreshing}
        />
        <StatCard
          label="Structurally Validated"
          value={stats.validatedAgents}
          helper="Live user-audited entries only"
          icon={ShieldCheck}
          tone="emerald"
          loading={refreshing}
        />
        <StatCard
          label="Executed Tasks"
          value={stats.executedTasks}
          helper={`${stats.failedExecutions} failed execution${stats.failedExecutions === 1 ? '' : 's'}`}
          icon={Zap}
          tone="violet"
          loading={refreshing}
        />
        <StatCard
          label="Local Agents & Tools"
          value={`${LOCAL_AGENTS.length} / ${LOCAL_TOOLS_COUNT}`}
          helper="3 agents · 6 read + 1 asks first"
          icon={Bot}
          tone="blue"
          loading={refreshing}
        />
        <StatCard
          label="User-Registered Networks"
          value={userRegisteredCount}
          helper={confirmedPeers.length > 0 ? `${confirmedPeers.length} peer consent approved` : '0 peers approved yet'}
          icon={UserPlus}
          tone="amber"
          loading={refreshing}
        />
        <StatCard
          label="Bridge-Declared Networks"
          value={bridgeDeclaredCount}
          helper="Catalog entries declaring actions.bridge"
          icon={Network}
          tone="slate"
          loading={refreshing}
        />
      </section>

      {/* 3. Analytics & Visualizations */}
      <section className="grid gap-4 lg:grid-cols-2" aria-label="Workspace analytics">
        <ValidationDonutChart agents={agents} loading={refreshing} />
        <SeedVsUserChart agents={agents} loading={refreshing} />
        <ExecutionActivityChart logs={logs} loading={refreshing} />
        <ExecutionDistributionChart logs={logs} loading={refreshing} />
      </section>

      {/* 4. Runtime Overview & Quick Actions */}
      <section className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 lg:col-span-7 dark:border-[#334155] dark:bg-[#1E293B]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-[#334155]">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600 ring-1 ring-inset ring-blue-200/70 dark:bg-[#3B82F6]/15 dark:text-blue-400 dark:ring-[#3B82F6]/30">
                <Cpu className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  Runtime Overview
                </h3>
                <p className="font-mono text-[11px] text-slate-500 dark:text-[#94A3B8]">
                  public/runtime/index.js · Apache 2.0
                </p>
              </div>
            </div>
            <StatusBadge
              status={manifestCheck.status === 'ok' ? 'validated' : manifestCheck.status === 'error' ? 'error' : 'pending'}
              label={manifestCheck.status === 'ok' ? 'Manifest Reachable' : manifestCheck.status === 'error' ? 'Manifest Error' : 'Checking…'}
            />
          </div>

          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-[#334155] dark:bg-[#162033]">
              <dt className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase dark:text-[#94A3B8]">
                Official Browser Runtime
              </dt>
              <dd className="mt-1 text-xs font-semibold text-slate-900 dark:text-[#F1F5F9]">
                {runtimeMounted ? 'Mounted & Ready' : 'Not Mounted'}
              </dd>
              <dd className="mt-0.5 truncate font-mono text-[10.5px] text-slate-500 dark:text-[#94A3B8]">
                {manifestCheck.detail}
              </dd>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-[#334155] dark:bg-[#162033]">
              <dt className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase dark:text-[#94A3B8]">
                Spec Baseline &amp; Front Agent
              </dt>
              <dd className="mt-1 text-xs font-semibold text-slate-900 dark:text-[#F1F5F9]">
                MVP Profile 0.3
              </dd>
              <dd className="mt-0.5 font-mono text-[10.5px] text-slate-500 dark:text-[#94A3B8]">
                front_man: task_coordinator
              </dd>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-[#334155] dark:bg-[#162033]">
              <dt className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase dark:text-[#94A3B8]">
                Available Local Agents
              </dt>
              <dd className="mt-1.5 flex flex-wrap gap-1.5">
                {LOCAL_AGENTS.map((name) => (
                  <span
                    key={name}
                    className="rounded-md bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-700 ring-1 ring-inset ring-slate-200 dark:bg-[#0F172A] dark:text-[#CBD5E1] dark:ring-[#334155]"
                  >
                    {name}
                  </span>
                ))}
              </dd>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-[#334155] dark:bg-[#162033]">
              <dt className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase dark:text-[#94A3B8]">
                Model Provider &amp; Auth Mode
              </dt>
              <dd className="mt-1 text-xs font-semibold text-slate-900 dark:text-[#F1F5F9]">
                {providerPreset?.name ?? llmSettings.providerId} · {byokReady ? 'BYOK Ready' : 'Zero-Key'}
              </dd>
              <dd className="mt-0.5 truncate font-mono text-[10.5px] text-slate-500 dark:text-[#94A3B8]">
                {llmSettings.model || 'network default'}
              </dd>
            </div>
          </dl>

          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-[#334155] dark:bg-[#162033]">
            <p className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase dark:text-[#94A3B8]">
              Active Runtime Guardrails
            </p>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 font-mono text-[11px] text-slate-700 dark:text-[#CBD5E1]">
              <span>website_tools: {LOCAL_TOOLS_COUNT}</span>
              <span>max_depth: {runtimeConfig.maxCompositionDepth}</span>
              <span>peer_calls/turn: {runtimeConfig.maxPartnerCallsPerTurn}</span>
              <span>agent_calls/turn: {runtimeConfig.maxAgentCallsPerTurn}</span>
              <span>deadline: {runtimeConfig.deadlineSeconds}s</span>
              <span>consent_gate: {runtimeConfig.strictConsentPerCall ? 'on' : 'off'}</span>
              <span>sly_data: {runtimeConfig.enforcePrivateContextDenyByDefault ? 'deny-by-default' : 'custom'}</span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 lg:col-span-5 dark:border-[#334155] dark:bg-[#1E293B]">
          <div className="border-b border-slate-100 pb-4 dark:border-[#334155]">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
              Quick Actions
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#94A3B8]">
              Navigate directly to core AgentHub AI workflows.
            </p>
          </div>

          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {quickActions.map(({ to, title, description, icon: Icon, accent }) => (
              <Link
                key={to}
                to={to}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 transition hover:border-slate-300 hover:bg-white hover:shadow-xs dark:border-[#334155] dark:bg-[#162033] dark:hover:border-slate-500 dark:hover:bg-[#263348]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className={`flex h-8 w-8 items-center justify-center rounded-lg ring-1 ring-inset ${accent}`}>
                    <Icon className="h-4 w-4" strokeWidth={1.8} />
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-slate-700 dark:group-hover:text-[#F1F5F9]" />
                </div>
                <div className="mt-3">
                  <p className="text-xs font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    {title}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-[#94A3B8]">
                    {description}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Recent Activity & Conformance Summary */}
      <section className="grid gap-5 lg:grid-cols-12">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-8 dark:border-[#334155] dark:bg-[#1E293B]">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-[#334155]">
            <div className="flex items-center gap-2">
              <Activity className="h-4.5 w-4.5 text-blue-600 dark:text-[#3B82F6]" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                Recent Activity
              </h3>
            </div>
            <Link
              to="/logs"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400"
            >
              View All Activity
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {recentLogs.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <Activity className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
              <p className="mt-2.5 text-sm font-medium text-slate-800 dark:text-[#F1F5F9]">
                No activity recorded yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8]">
                Run a deterministic action in Playground, validate a manifest, or register a network.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50 text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase dark:border-[#334155] dark:bg-[#162033] dark:text-[#94A3B8]">
                  <tr>
                    <th className="px-5 py-2.5">Action</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Duration</th>
                    <th className="px-5 py-2.5 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#273449]">
                  {recentLogs.map((entry) => (
                    <tr key={entry.id} className="transition hover:bg-slate-50/70 dark:hover:bg-[#263348]/60">
                      <td className="px-5 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-slate-900 dark:text-[#F1F5F9]">
                            {entry.agentName}
                          </span>
                          {entry.isDemoData && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9.5px] font-semibold tracking-wide text-slate-500 uppercase ring-1 ring-inset ring-slate-200 dark:bg-[#0F172A] dark:text-[#94A3B8] dark:ring-[#334155]">
                              Demo
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-[#94A3B8]">
                          {entry.action}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <StatusBadge status={entry.status} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-mono text-[11px] text-slate-600 dark:text-[#94A3B8]">
                        {entry.durationMs === null ? '—' : `${entry.durationMs} ms`}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right font-mono text-[11px] text-slate-500 dark:text-[#94A3B8]">
                        {new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Conformance & Security (Prior Verification Record) */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-4 dark:border-[#334155] dark:bg-[#1E293B]">
          <div>
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-4 dark:border-[#334155]">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  Conformance &amp; Security
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#94A3B8]">
                  Prior Stage 1 CLI verification record
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30">
                <CheckCircle2 className="h-3 w-3" />
                PASS
              </span>
            </div>

            <dl className="mt-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <dt className="font-mono text-slate-600 dark:text-[#94A3B8]">Files (M1–M5, L1, N1–N12)</dt>
                <dd className="font-semibold text-emerald-700 dark:text-emerald-400">PASS</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="font-mono text-slate-600 dark:text-[#94A3B8]">Browser (P1, P3, P5, P6)</dt>
                <dd className="font-semibold text-emerald-700 dark:text-emerald-400">PASS</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="font-mono text-slate-600 dark:text-[#94A3B8]">P2 page.model (Otari)</dt>
                <dd className="font-medium text-slate-500 dark:text-[#94A3B8]">Not tested</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="font-mono text-slate-600 dark:text-[#94A3B8]">P4 page.asks</dt>
                <dd className="font-medium text-blue-700 dark:text-blue-400">INFO</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="font-mono text-slate-600 dark:text-[#94A3B8]">S2 site.https (dev)</dt>
                <dd className="font-medium text-amber-700 dark:text-amber-400">WARN</dd>
              </div>
            </dl>
          </div>

          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-[11px] leading-relaxed text-slate-600 dark:border-[#334155] dark:bg-[#162033] dark:text-[#94A3B8]">
            <div className="flex items-start gap-1.5">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-[#3B82F6]" />
              <span>
                Historical evidence from <code className="font-mono text-[10px]">--local-site --scripted-only</code> (not a live test run). Real Otari model acceptance was not tested by the official checker.
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
