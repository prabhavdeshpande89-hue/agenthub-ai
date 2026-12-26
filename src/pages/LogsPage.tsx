import { Activity, Download, Search, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { StatusBadge } from '../components/StatusBadge'
import { useAgentHub } from '../context/AgentHubContext'
import type { ActivityStatus } from '../types/agentic'

export function LogsPage() {
  const { logs, clearLogs } = useAgentHub()
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | ActivityStatus>('all')
  const [confirmClearOpen, setConfirmClearOpen] = useState(false)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return logs.filter((entry) => {
      if (statusFilter !== 'all' && entry.status !== statusFilter) return false
      if (!q) return true
      return (
        entry.agentName.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        (entry.details?.toLowerCase().includes(q) ?? false) ||
        entry.category.toLowerCase().includes(q)
      )
    })
  }, [logs, query, statusFilter])

  const handleExport = () => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      note: 'Client-side AgentHub AI activity log export. API keys are never recorded in logs.',
      entries: filtered,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `agenthub-activity-logs-${Date.now()}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by agent name, action, category, or details…"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ActivityStatus)}
            aria-label="Filter logs by status"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 focus:border-blue-500 focus:bg-white focus:outline-none md:w-44"
          >
            <option value="all">All Statuses</option>
            <option value="success">Success</option>
            <option value="warning">Warning</option>
            <option value="error">Error</option>
            <option value="pending">Pending</option>
            <option value="preview">Preview</option>
          </select>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              disabled={logs.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2.5 text-xs font-medium text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Logs
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <Activity className="h-4.5 w-4.5 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Execution &amp; Platform Activity ({filtered.length})
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            API keys and authorization headers are never written to logs
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Activity className="mx-auto h-10 w-10 text-slate-300" />
            <h3 className="mt-3 text-sm font-semibold text-slate-900">No activity logs match</h3>
            <p className="mt-1 text-xs text-slate-500">
              Try resetting your search filters, or perform a discovery fetch or specification validation.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Timestamp</th>
                  <th className="px-4 py-3">Agent Name</th>
                  <th className="px-4 py-3">Executed Action</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((entry) => (
                  <tr key={entry.id} className="align-top transition hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs text-slate-500">
                      {new Date(entry.timestamp).toLocaleString()}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-medium text-slate-900">{entry.agentName}</span>
                        {entry.isDemoData && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                            Demo
                          </span>
                        )}
                      </div>
                      <span className="mt-0.5 block text-[11px] capitalize text-slate-400">
                        {entry.category}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-sm text-slate-800">{entry.action}</p>
                      {entry.details && (
                        <p className="mt-1 text-xs leading-relaxed text-slate-500">{entry.details}</p>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <StatusBadge status={entry.status} />
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right font-mono text-xs text-slate-600">
                      {entry.durationMs === null ? '—' : `${entry.durationMs} ms`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear all activity logs?"
        description="This permanently clears your browser-local activity log history."
        confirmLabel="Clear Logs"
        destructive
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          clearLogs()
          setConfirmClearOpen(false)
        }}
      />
    </div>
  )
}
