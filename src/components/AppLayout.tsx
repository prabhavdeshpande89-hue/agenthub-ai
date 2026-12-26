import { useCallback, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useAgentHub } from '../context/AgentHubContext'
import { AppHeader } from './AppHeader'
import { AppSidebar } from './AppSidebar'

const SIDEBAR_STORAGE_KEY = 'agenthub.sidebar.collapsed.v1'

const PAGE_META: Record<string, { title: string; group: string }> = {
  '/dashboard': { title: 'Dashboard', group: 'Workspace' },
  '/discover': { title: 'Discover Agents', group: 'Workspace' },
  '/registry': { title: 'Agent Registry', group: 'Workspace' },
  '/playground': { title: 'Agent Playground', group: 'Workspace' },
  '/agenthub': { title: 'AgentHub AI Network', group: 'Workspace' },
  '/validator': { title: 'Spec Validator', group: 'Developer Tools' },
  '/logs': { title: 'Activity Logs', group: 'Developer Tools' },
  '/settings': { title: 'Settings', group: 'Preferences' },
  '/docs': { title: 'Documentation', group: 'Preferences' },
}

function getInitialCollapsed(): boolean {
  if (typeof window === 'undefined') return false
  // On tablet viewports (768px–1023px), default to compact icon-only sidebar.
  if (window.innerWidth >= 768 && window.innerWidth < 1024) {
    return true
  }
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

export function AppLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(getInitialCollapsed)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const location = useLocation()
  const {
    llmSettings,
    byokReady,
    runtimeService,
    runtimeCompileState,
    runtimeCompileError,
    stats,
  } = useAgentHub()

  const meta = PAGE_META[location.pathname] ?? {
    title: 'AgentHub AI',
    group: 'Workspace',
  }

  const isPlaygroundRoute =
    location.pathname === '/playground' || location.pathname === '/agenthub'

  const handleToggleCollapse = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev
      if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
        try {
          window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next))
        } catch {
          // Ignore storage restrictions.
        }
      }
      return next
    })
  }, [])

  // Keep tablet breakpoint compact on resize without overriding explicit desktop preference.
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onResize = () => {
      if (window.innerWidth >= 768 && window.innerWidth < 1024) {
        setSidebarCollapsed(true)
      } else if (window.innerWidth >= 1024) {
        try {
          setSidebarCollapsed(window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true')
        } catch {
          setSidebarCollapsed(false)
        }
      }
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  return (
    <div className="flex min-h-screen w-full overflow-x-clip bg-slate-50 text-slate-900 dark:bg-[#0B1120] dark:text-[#F1F5F9]">
      <AppSidebar
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        runtimeStatus={runtimeService.status}
        runtimeCompileState={runtimeCompileState}
        runtimeCompileError={runtimeCompileError}
        connectedPeersCount={stats.connectedNetworks}
        byokReady={byokReady}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader
          title={meta.title}
          groupLabel={meta.group}
          collapsed={sidebarCollapsed}
          onToggleCollapse={handleToggleCollapse}
          onOpenMobile={() => setMobileMenuOpen(true)}
          runtimeStatus={runtimeService.status}
          runtimeCompileState={runtimeCompileState}
          runtimeCompileError={runtimeCompileError}
          byokReady={byokReady}
          providerId={llmSettings.providerId}
          isPlaygroundRoute={isPlaygroundRoute}
        />

        <main className="mx-auto w-full max-w-7xl min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
