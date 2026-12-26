import { ChevronDown, ChevronUp, Network, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { AgentManifest } from '../../types/agentic'

interface ValidatorNetworkGraphProps {
  jsonText: string
  manifest: AgentManifest | null
  sourceUrl: string
  overall?: 'pass' | 'warn' | 'fail'
}

interface ArchNode {
  id: string
  label: string
  sub: string
  kind: 'origin' | 'manifest' | 'network' | 'front' | 'agent' | 'tool'
  x: number
  y: number
  color: string
  detail: string
}

interface ArchEdge {
  from: string
  to: string
  color: string
}

function safeParseObject(raw: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}

export function ValidatorNetworkGraph({
  jsonText,
  manifest,
  sourceUrl,
  overall,
}: ValidatorNetworkGraphProps) {
  const [open, setOpen] = useState(true)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const arch = useMemo(() => {
    const parsed = safeParseObject(jsonText)
    const nodes: ArchNode[] = []
    const edges: ArchEdge[] = []
    const ids = new Set<string>()

    const addNode = (n: ArchNode) => {
      if (ids.has(n.id)) return
      ids.add(n.id)
      nodes.push(n)
    }

    let originLabel = 'local-editor'
    try {
      if (sourceUrl && /^https?:\/\//i.test(sourceUrl)) {
        originLabel = new URL(sourceUrl).origin
      }
    } catch {
      originLabel = 'local-editor'
    }

    const isManifestDoc = Boolean(parsed && Array.isArray(parsed.networks))
    const effManifest = (isManifestDoc ? parsed : manifest) as AgentManifest | null
    const firstNet = effManifest?.networks?.[0]
    const rawTools = Array.isArray(parsed?.tools)
      ? (parsed.tools as Array<{ name?: string; class?: string; toolbox?: string; tools?: string[]; function?: { description?: string } }>)
      : []
    const agentDefs = rawTools.filter((t) => t?.name && !t.class && !t.toolbox)
    const toolDefs = rawTools.filter((t) => t?.name && (t.class || t.toolbox))

    const frontName = firstNet?.front_man || agentDefs[0]?.name || ''
    const networkLabel = firstNet?.name || (parsed ? 'network.json' : 'Unparsed')

    // Row 1: Origin -> Manifest -> Network JSON
    addNode({
      id: 'origin',
      label: originLabel.replace(/^https?:\/\//, ''),
      sub: 'Website Origin',
      kind: 'origin',
      x: 130,
      y: 72,
      color: '#3b82f6',
      detail: sourceUrl || 'Edited directly in browser JSON editor.',
    })

    if (effManifest || isManifestDoc) {
      addNode({
        id: 'manifest',
        label: 'agent-manifest.json',
        sub: effManifest?.brand || 'Manifest',
        kind: 'manifest',
        x: 380,
        y: 72,
        color: '#6366f1',
        detail: `Brand: ${effManifest?.brand || 'unspecified'} · Networks declared: ${effManifest?.networks?.length ?? 0}`,
      })
      edges.push({ from: 'origin', to: 'manifest', color: '#3b82f6' })
    }

    if (!isManifestDoc || firstNet) {
      addNode({
        id: 'network',
        label: networkLabel,
        sub: 'Network JSON',
        kind: 'network',
        x: effManifest || isManifestDoc ? 630 : 380,
        y: 72,
        color: '#8b5cf6',
        detail: `Resolved network document (${agentDefs.length} agents, ${toolDefs.length} tool declarations).`,
      })
      edges.push({
        from: effManifest || isManifestDoc ? 'manifest' : 'origin',
        to: 'network',
        color: '#8b5cf6',
      })
    }

    // Row 2: Front Agent -> Declared Specialist Agents
    if (frontName) {
      addNode({
        id: `agent:${frontName}`,
        label: frontName,
        sub: 'Front Agent',
        kind: 'front',
        x: 380,
        y: 175,
        color: overall === 'fail' ? '#f43f5e' : overall === 'pass' ? '#10b981' : '#3b82f6',
        detail:
          agentDefs.find((a) => a.name === frontName)?.function?.description ||
          'Declared front_man entry agent.',
      })
      edges.push({
        from: ids.has('network') ? 'network' : ids.has('manifest') ? 'manifest' : 'origin',
        to: `agent:${frontName}`,
        color: '#3b82f6',
      })
    }

    const specialists = agentDefs.filter((a) => a.name && a.name !== frontName).slice(0, 5)
    specialists.forEach((sp, i) => {
      const span = Math.min(540, Math.max(220, specialists.length * 190))
      const x = specialists.length === 1 ? 380 : 380 - span / 2 + (i / (specialists.length - 1)) * span
      addNode({
        id: `agent:${sp.name}`,
        label: sp.name!,
        sub: 'Declared Agent',
        kind: 'agent',
        x,
        y: 258,
        color: '#14b8a6',
        detail: sp.function?.description || 'Specialist agent declared in network JSON.',
      })
      if (frontName) {
        edges.push({ from: `agent:${frontName}`, to: `agent:${sp.name}`, color: '#14b8a6' })
      }
    })

    // Row 3: Website Tools (real declarations only)
    const displayTools = toolDefs.slice(0, 8)
    displayTools.forEach((tool, i) => {
      const count = displayTools.length
      const startX = 68
      const endX = 692
      const x = count === 1 ? 380 : startX + (i / (count - 1)) * (endX - startX)
      const label = tool.name!.replace(/^website_/, '')
      addNode({
        id: `tool:${tool.name}`,
        label: label.length > 16 ? `${label.slice(0, 15)}…` : label,
        sub: tool.toolbox ? 'Website Tool' : 'Tool',
        kind: 'tool',
        x,
        y: 332,
        color: '#8b5cf6',
        detail: `Declared tool: ${tool.name}${tool.toolbox ? ` (toolbox: ${tool.toolbox})` : ''}`,
      })
      const owner = agentDefs.find((a) => Array.isArray(a.tools) && a.tools.includes(tool.name!))
      const fromId = owner?.name && ids.has(`agent:${owner.name}`) ? `agent:${owner.name}` : frontName ? `agent:${frontName}` : 'network'
      if (ids.has(fromId)) {
        edges.push({ from: fromId, to: `tool:${tool.name}`, color: '#8b5cf6' })
      }
    })

    return { nodes, edges, isParsed: Boolean(parsed) }
  }, [jsonText, manifest, sourceUrl, overall])

  const selectedNode = arch.nodes.find((n) => n.id === selectedId) ?? null
  const byId = useMemo(() => new Map(arch.nodes.map((n) => [n.id, n])), [arch.nodes])

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left"
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
            <Network className="h-4 w-4" />
          </div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Network Architecture Graph
          </h2>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {arch.nodes.length} nodes · {arch.edges.length} links
          </span>
        </div>
        {open ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
      </button>

      {open && (
        <div className="relative border-t border-slate-100 bg-slate-50/70 p-4 topology-grid dark:border-slate-700/70 dark:bg-[#0b1120]">
          {!arch.isParsed ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              Enter valid JSON in the editor or fetch a public URL to visualize the declared architecture.
            </div>
          ) : (
            <div className="relative">
              <svg
                viewBox="0 0 760 375"
                className="h-auto w-full max-h-[380px]"
                role="img"
                aria-label="Declared specification architecture graph"
                onClick={() => setSelectedId(null)}
              >
                {arch.edges.map((e, i) => {
                  const f = byId.get(e.from)
                  const t = byId.get(e.to)
                  if (!f || !t) return null
                  const highlight = selectedId === e.from || selectedId === e.to
                  return (
                    <line
                      key={`${e.from}-${e.to}-${i}`}
                      x1={f.x}
                      y1={f.y}
                      x2={t.x}
                      y2={t.y}
                      stroke={e.color}
                      strokeWidth={highlight ? 2.5 : 1.5}
                      strokeOpacity={highlight ? 0.95 : 0.45}
                      className="animate-agent-flow"
                    />
                  )
                })}

                {arch.nodes.map((n) => {
                  const active = selectedId === n.id
                  const w = n.kind === 'tool' ? 84 : 138
                  const h = n.kind === 'tool' ? 32 : 42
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
                      {active && (
                        <rect
                          x={-w / 2 - 4}
                          y={-h / 2 - 4}
                          width={w + 8}
                          height={h + 8}
                          rx={13}
                          fill="none"
                          stroke={n.color}
                          strokeWidth="2"
                          strokeOpacity="0.6"
                          className="animate-agent-pulse"
                        />
                      )}
                      <rect
                        x={-w / 2}
                        y={-h / 2}
                        width={w}
                        height={h}
                        rx={10}
                        fill="var(--bg-surface)"
                        stroke={n.color}
                        strokeWidth={active ? 2.2 : 1.4}
                      />
                      <text
                        y={n.kind === 'tool' ? 3 : -2}
                        textAnchor="middle"
                        fill="var(--viz-node-text)"
                        fontSize={n.kind === 'tool' ? 8.5 : 10}
                        fontWeight={600}
                        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                      >
                        {n.label.length > 20 ? `${n.label.slice(0, 19)}…` : n.label}
                      </text>
                      {n.kind !== 'tool' && (
                        <text
                          y={11}
                          textAnchor="middle"
                          fill="var(--viz-node-sub)"
                          fontSize="8"
                        >
                          {n.sub}
                        </text>
                      )}
                    </g>
                  )
                })}
              </svg>

              {selectedNode && (
                <div className="animate-msg-in mt-3 flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white/95 p-3 text-xs shadow-sm backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: selectedNode.color }} />
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {selectedNode.label}
                      </span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {selectedNode.sub}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                      {selectedNode.detail}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    aria-label="Close node details"
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
