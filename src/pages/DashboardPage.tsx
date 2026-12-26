import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Compass,
  Database,
  GitBranch,
  PlayCircle,
  Settings,
  ShieldCheck,
  Zap,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { NetworkVisualization } from '../components/NetworkVisualization'
import { StatCard } from '../components/StatCard'
import { StatusBadge } from '../components/StatusBadge'
import { useAgentHub } from '../context/AgentHubContext'

export function DashboardPage() {
  const { stats, logs, llmSettings, confirmedPeers } = useAgentHub()
  const recentLogs = logs.slice(0, 6)

  return (
    <div className="space-y-6">
      {/* Live Runtime Status Banner */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-5 py-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-semibold text-emerald-900">
            Official Open Agentic Web Runtime Mounted
          </p>
          <p className="mt-0.5 text-xs text-emerald-800/85">
            Running verbatim <code className="rounded bg-emerald-100 px-1 py-0.5 font-mono text-[11px]">public/runtime/</code> with 3 agents (<code className="font-mono">task_coordinator</code>, <code className="font-mono">discovery_agent</code>, <code className="font-mono">validation_agent</code>) and 7 <code className="font-mono">website_*</code> actions. Seed entries are never counted as live connected peers.
          </p>
        </div>
        <Link
          to="/playground"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-emerald-800"
        >
          Open Playground
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Real Application Metrics */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5" aria-label="Workspace metrics">
        <StatCard
          label="Registered Networks"
          value={stats.totalAgents}
          helper={`${stats.seedAgentsCount} curated seed`}
          icon={Database}
          tone="blue"
        />
        <StatCard
          label="Validated Networks"
          value={stats.validatedAgents}
          helper="Live user-audited only"
          icon={ShieldCheck}
          tone="emerald"
        />
        <StatCard
          label="Executed Tasks"
          value={stats.executedTasks}
          helper="Actual runtime runs"
          icon={Zap}
          tone="violet"
        />
        <StatCard
          label="Failed Executions"
          value={stats.failedExecutions}
          helper="Live error logs"
          icon={AlertTriangle}
          tone="slate"
        />
        <StatCard
          label="Confirmed Peers"
          value={stats.connectedNetworks}
          helper={confirmedPeers.length ? 'Consent approved' : 'None approved yet'}
          icon={GitBranch}
          tone="blue"
        />
      </section>

      {/* Network Overview */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Agent Network Overview</h2>
          <Link to="/registry" className="text-xs font-medium text-blue-600 hover:text-blue-700">
            Manage Registry
          </Link>
        </div>
        <NetworkVisualization compact />
      </section>

      {/* Bottom grid: Recent Activity + Quick Actions */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-8">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2">
              <Activity className="h-4.5 w-4.5 text-blue-600" />
              <h2 className="text-base font-semibold text-slate-900">Recent Runtime Activity</h2>
            </div>
            <Link to="/logs" className="text-xs font-medium text-blue-600 hover:text-blue-700">
              View All Logs
            </Link>
          </div>

          {recentLogs.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              No activity recorded yet. Run a deterministic action, validate a URL, or register a network.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentLogs.map((entry) => (
                <li key={entry.id} className="flex flex-col justify-between gap-2 px-5 py-3.5 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-medium text-slate-900">
                        {entry.agentName}
                      </span>
                      {entry.isDemoData && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                          Seed
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-500">{entry.action}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <StatusBadge status={entry.status} />
                    <span className="font-mono text-[11px] text-slate-400">
                      {new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-4">
          <h2 className="text-base font-semibold text-slate-900">Quick Actions</h2>
          <p className="mt-1 text-xs text-slate-500">Jump straight into live AgentHub AI workflows.</p>

          <div className="mt-4 space-y-2.5">
            <Link
              to="/registry"
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm font-medium text-slate-800 transition hover:border-blue-200 hover:bg-blue-50/60"
            >
              <span className="flex items-center gap-2.5">
                <Database className="h-4 w-4 text-blue-600" />
                Register Agent Network
              </span>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </Link>
            <Link
              to="/discover"
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm font-medium text-slate-800 transition hover:border-violet-200 hover:bg-violet-50/60"
            >
              <span className="flex items-center gap-2.5">
                <Compass className="h-4 w-4 text-violet-600" />
                Discover Public Agents
              </span>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </Link>
            <Link
              to="/validator"
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm font-medium text-slate-800 transition hover:border-emerald-200 hover:bg-emerald-50/60"
            >
              <span className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Validate Specification
              </span>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </Link>
            <Link
              to="/playground"
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm font-medium text-slate-800 transition hover:border-blue-200 hover:bg-blue-50/60"
            >
              <span className="flex items-center gap-2.5">
                <PlayCircle className="h-4 w-4 text-blue-600" />
                Open Live Playground
              </span>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </Link>
            <Link
              to="/settings"
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm font-medium text-slate-800 transition hover:border-slate-300 hover:bg-slate-100"
            >
              <span className="flex items-center gap-2.5">
                <Settings className="h-4 w-4 text-slate-600" />
                {llmSettings.apiKey.trim() ? 'Manage BYOK Settings' : 'Configure Optional Otari Key'}
              </span>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
