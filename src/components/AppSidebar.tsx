import {
  Activity,
  BookOpen,
  Compass,
  Database,
  LayoutDashboard,
  PlayCircle,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { BrandLogo } from './BrandLogo'

export interface NavItemConfig {
  to: string
  label: string
  icon: typeof LayoutDashboard
  matchPaths?: string[]
}

export interface NavGroupConfig {
  label: string
  items: NavItemConfig[]
}

const SIDEBAR_NAV_GROUPS: NavGroupConfig[] = [
  {
    label: 'WORKSPACE',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/discover', label: 'Discover Agents', icon: Compass },
      { to: '/registry', label: 'Agent Registry', icon: Database },
      {
        to: '/playground',
        label: 'Agent Playground',
        icon: PlayCircle,
        matchPaths: ['/playground', '/agenthub'],
      },
    ],
  },
  {
    label: 'DEVELOPER TOOLS',
    items: [
      { to: '/validator', label: 'Spec Validator', icon: ShieldCheck },
      { to: '/logs', label: 'Activity Logs', icon: Activity },
    ],
  },
  {
    label: 'PREFERENCES',
    items: [
      { to: '/settings', label: 'Settings', icon: Settings },
      { to: '/docs', label: 'Documentation', icon: BookOpen },
    ],
  },
]

interface TooltipState {
  label: string
  top: number
  left: number
}

interface AppSidebarProps {
  collapsed: boolean
  mobileOpen: boolean
  onCloseMobile: () => void
  runtimeStatus: 'official-runtime' | string
  runtimeCompileState?: 'idle' | 'booting' | 'ready' | 'error'
  runtimeCompileError?: string | null
  connectedPeersCount: number
  byokReady: boolean
}

