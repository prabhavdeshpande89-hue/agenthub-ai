import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/AppLayout'
import { AgentHubProvider } from './context/AgentHubContext'
import { HomePage } from './pages/HomePage'

const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
)
const DiscoverPage = lazy(() =>
  import('./pages/DiscoverPage').then((m) => ({ default: m.DiscoverPage })),
)
const RegistryPage = lazy(() =>
  import('./pages/RegistryPage').then((m) => ({ default: m.RegistryPage })),
)
const PlaygroundPage = lazy(() =>
  import('./pages/PlaygroundPage').then((m) => ({ default: m.PlaygroundPage })),
)
const ValidatorPage = lazy(() =>
  import('./pages/ValidatorPage').then((m) => ({ default: m.ValidatorPage })),
)
const LogsPage = lazy(() =>
  import('./pages/LogsPage').then((m) => ({ default: m.LogsPage })),
)
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
)
const DocsPage = lazy(() =>
  import('./pages/DocsPage').then((m) => ({ default: m.DocsPage })),
)

function RouteFallback() {
  return (
    <div className="space-y-4 py-2" role="status" aria-label="Loading page">
      <div className="h-28 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800/70" />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200/60 dark:bg-slate-800/60" />
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200/60 dark:bg-slate-800/60" />
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200/60 dark:bg-slate-800/60" />
      </div>
      <div className="h-64 animate-pulse rounded-2xl bg-slate-200/50 dark:bg-slate-800/50" />
    </div>
  )
}

function App() {
  return (
    <AgentHubProvider>
      <BrowserRouter>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/discover" element={<DiscoverPage />} />
              <Route path="/registry" element={<RegistryPage />} />
              <Route path="/playground" element={<PlaygroundPage />} />
              <Route path="/agenthub" element={<PlaygroundPage />} />
              <Route path="/validator" element={<ValidatorPage />} />
              <Route path="/logs" element={<LogsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/docs" element={<DocsPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AgentHubProvider>
  )
}

export default App
