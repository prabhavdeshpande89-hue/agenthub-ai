import {
  Activity,
  BookOpen,
  Compass,
  Database,
  LayoutDashboard,
  Menu,
  PlayCircle,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAgentHub } from '../context/AgentHubContext'
import { BrandLogo } from './BrandLogo'

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/discover', label: 'Discover Agents', icon: Compass },
  { to: '/registry', label: 'Agent Registry', icon: Database },
  { to: '/playground', label: 'Agent Playground', icon: PlayCircle },
  { to: '/validator', label: 'Spec Validator', icon: ShieldCheck },
  { to: '/logs', label: 'Activity Logs', icon: Activity },
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/docs', label: 'Documentation', icon: BookOpen },
] as const

const PAGE_TITLES: Record<string, { title: string; subtitle: string }> = {
  '/dashboard': {
    title: 'Dashboard',
    subtitle: 'Overview of your registered agents, validation posture, and network activity.',
  },
  '/discover': {
    title: 'Discover Agents',
    subtitle: 'Browse curated Open Agentic Web sites and inspect their published capabilities.',
  },
  '/registry': {
    title: 'Agent Registry',
    subtitle: 'Register public agent-manifest.json or network URLs into your browser-local catalog.',
  },
  '/playground': {
    title: 'Agent Playground',
    subtitle: 'Inspect agent hand-offs, collaboration timelines, and task execution readiness.',
  },
  '/agenthub': {
    title: 'AgentHub AI Network',
    subtitle: 'Live interactive endpoint for the published agenthub network (front_man: task_coordinator).',
  },
  '/validator': {
    title: 'Specification Validator',
    subtitle: 'Audit manifests and network JSON files against MVP Profile 0.3 rules.',
  },
  '/logs': {
    title: 'Activity Logs',
    subtitle: 'Chronological record of discovery, validation, registry, and runtime events.',
  },
  '/settings': {
    title: 'Settings',
    subtitle: 'Configure optional BYOK LLM providers, runtime execution limits, and local data.',
  },
  '/docs': {
    title: 'Documentation',
    subtitle: 'Architecture notes, registration guides, and official specification references.',
  },
}

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const location = useLocation()
  const { llmSettings, byokReady } = useAgentHub()
  const pageMeta = PAGE_TITLES[location.pathname] ?? {
    title: 'AgentHub AI',
    subtitle: 'Open Agent Discovery & Collaboration Network',
  }

  const hasKey = byokReady

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:flex">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/30 backdrop-blur-[1px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <Link to="/" className="focus:outline-none">
            <BrandLogo />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="custom-scrollbar flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-100'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <Icon className="h-4.5 w-4.5 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Spec Baseline
            </p>
            <p className="mt-1 text-xs font-medium text-slate-800">MVP Profile 0.3</p>
            <p className="mt-0.5 text-[11px] text-emerald-700 font-medium">
              Official runtime mounted
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg">
                {pageMeta.title}
              </h1>
              <p className="hidden truncate text-xs text-slate-500 sm:block">{pageMeta.subtitle}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <Link
              to="/settings"
              className={`hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ring-1 ring-inset transition sm:inline-flex ${
                hasKey
                  ? 'bg-emerald-50 text-emerald-700 ring-emerald-200 hover:bg-emerald-100'
                  : 'bg-slate-100 text-slate-600 ring-slate-200 hover:bg-slate-200'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${hasKey ? 'bg-emerald-500' : 'bg-slate-400'}`}
              />
              {hasKey ? `BYOK ready (${llmSettings.providerId})` : 'Zero-key mode'}
            </Link>
            <Link
              to="/playground"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-medium text-white shadow-xs transition hover:bg-blue-700"
            >
              <PlayCircle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Playground</span>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
