import { ArrowLeft, ArrowRight, Pause, Play } from 'lucide-react'
import { useEffect, useState } from 'react'
import { WORKFLOW_DEMOS } from '../../data/docsData'

export function WorkflowStepper() {
  const [workflowId, setWorkflowId] = useState(WORKFLOW_DEMOS[0].id)
  const [stepIdx, setStepIdx] = useState(0)
  const [playing, setPlaying] = useState(false)

  const active = WORKFLOW_DEMOS.find((w) => w.id === workflowId) ?? WORKFLOW_DEMOS[0]

  useEffect(() => {
    if (!playing) return
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    if (reduced) return
    const id = window.setInterval(() => {
      setStepIdx((prev) => (prev + 1) % active.steps.length)
    }, 1800)
    return () => window.clearInterval(id)
  }, [playing, active.steps.length])

  const selectWorkflow = (id: string) => {
    setWorkflowId(id)
    setStepIdx(0)
    setPlaying(false)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {WORKFLOW_DEMOS.map((wf) => (
            <button
              key={wf.id}
              type="button"
              onClick={() => selectWorkflow(wf.id)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                wf.id === active.id
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {wf.title}
            </button>
          ))}
        </div>
        <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:border-amber-500/35 dark:bg-amber-950/35 dark:text-amber-300">
          Educational demo (not live trace)
        </span>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 topology-grid dark:border-slate-700/80 dark:bg-[#0b1120]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {active.title}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{active.summary}</p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              disabled={stepIdx === 0}
              aria-label="Previous step"
              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? 'Pause workflow' : 'Auto-play workflow'}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700"
            >
              {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              {playing ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.min(active.steps.length - 1, i + 1))}
              disabled={stepIdx >= active.steps.length - 1}
              aria-label="Next step"
              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {active.steps.map((step, idx) => {
            const isActive = idx === stepIdx
            const isPast = idx < stepIdx
            return (
              <button
                key={step.label}
                type="button"
                onClick={() => {
                  setStepIdx(idx)
                  setPlaying(false)
                }}
                className={`rounded-xl border p-3.5 text-left transition-all duration-300 ${
                  isActive
                    ? 'scale-[1.02] bg-white shadow-md dark:bg-slate-800'
                    : isPast
                      ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-500/30 dark:bg-emerald-950/20'
                      : 'border-slate-200 bg-white/70 opacity-75 hover:opacity-100 dark:border-slate-700 dark:bg-slate-900/50'
                }`}
                style={isActive ? { borderColor: step.accent } : undefined}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11px] font-bold text-white"
                    style={{ backgroundColor: isPast ? '#10b981' : step.accent }}
                  >
                    {idx + 1}
                  </span>
                  <span className="truncate font-mono text-[10px] text-slate-500 dark:text-slate-400">
                    {step.actor}
                  </span>
                </div>
                <p className="mt-2.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {step.label}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                  {step.detail}
                </p>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
