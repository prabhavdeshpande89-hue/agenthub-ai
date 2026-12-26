import { Check, Copy, ShieldCheck, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { extractNetworkName, extractToolName, sanitizeLogForExport } from '../../services/logsAnalytics'
import { llmConfigStore } from '../../services/llmConfigStore'
import type { ActivityLogEntry } from '../../types/agentic'
import { StatusBadge } from '../StatusBadge'
import { InteractiveJsonViewer } from '../playground/InteractiveJsonViewer'

interface LogDetailsDrawerProps {
  entry: ActivityLogEntry | null
  onClose: () => void
}

export function LogDetailsDrawer({ entry, onClose }: LogDetailsDrawerProps) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!entry) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [entry, onClose])

  if (!entry) return null

  const activeKey = llmConfigStore.getSnapshot().apiKey
  const safeEntry = sanitizeLogForExport(entry, activeKey)
  const toolName = extractToolName(safeEntry)
  const networkName = extractNetworkName(safeEntry)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(safeEntry, null, 2))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Execution details drawer"
      onClick={onClose}
    >
      <div
        className="animate-modal-in flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-[#0f172a]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-700">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Execution Details
              </h2>
              <StatusBadge status={safeEntry.status} />
            </div>
            <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {safeEntry.id}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close execution details"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="custom-scrollbar flex-1 space-y-4 overflow-y-auto p-5">
          <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-700 dark:bg-slate-800/50">
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Agent</dt>
              <dd className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-slate-100">
                {safeEntry.agentName}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Network</dt>
              <dd className="mt-0.5 font-mono text-slate-800 dark:text-slate-200">{networkName}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Category</dt>
              <dd className="mt-0.5 capitalize text-slate-800 dark:text-slate-200">{safeEntry.category}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Duration</dt>
              <dd className="mt-0.5 font-mono text-slate-800 dark:text-slate-200">
                {safeEntry.durationMs === null ? 'Not recorded' : `${safeEntry.durationMs} ms`}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Timestamp</dt>
              <dd className="mt-0.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                {new Date(safeEntry.timestamp).toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Source</dt>
              <dd className="mt-0.5 text-slate-800 dark:text-slate-200">
                {safeEntry.isDemoData ? 'Demo catalog entry' : 'Real browser execution'}
              </dd>
            </div>
            {toolName && (
              <div className="col-span-2">
                <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Detected Tool</dt>
                <dd className="mt-0.5 font-mono font-semibold text-violet-600 dark:text-violet-400">
                  {toolName}
                </dd>
              </div>
            )}
          </dl>

          <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-700 dark:bg-slate-800/40">
            <p className="font-semibold text-slate-900 dark:text-slate-100">Executed Action</p>
            <p className="mt-1 text-slate-700 dark:text-slate-200">{safeEntry.action}</p>
            {safeEntry.details && (
              <>
                <p className="mt-3 font-semibold text-slate-900 dark:text-slate-100">Recorded Details</p>
                <p className="mt-1 break-words leading-relaxed text-slate-600 dark:text-slate-300">
                  {safeEntry.details}
                </p>
              </>
            )}
          </div>

          <InteractiveJsonViewer
            data={safeEntry}
            title="Sanitized Log Record (JSON)"
            defaultExpandedDepth={2}
            maxHeightClass="max-h-72"
          />

          <div className="flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-[11px] text-blue-900 dark:border-blue-500/30 dark:bg-blue-950/30 dark:text-blue-200">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
            <span>
              API keys, Authorization headers, and private <code className="font-mono">sly_data</code> are never stored in Activity Logs or exports.
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3.5 dark:border-slate-700">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied JSON' : 'Copy Details'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  )
}