export function AppSidebar({
  collapsed,
  mobileOpen,
  onCloseMobile,
  runtimeStatus,
  runtimeCompileState = 'idle',
  runtimeCompileError = null,
  connectedPeersCount,
  byokReady,
}: AppSidebarProps) {
  const [tooltip, setTooltip] = useState<TooltipState | null>(null)
  const location = useLocation()
  const runtimeMounted = runtimeStatus === 'official-runtime'
  const isError = !runtimeMounted || runtimeCompileState === 'error'
  const isBooting = runtimeMounted && runtimeCompileState === 'booting'
  const isCompiled = runtimeMounted && runtimeCompileState === 'ready'
  const sidebarRuntimeLabel = isError
    ? 'Runtime error'
    : isBooting
      ? 'Compiling…'
      : isCompiled
        ? 'Runtime ready'
        : 'Official runtime'
  const sidebarRuntimeDot = isError
    ? 'bg-rose-500'
    : isBooting
      ? 'animate-pulse bg-amber-500'
      : isCompiled
        ? 'bg-emerald-500'
        : 'bg-slate-400'

  useEffect(() => {
    if (!mobileOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseMobile()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mobileOpen, onCloseMobile])

  const showTooltip = (el: HTMLElement, label: string) => {
    if (!collapsed) return
    const rect = el.getBoundingClientRect()
    setTooltip({
      label,
      top: rect.top + rect.height / 2,
      left: rect.right + 10,
    })
  }

  const hideTooltip = () => setTooltip(null)

  const renderSidebarBody = (isCollapsed: boolean, isMobile: boolean) => (
    <>
      {/* Brand header */}
      <div
        className={`flex h-15 shrink-0 items-center border-b border-slate-200 dark:border-[#334155] ${
          isCollapsed && !isMobile ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        <Link
          to="/"
          onClick={() => isMobile && onCloseMobile()}
          className="min-w-0 rounded-lg focus:outline-none"
          aria-label="AgentHub AI Home"
          onMouseEnter={(e) => isCollapsed && !isMobile && showTooltip(e.currentTarget, 'AgentHub AI')}
          onMouseLeave={hideTooltip}
        >
          <BrandLogo compact={isCollapsed && !isMobile} />
        </Link>
        {isMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:bg-[#1E293B] dark:hover:text-[#F1F5F9]"
            aria-label="Close navigation menu"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        )}
      </div>

      {/* Grouped Navigation */}
      <nav
        className="custom-scrollbar flex-1 space-y-5 overflow-y-auto overflow-x-hidden px-2.5 py-4"
        aria-label="Main navigation"
      >
        {SIDEBAR_NAV_GROUPS.map((group, groupIndex) => (
          <div key={group.label} className={groupIndex > 0 ? 'space-y-1' : 'space-y-1'}>
            {isCollapsed && !isMobile ? (
              groupIndex > 0 ? (
                <div className="mx-2 mb-2 border-t border-slate-200/80 dark:border-[#334155]" />
              ) : null
            ) : (
              <p className="px-2.5 pb-1 text-[10px] font-semibold tracking-[0.08em] text-slate-400 uppercase dark:text-[#64748B]">
                {group.label}
              </p>
            )}

            <div className="space-y-0.5">
              {group.items.map(({ to, label, icon: Icon, matchPaths }) => {
                const isItemActive = matchPaths
                  ? matchPaths.includes(location.pathname)
                  : location.pathname === to
                const base =
                  'group relative flex items-center rounded-lg text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60'
                const sizing =
                  isCollapsed && !isMobile
                    ? 'h-9.5 w-full justify-center px-0'
                    : 'h-9 gap-2.5 px-2.5'
                const state = isItemActive
                  ? 'bg-blue-50/90 text-blue-700 ring-1 ring-inset ring-blue-200/70 dark:bg-[#3B82F6]/15 dark:text-blue-300 dark:ring-[#3B82F6]/30'
                  : 'text-slate-600 hover:bg-slate-100/90 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:bg-[#1E293B] dark:hover:text-[#F1F5F9]'
                return (
                  <Link
                    key={to}
                    to={to}
                    onClick={() => isMobile && onCloseMobile()}
                    onMouseEnter={(e) => isCollapsed && !isMobile && showTooltip(e.currentTarget, label)}
                    onMouseLeave={hideTooltip}
                    onFocus={(e) => isCollapsed && !isMobile && showTooltip(e.currentTarget, label)}
                    onBlur={hideTooltip}
                    aria-label={isCollapsed && !isMobile ? label : undefined}
                    aria-current={isItemActive ? 'page' : undefined}
                    className={`${base} ${sizing} ${state}`}
                  >
                    {isItemActive && !(isCollapsed && !isMobile) && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 bottom-1.5 left-0 w-[2.5px] rounded-r-full bg-blue-600 dark:bg-[#3B82F6]"
                      />
                    )}
                    <Icon
                      className={`h-[17px] w-[17px] shrink-0 transition-colors ${
                        isItemActive
                          ? 'text-blue-600 dark:text-[#3B82F6]'
                          : 'text-slate-400 group-hover:text-slate-700 dark:text-[#64748B] dark:group-hover:text-[#F1F5F9]'
                      }`}
                      strokeWidth={1.8}
                    />
                    {!(isCollapsed && !isMobile) && <span className="truncate">{label}</span>}
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Sidebar Footer — MVP Profile 0.3 & Actual Runtime Status */}
      <div className="shrink-0 border-t border-slate-200 p-2.5 dark:border-[#334155]">
        {isCollapsed && !isMobile ? (
          <Link
            to="/playground"
            onMouseEnter={(e) =>
              showTooltip(
                e.currentTarget,
                `MVP Profile 0.3 · ${sidebarRuntimeLabel}${isError && runtimeCompileError ? ` (${runtimeCompileError})` : ''} · ${connectedPeersCount} peer${connectedPeersCount === 1 ? '' : 's'}`,
              )
            }
            onMouseLeave={hideTooltip}
            onFocus={(e) =>
              showTooltip(
                e.currentTarget,
                `MVP Profile 0.3 · ${sidebarRuntimeLabel}`,
              )
            }
            onBlur={hideTooltip}
            aria-label="MVP Profile 0.3 runtime status"
            className="flex h-10 w-full items-center justify-center rounded-lg border border-slate-200 bg-slate-50 transition hover:bg-slate-100 dark:border-[#334155] dark:bg-[#1E293B] dark:hover:bg-[#263348]"
          >
            <span
              className={`h-2.5 w-2.5 rounded-full ${sidebarRuntimeDot} ${
                isError ? 'ring-4 ring-rose-500/20' : isCompiled ? 'ring-4 ring-emerald-500/20' : 'ring-4 ring-slate-400/20'
              }`}
            />
          </Link>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-[#334155] dark:bg-[#1E293B]/80">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold tracking-[0.06em] text-slate-500 uppercase dark:text-[#94A3B8]">
                Spec Baseline
              </span>
              <span className="rounded-md bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-700 ring-1 ring-inset ring-slate-200 dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:ring-[#334155]">
                0.3
              </span>
            </div>
            <p className="mt-1 text-xs font-semibold text-slate-900 dark:text-[#F1F5F9]">
              MVP Profile 0.3
            </p>
            <div className="mt-2 space-y-1 border-t border-slate-200/80 pt-2 text-[11px] dark:border-[#334155]">
              <div className="flex items-center justify-between gap-2">
                <span
                  title={isError && runtimeCompileError ? runtimeCompileError : undefined}
                  className="inline-flex items-center gap-1.5 text-slate-600 dark:text-[#94A3B8]"
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${sidebarRuntimeDot}`} />
                  {sidebarRuntimeLabel}
                </span>
                <span className="font-mono text-[10px] text-slate-500 dark:text-[#94A3B8]">
                  {connectedPeersCount} peer{connectedPeersCount === 1 ? '' : 's'}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[10.5px] text-slate-500 dark:text-[#94A3B8]">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    byokReady ? 'bg-blue-500' : 'bg-slate-400'
                  }`}
                />
                {byokReady ? 'BYOK configured' : 'Zero-key mode active'}
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  )

  return (
    <>
      {/* Mobile overlay backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-[1px] transition-opacity md:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      {/* Mobile slide-over drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col border-r border-slate-200 bg-white shadow-xl transition-transform duration-200 ease-out md:hidden dark:border-[#334155] dark:bg-[#0F172A] ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Mobile navigation drawer"
      >
        {renderSidebarBody(false, true)}
      </aside>

      {/* Tablet & Desktop sticky collapsible sidebar */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-slate-200 bg-white transition-[width] duration-200 ease-out md:flex dark:border-[#334155] dark:bg-[#0F172A] ${
          collapsed ? 'w-[68px]' : 'w-[252px]'
        }`}
      >
        {renderSidebarBody(collapsed, false)}
      </aside>

      {/* Fixed tooltip for collapsed icon-only navigation (never clips or overflows) */}
      {collapsed && tooltip && (
        <div
          role="tooltip"
          style={{ top: tooltip.top, left: tooltip.left }}
          className="pointer-events-none fixed z-50 hidden -translate-y-1/2 items-center whitespace-nowrap rounded-lg border border-slate-700/60 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-100 shadow-lg md:flex dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9]"
        >
          {tooltip.label}
        </div>
      )}
    </>
  )
}
