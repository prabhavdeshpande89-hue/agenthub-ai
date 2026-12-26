import {
  AlertCircle,
  CheckCircle2,
  Database,
  Eye,
  Loader2,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { JsonPreview } from '../components/JsonPreview'
import { StatusBadge } from '../components/StatusBadge'
import { useAgentHub } from '../context/AgentHubContext'
import {
  buildRegisteredAgentFromDiscovery,
  discoverAgentSite,
} from '../services/discoveryService'
import type { RegisteredAgent } from '../types/agentic'

export function RegistryPage() {
  const { agents, registerAgent, removeAgent, addLog } = useAgentHub()
  const [urlInput, setUrlInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(null)
  const [detailAgent, setDetailAgent] = useState<RegisteredAgent | null>(null)
  const [pendingDelete, setPendingDelete] = useState<RegisteredAgent | null>(null)

  const handleRegister = async (event: FormEvent) => {
    event.preventDefault()
    const trimmed = urlInput.trim()
    if (!trimmed) {
      setFeedback({ type: 'error', message: 'Enter a public HTTPS site URL, manifest URL, or network URL.' })
      return
    }

    setLoading(true)
    setFeedback(null)

    const result = await discoverAgentSite(trimmed)
    if (!result.ok) {
      setLoading(false)
      setFeedback({
        type: 'error',
        message: result.error || 'Could not fetch agent manifest from the supplied URL.',
      })
      addLog({
        agentName: trimmed,
        action: 'Discovery fetch failed during registration',
        category: 'discovery',
        status: 'error',
        durationMs: result.durationMs,
        details: result.error,
        isDemoData: false,
      })
      return
    }

    const built = buildRegisteredAgentFromDiscovery(result)
    if (!built) {
      setLoading(false)
      setFeedback({ type: 'error', message: 'Manifest was fetched, but could not build a registry record.' })
      return
    }

    const added = registerAgent(built)
    setLoading(false)

    if (!added.added) {
      setFeedback({ type: 'error', message: added.reason || 'Network already registered.' })
      return
    }

    setUrlInput('')
    setFeedback({
      type: 'success',
      message: `Registered "${built.name}" (${built.networkName}) from ${result.manifestUrl}. Run Spec Validator to audit full rules.`,
    })
  }

  return (
    <div className="space-y-6">
      {/* Registration Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Register an Agent Network</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Resolves <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">agent-manifest.json</code> using MVP Spec §3.2 rules with <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">credentials: &quot;omit&quot;</code>. Stored locally in your browser.
            </p>
          </div>
          <span className="inline-flex w-fit items-center rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
            No backend storage
          </span>
        </div>

        <form onSubmit={handleRegister} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://example.org/ or https://example.org/my_network"
            aria-label="Agent network URL"
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            {loading ? 'Fetching…' : 'Register Agent'}
          </button>
        </form>

        {feedback && (
          <div
            className={`mt-4 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs leading-relaxed ${
              feedback.type === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
            role="status"
          >
            {feedback.type === 'error' ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}
      </section>

      {/* Registered Networks Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <Database className="h-4.5 w-4.5 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Registered Networks ({agents.length})
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            Includes curated seed entries (labelled <strong className="font-medium text-slate-700">Seed</strong>) and user-added URLs
          </span>
        </div>

        {agents.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Database className="mx-auto h-10 w-10 text-slate-300" />
            <h3 className="mt-3 text-sm font-semibold text-slate-900">Your registry is empty</h3>
            <p className="mt-1 text-xs text-slate-500">
              Enter a CORS-enabled Open Agentic Web URL above to register your first network.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Agent / Network</th>
                  <th className="px-4 py-3">Network URL</th>
                  <th className="px-4 py-3">Peer Policy</th>
                  <th className="px-4 py-3">Validation</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {agents.map((agent) => (
                  <tr key={agent.id} className="transition hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-medium text-slate-900">{agent.name}</span>
                        {agent.isDemoData && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                            Seed
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                        front_man: {agent.frontMan}
                      </div>
                    </td>
                    <td className="max-w-xs truncate px-4 py-3.5 font-mono text-xs text-slate-600">
                      {agent.networkUrl}
                    </td>
                    <td className="px-4 py-3.5 text-xs capitalize text-slate-600">
                      {agent.peerMode}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={agent.validationStatus} />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailAgent(agent)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Details
                        </button>
                        {!agent.isLocalOnly && (
                          <Link
                            to={`/validator?url=${encodeURIComponent(agent.manifestUrl)}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                            Validate
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => setPendingDelete(agent)}
                          aria-label={`Remove ${agent.name}`}
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Network Details Modal */}
      {detailAgent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="registry-detail-title"
          onClick={() => setDetailAgent(null)}
        >
          <div
            className="custom-scrollbar max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="registry-detail-title" className="text-lg font-semibold text-slate-900">
                  {detailAgent.name}
                </h2>
                <p className="mt-0.5 font-mono text-xs text-slate-500">{detailAgent.manifestUrl}</p>
              </div>
              <button
                type="button"
                onClick={() => setDetailAgent(null)}
                aria-label="Close network details"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <dl className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-2">
              <div>
                <dt className="font-medium text-slate-500">Network Name</dt>
                <dd className="mt-0.5 font-mono text-slate-900">{detailAgent.networkName}</dd>
              </div>
              <div>
                <dt className="font-medium text-slate-500">Front Agent</dt>
                <dd className="mt-0.5 font-mono text-slate-900">{detailAgent.frontMan}</dd>
              </div>
              <div>
                <dt className="font-medium text-slate-500">Status</dt>
                <dd className="mt-1"><StatusBadge status={detailAgent.validationStatus} /></dd>
              </div>
              <div>
                <dt className="font-medium text-slate-500">Added</dt>
                <dd className="mt-0.5 text-slate-900">{new Date(detailAgent.addedAt).toLocaleString()}</dd>
              </div>
            </dl>

            <div className="mt-5">
              {detailAgent.rawManifest ? (
                <JsonPreview
                  title="Fetched agent-manifest.json"
                  content={JSON.stringify(detailAgent.rawManifest, null, 2)}
                />
              ) : (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-xs text-slate-600">
                  Manifest JSON has not been fetched in this session yet (curated seed metadata only). Register or validate the live public URL to inspect the full artifact.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Remove registered network?"
        description={
          pendingDelete
            ? `This removes "${pendingDelete.name}" from your browser-local AgentHub registry. The remote website is not affected.`
            : ''
        }
        confirmLabel="Remove Network"
        destructive
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) removeAgent(pendingDelete.id)
          setPendingDelete(null)
        }}
      />
    </div>
  )
}
