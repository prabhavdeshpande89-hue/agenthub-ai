import { ShieldAlert, ShieldCheck, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { RuntimeConsentInfo } from '../types/runtime'

interface ConsentModalProps {
  info: RuntimeConsentInfo | null
  onDecision: (decision: 'allow' | 'always' | 'decline') => void
}

export function ConsentModal({ info, onDecision }: ConsentModalProps) {
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (!info) return
    headingRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onDecision('decline')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [info, onDecision])

  if (!info) return null

  const requestText = String(info.requestText || '')
  const previewTruncated = requestText.length > 140

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="consent-modal-title"
      onClick={() => onDecision('decline')}
    >
      <div
        className="animate-modal-in w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-[#1e293b]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600 ring-1 ring-violet-100">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="consent-modal-title"
                ref={headingRef}
                tabIndex={-1}
                className="text-base font-semibold text-slate-900 outline-none"
              >
                Approve external {info.kind === 'mcp' ? 'MCP server' : 'peer network'} contact?
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                MVP Profile 0.3 §3.2 requires your explicit approval before contacting another origin.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onDecision('decline')}
            aria-label="Decline and close"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <dl className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
          <div className="flex justify-between gap-3">
            <dt className="font-medium text-slate-500">Target Label</dt>
            <dd className="font-semibold text-slate-900">{info.peerLabel || 'External Peer'}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="font-medium text-slate-500">Target Origin</dt>
            <dd className="break-all font-mono text-slate-900">{info.peerOrigin}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="font-medium text-slate-500">Request Kind</dt>
            <dd className="capitalize text-slate-800">{info.kind || 'network'} (fetch-and-run-locally)</dd>
          </div>
        </dl>

        {requestText && (
          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-700">
              Full request text to share{previewTruncated ? ' (exceeds standard 140-char preview)' : ''}:
            </p>
            <pre className="custom-scrollbar mt-1.5 max-h-32 overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] whitespace-pre-wrap text-slate-700">
              {requestText}
            </pre>
          </div>
        )}

        <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-xs leading-relaxed text-blue-900">
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
            <span>
              Your LLM API key, chat history, and private <code className="font-mono">sly_data</code> are <strong>never</strong> sent to this origin. The peer network runs locally in your browser using your active router. Only approve if you trust the destination and request text contains no PII.
            </span>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => onDecision('decline')}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={() => onDecision('always')}
            className="rounded-xl border border-violet-200 bg-violet-50 px-4 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-100"
          >
            Allow for Session
          </button>
          <button
            type="button"
            onClick={() => onDecision('allow')}
            className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Allow Once
          </button>
        </div>
      </div>
    </div>
  )
}
