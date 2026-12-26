import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/AppLayout'
import { AgentHubProvider } from './context/AgentHubContext'
import { DashboardPage } from './pages/DashboardPage'
import { DiscoverPage } from './pages/DiscoverPage'
import { DocsPage } from './pages/DocsPage'
import { HomePage } from './pages/HomePage'
import { LogsPage } from './pages/LogsPage'
import { PlaygroundPage } from './pages/PlaygroundPage'
import { RegistryPage } from './pages/RegistryPage'
import { SettingsPage } from './pages/SettingsPage'
import { ValidatorPage } from './pages/ValidatorPage'

function App() {
  return (
    <AgentHubProvider>
      <BrowserRouter>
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
      </BrowserRouter>
    </AgentHubProvider>
  )
}

export default App
