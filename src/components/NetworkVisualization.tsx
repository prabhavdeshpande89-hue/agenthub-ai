import { ArrowUpRight, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { StatusBadge } from './StatusBadge'

interface NetworkNode {
  id: string
  label: string
  role: string
  x: number
  y: number
  tone: 'blue' | 'violet' | 'slate'
  status: 'validated' | 'unverified'
  origin: string
  description: string
  capabilities: string[]
}

const NODES: NetworkNode[] = [
  {
    id: 'hub',
    label: 'AgentHub AI',
    role: 'Discovery Hub',
    x: 260,
    y: 165,
    tone: 'blue',
    status: 'validated',
    origin: 'agenthub-ai (caller)',
    description: 'Coordinates browser-local discovery, deterministic validation, and consent-gated peer loading.',
    capabilities: ['Registry', 'Spec Validator', 'TraceBus'],
  },
  {
    id: 'atlas',
    label: 'Agent Atlas',
    role: 'Directory Peer',
    x: 92,
    y: 78,
    tone: 'violet',
    status: 'unverified',
    origin: 'agent-atlas-phi.vercel.app',
    description: 'Community directory and trust checker for public open agentic websites.',
    capabilities: ['Discovery', 'MCP'],
  },
  {
    id: 'trustdesk',
    label: 'TrustDesk',
    role: 'Verification Peer',
    x: 428,
    y: 74,
    tone: 'violet',
    status: 'unverified',
    origin: 'ghea12.github.io/trustdesk',
    description: 'Runs deterministic artifact checks and exposes read-only verification bridge actions.',
    capabilities: ['Checks', 'Bridge'],
  },
  {
    id: 'pizza',
    label: 'Little Oven',
    role: 'Reference Example',
    x: 95,
    y: 256,
    tone: 'slate',
    status: 'validated',
    origin: '127.0.0.1 / [::1]:8083',
    description: 'Official Cognizant Marrow Point restaurant example demonstrating local actions and peer hand-offs.',
    capabilities: ['Site Actions', 'Order Dialog'],
  },
  {
    id: 'tours',
    label: 'Harbor Tours',
    role: 'Reference Example',
    x: 428,
    y: 256,
    tone: 'slate',
    status: 'validated',
    origin: 'localhost:8081',
    description: 'Official reference site offering read-only bridge queries and peer collaboration.',
    capabilities: ['Read Bridge', 'Peer Links'],
  },
]

const EDGES: Array<{ from: string; to: string; protocol: string }> = [
  { from: 'hub', to: 'atlas', protocol: 'HTTPS GET + CORS' },
  { from: 'hub', to: 'trustdesk', protocol: 'Consent + Manifest' },
  { from: 'hub', to: 'pizza', protocol: 'Local Ref' },
  { from: 'hub', to: 'tours', protocol: 'Local Ref' },
  { from: 'pizza', to: 'tours', protocol: 'Peer URL' },
]

interface NetworkVisualizationProps {
  compact?: boolean
}

export function NetworkVisualization({ compact = false }: NetworkVisualizationProps) {
  const [selectedId, setSelectedId] = useState<string>('hub')
  const selected = NODES.find((n) => n.id === selectedId) ?? NODES[0]

  return (
    <div className={`grid gap-4 ${compact ? 'lg:grid-cols-5' : 'lg:grid-cols-12'}`}>
      <div
        className={`relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs ${
          compact ? 'lg:col-span-3' : 'lg:col-span-8'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <span className="h-2 w-2 rounded-full bg-blue-600" />
            Interactive Topology Preview (click any node)
          </div>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
            Illustrative Map
          </span>
        </div>

        <div className="topology-grid p-3">
          <svg
            viewBox="0 0 520 330"
            className="h-auto w-full select-none"
            role="img"
            aria-label="Interactive visualization of interconnected Open Agentic Web nodes"
          >
            {EDGES.map((edge) => {
              const from = NODES.find((n) => n.id === edge.from)!
              const to = NODES.find((n) => n.id === edge.to)!
              const active = selectedId === edge.from || selectedId === edge.to
              return (
                <g key={`${edge.from}-${edge.to}`}>
                  <line
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke={active ? 'var(--viz-edge-active)' : 'var(--viz-edge)'}
                    strokeWidth={active ? 2.2 : 1.5}
                    strokeDasharray={edge.protocol === 'Peer URL' ? '5 4' : undefined}
                    className="transition-all duration-200"
                  />
                </g>
              )
            })}

            {NODES.map((node) => {
              const isSelected = node.id === selectedId
              const fill =
                node.tone === 'blue'
                  ? isSelected
                    ? 'var(--accent-primary)'
                    : 'var(--viz-node-blue-bg)'
                  : node.tone === 'violet'
                    ? isSelected
                      ? 'var(--accent-secondary)'
                      : 'var(--viz-node-violet-bg)'
                    : isSelected
                      ? 'var(--viz-node-slate-selected)'
                      : 'var(--viz-node-slate-bg)'
              const stroke =
                node.tone === 'blue'
                  ? 'var(--viz-node-blue-stroke)'
                  : node.tone === 'violet'
                    ? 'var(--viz-node-violet-stroke)'
                    : 'var(--viz-node-slate-stroke)'
              const textColor = isSelected ? 'var(--viz-node-text-selected)' : 'var(--viz-node-text)'
              const subColor = isSelected ? 'var(--viz-node-sub-selected)' : 'var(--viz-node-sub)'

              return (
                <g
                  key={node.id}
                  onClick={() => setSelectedId(node.id)}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setSelectedId(node.id)
                    }
                  }}
                  aria-label={`Inspect ${node.label}`}
                >
                  <rect
                    x={node.x - 66}
                    y={node.y - 28}
                    width={132}
                    height={56}
                    rx={14}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={isSelected ? 2.5 : 1.25}
                    className="transition-all duration-200"
                  />
                  <text
                    x={node.x}
                    y={node.y - 4}
                    textAnchor="middle"
                    fill={textColor}
                    fontSize="12.5"
                    fontWeight="600"
                  >
                    {node.label}
                  </text>
                  <text
                    x={node.x}
                    y={node.y + 14}
                    textAnchor="middle"
                    fill={subColor}
                    fontSize="10"
                  >
                    {node.role}
                  </text>
                </g>
              )
            })}
          </svg>
        </div>
      </div>

      <div
        className={`flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs ${
          compact ? 'lg:col-span-2' : 'lg:col-span-4'
        }`}
      >
        <div>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-violet-600">
                {selected.role}
              </p>
              <h3 className="mt-1 text-lg font-semibold text-slate-900">{selected.label}</h3>
            </div>
            <StatusBadge status={selected.status} />
          </div>

          <p className="mt-2 font-mono text-xs text-slate-500">{selected.origin}</p>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">{selected.description}</p>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {selected.capabilities.map((cap) => (
              <span
                key={cap}
                className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
              >
                {cap}
              </span>
            ))}
          </div>

          <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-xs text-blue-800">
            <div className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              <span>
                Cross-origin peer calls run in the caller&apos;s browser after explicit user consent. Keys never leave the selected LLM router.
              </span>
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-center gap-2">
          <Link
            to="/discover"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-slate-800"
          >
            Explore Agents
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            to="/validator"
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Validate
          </Link>
        </div>
      </div>
    </div>
  )
}
