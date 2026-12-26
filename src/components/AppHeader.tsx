import {
  ChevronRight,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PlayCircle,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { ThemeToggle } from './ThemeToggle'

interface AppHeaderProps {
  title: string
  groupLabel: string
  collapsed: boolean
  onToggleCollapse: () => void
  onOpenMobile: () => void
  runtimeStatus: 'official-runtime' | string
  runtimeCompileState?: 'idle' | 'booting' | 'ready' | 'error'
  runtimeCompileError?: string | null
  byokReady: boolean
  providerId: string
  isPlaygroundRoute: boolean
}

export function AppHeader({
  title,
  groupLabel,
  collapsed,
  onToggleCollapse,
  onOpenMobile,
  runtimeStatus,
  runtimeCompileState = 'idle',
  runtimeCompileError = null,
  byokReady,
  providerId,
  isPlaygroundRoute,
}: AppHeaderProps) {
  const runtimeMounted = runtimeStatus === 'official-runtime'
  const isError = !runtimeMounted || runtimeCompileState === 'error'
  const isBooting = runtimeMounted && runtimeCompileState === 'booting'
  const isCompiled = runtimeMounted && runtimeCompileState === 'ready'
  const statusLabel = isError
    ? 'Runtime error'
    : isBooting
      ? 'Compiling…'
      : isCompiled
        ? 'Runtime ready'
        : 'Runtime idle'
  const statusTitle = isError
    ? runtimeCompileError || 'Runtime compilation failed — open Playground for details'
    : isBooting
      ? 'Compiling agent network in official browser runtime'
      : isCompiled
        ? 'Official browser runtime compiled and ready'
        : 'Official browser runtime available (open Playground to compile)'

  return (
    <header className="sticky top-0 z-20 flex h-15 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md sm:px-6 dark:border-[#334155] dark:bg-[#0F172A]/90">
      {/* Left controls + Breadcrumbs / Title */}
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenMobile}
          className="inline-flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 md:hidden dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8] dark:hover:bg-[#263348] dark:hover:text-[#F1F5F9]"
          aria-label="Open navigation menu"
        >
          <Menu className="h-4.5 w-4.5" />
        </button>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden h-8.5 w-8.5 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 md:inline-flex dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8] dark:hover:bg-[#263348] dark:hover:text-[#F1F5F9]"
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" strokeWidth={1.8} />
          ) : (
            <PanelLeftClose className="h-4 w-4" strokeWidth={1.8} />
          )}
        </button>

        <div className="hidden h-5 w-px bg-slate-200 md:block dark:bg-[#334155]" aria-hidden="true" />

        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-xs">
            <span className="hidden truncate font-medium text-slate-500 sm:inline dark:text-[#94A3B8]">
              {groupLabel}
            </span>
            <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-slate-400 sm:inline dark:text-[#64748B]" />
            <span
              aria-current="page"
              className="truncate text-[14px] font-semibold tracking-tight text-slate-900 sm:text-[15px] dark:text-[#F1F5F9]"
            >
              {title}
            </span>
          </nav>
        </div>
      </div>

      {/* Right statuses + theme + quick launch */}
      <div className="flex shrink-0 items-center gap-2">
        <Link
          to="/playground"
          title={statusTitle}
          className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset transition lg:inline-flex ${
            isError
              ? 'bg-rose-50 text-rose-700 ring-rose-200/80 hover:bg-rose-100/80 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30'
              : isBooting
                ? 'bg-amber-50 text-amber-700 ring-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30'
                : isCompiled
                  ? 'bg-emerald-50 text-emerald-700 ring-emerald-200/80 hover:bg-emerald-100/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30'
                  : 'bg-slate-100 text-slate-600 ring-slate-200 hover:bg-slate-200/80 dark:bg-[#1E293B] dark:text-[#94A3B8] dark:ring-[#334155]'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isError
                ? 'bg-rose-500'
                : isBooting
                  ? 'animate-pulse bg-amber-500'
                  : isCompiled
                    ? 'bg-emerald-500'
                    : 'bg-slate-400'
            }`}
          />
          {statusLabel}
        </Link>

        <Link
          to="/settings"
          className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset transition sm:inline-flex ${
            byokReady
              ? 'bg-blue-50 text-blue-700 ring-blue-200/80 hover:bg-blue-100/80 dark:bg-[#3B82F6]/15 dark:text-blue-300 dark:ring-[#3B82F6]/30'
              : 'bg-slate-100 text-slate-600 ring-slate-200 hover:bg-slate-200/80 dark:bg-[#1E293B] dark:text-[#94A3B8] dark:ring-[#334155] dark:hover:bg-[#263348]'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              byokReady ? 'bg-blue-500' : 'bg-slate-400'
            }`}
          />
          {byokReady ? `BYOK ready (${providerId})` : 'Zero-key mode'}
        </Link>

        <ThemeToggle />

        {!isPlaygroundRoute && (
          <Link
            to="/playground"
            className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-medium text-white shadow-xs transition hover:bg-blue-700 dark:bg-[#3B82F6] dark:hover:bg-blue-600"
          >
            <PlayCircle className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Playground</span>
          </Link>
        )}
      </div>
    </header>
  )
}
