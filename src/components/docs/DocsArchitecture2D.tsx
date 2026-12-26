import { useState } from 'react'
import { X } from 'lucide-react'

interface ArchNode {
  id: string
  label: string
  sub: string
  x: number
  y: number
  color: string
  detail: string
}

const NODES: ArchNode[] = [
  { id: 'browser', label: 'Browser & User', sub: 'UI / Consent', x: 96, y: 80, color: '#3b82f6', detail: 'Hosts React SPA, ConsentModal, ActionConfirmModal, and in-memory BYOK state.' },
  { id: 'runtime', label: 'Official Runtime', sub: '/runtime/index.js', x: 280, y: 80, color: '#6366f1', detail: 'Verbatim patched nsdeploy browser runtime (Apache 2.0). Enforces depth, call, and deadline limits.' },
  { id: 'llm', label: 'BYOK LLM Router', sub: 'Otari / Gemini / etc.', x: 500, y: 64, color: '#06b6d4', detail: 'Receives Bearer token directly from LlmClient when user configures a key. Never shared with peers.' },
  { id: 'storage', label: 'localStorage', sub: 'Registry & Logs', x: 96, y: 205, color: '#64748b', detail: 'Stores agenthub.registry.v1, agenthub.logs.v1, theme, and optional opted-in key.' },
  { id: 'coord', label: 'task_coordinator', sub: 'front_man', x: 280, y: 175, color: '#3b82f6', detail: 'Primary entry agent. Delegates to discovery_agent & validation_agent; handles hub state & confirmed registration.' },
  { id: 'disc', label: 'discovery_agent', sub: 'Specialist', x: 185, y: 265, color: '#14b8a6', detail: 'Searches catalog, reads stored metadata, fetches public manifests with credentials: "omit".' },
  { id: 'val', label: 'validation_agent', sub: 'Specialist', x: 375, y: 265, color: '#8b5cf6', detail: 'Audits MVP Profile 0.3 structural rules and summarizes public execution counts.' },
  { id: 'tools', label: '7 Website Tools', sub: 'site-actions.js', x: 280, y: 342, color: '#10b981', detail: '6 read-only tools + 1 irreversible tool (website_register_agent) exposed via ActionRegistry.' },
  { id: 'peers', label: 'External Networks', sub: 'Consent Required', x: 575, y: 215, color: '#f59e0b', detail: 'Public HTTPS Open Agentic Web peers fetched locally after explicit ConsentModal approval.' },
]

const EDGES: Array<{ from: string; to: string; color: string; dashed?: boolean }> = [
  { from: 'browser', to: 'runtime', color: '#3b82f6' },
  { from: 'browser', to: 'storage', color: '#64748b' },
  { from: 'runtime', to: 'llm', color: '#06b6d4' },
  { from: 'runtime', to: 'coord', color: '#3b82f6' },
  { from: 'coord', to: 'disc', color: '#14b8a6' },
  { from: 'coord', to: 'val', color: '#8b5cf6' },
  { from: 'disc', to: 'tools', color: '#10b981' },
  { from: 'val', to: 'tools', color: '#10b981' },
  { from: 'coord', to: 'tools', color: '#10b981' },
  { from: 'disc', to: 'peers', color: '#f59e0b', dashed: true },
  { from: 'runtime', to: 'peers', color: '#f59e0b', dashed: true },
]

export function DocsArchitecture2D() {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = NODES.find((n) => n.id === selectedId) ?? null
  const map = new Map(NODES.map((n) => [n.id, n]))

  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl bg-slate-50/70 topology-grid p-2 dark:bg-[#0b1120]">
      <svg viewBox="0 0 675 385" className="h-full w-full" role="img" aria-label="2D AgentHub AI architecture diagram" onClick={() => setSelectedId(null)}>
        {EDGES.map((e, i) => {
          const f = map.get(e.from)!
          const t = map.get(e.to)!
          const active = selectedId === e.from || selectedId === e.to
          return (
            <line
              key={i}
              x1={f.x}
              y1={f.y}
              x2={t.x}
              y2={t.y}
              stroke={e.color}
              strokeWidth={active ? 2.5 : 1.6}
              strokeOpacity={active ? 0.95 : 0.55}
              strokeDasharray={e.dashed ? '6 5' : undefined}
              className={e.dashed ? 'animate-agent-flow' : undefined}
            />
          )
        })}

        {NODES.map((n) => {
          const active = selectedId === n.id
          return (
            <g
              key={n.id}
              transform={`translate(${n.x}, ${n.y})`}
              className="cursor-pointer"
              onClick={(ev) => {
                ev.stopPropagation()
                setSelectedId(active ? null : n.id)
              }}
            >
              <rect
                x="-66"
                y="-22"
                width="132"
                height="44"
                rx="10"
                fill="var(--bg-surface)"
                stroke={n.color}
                strokeWidth={active ? 2.5 : 1.5}
              />
              <text y="-2" textAnchor="middle" fill="var(--viz-node-text)" fontSize="10" fontWeight="600" fontFamily="ui-monospace, monospace">
                {n.label}
              </text>
              <text y="11" textAnchor="middle" fill="var(--viz-node-sub)" fontSize="8">
                {n.sub}
              </text>
            </g>
          )
        })}
      </svg>

      {selected && (
        <div className="animate-msg-in absolute right-3 bottom-3 left-3 max-w-sm rounded-xl border border-slate-200 bg-white/95 p-3 text-xs shadow-lg backdrop-blur sm:left-auto dark:border-slate-700 dark:bg-slate-900/95">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono font-semibold text-slate-900 dark:text-white">{selected.label}</span>
            <button type="button" onClick={() => setSelectedId(null)} aria-label="Close details" className="text-slate-400 hover:text-slate-600">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">{selected.detail}</p>
        </div>
      )}
    </div>
  )
}
