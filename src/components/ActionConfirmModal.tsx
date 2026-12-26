import { AlertTriangle, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { RuntimeActionConfirmItem } from '../types/runtime'

interface ActionConfirmModalProps {
  items: RuntimeActionConfirmItem[] | null
  onDecision: (confirmed: boolean) => void
}

export function ActionConfirmModal({ items, onDecision }: ActionConfirmModalProps) {
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (!items || items.length === 0) return
    headingRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onDecision(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [items, onDecision])

  if (!items || items.length === 0) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="action-confirm-title"
      onClick={() => onDecision(false)}
    >
      <div
        className="animate-modal-in w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-[#1e293b]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-200">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="action-confirm-title"
                ref={headingRef}
                tabIndex={-1}
                className="text-base font-semibold text-slate-900 outline-none"
              >
                Confirm state-changing action?
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Review the exact action, origin, and arguments before authorizing execution (§3.1, §5).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onDecision(false)}
            aria-label="Decline action"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="custom-scrollbar mt-4 max-h-72 space-y-3 overflow-auto">
          {items.map((item, idx) => (
            <div key={`${item.action}-${idx}`} className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono font-semibold text-slate-900">{item.action}</span>
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-800">
                  {item.effect}
                </span>
              </div>
              <p className="mt-1 font-mono text-[11px] text-slate-500">Origin: {item.origin}</p>
              {item.description && (
                <p className="mt-1.5 text-slate-600">{item.description}</p>
              )}
              <pre className="mt-2 overflow-auto rounded-lg border border-slate-200 bg-white p-2.5 font-mono text-[11px] text-slate-800">
                {JSON.stringify(item.arguments, null, 2)}
              </pre>
            </div>
          ))}
        </div>

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => onDecision(false)}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Don&apos;t Run
          </button>
          <button
            type="button"
            onClick={() => onDecision(true)}
            className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
          >
            Confirm Action
          </button>
        </div>
      </div>
    </div>
  )
}
