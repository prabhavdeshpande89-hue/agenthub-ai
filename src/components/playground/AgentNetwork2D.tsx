import { useMemo } from 'react'
import type { GraphNode, NetworkGraph } from '../../services/playgroundGraph'

interface AgentNetwork2DProps {
  graph: NetworkGraph
  selectedNodeId: string | null
  onSelectNode: (node: GraphNode | null) => void
  fallbackReason?: string | null
}

function stateColor(node: GraphNode): string {
  if (node.activeState === 'error') return '#ef4444'
  if (node.activeState === 'success') return '#10b981'
  return node.roleColor
}

export function AgentNetwork2D({
  graph,
  selectedNodeId,
  onSelectNode,
  fallbackReason,
}: AgentNetwork2DProps) {
  const layout = useMemo(() => {
    const pos = new Map<string, { x: number; y: number }>()
    const width = 760
    const height = 355
    const cx = width / 2

    const coord = graph.nodes.find((n) => n.kind === 'coordinator')
    const specialists = graph.nodes.filter((n) => n.kind === 'specialist')
    const tools = graph.nodes.filter((n) => n.kind === 'tool')

    if (coord) pos.set(coord.id, { x: cx, y: 78 })

    specialists.forEach((sp, i) => {
      const span = Math.min(460, Math.max(240, specialists.length * 200))
      const startX = cx - span / 2
      const x = specialists.length === 1 ? cx : startX + (i / (specialists.length - 1)) * span
      pos.set(sp.id, { x, y: 184 })
    })

    const toolsByOwner = new Map<string, GraphNode[]>()
    for (const t of tools) {
      const key = t.ownerId || coord?.id || 'root'
      const list = toolsByOwner.get(key) ?? []
      list.push(t)
      toolsByOwner.set(key, list)
    }

    for (const [owner, list] of toolsByOwner.entries()) {
      if (coord && owner === coord.id) {
        list.forEach((t, idx) => {
          const offset = idx === 0 ? -215 : 215
          pos.set(t.id, { x: cx + offset + (idx > 1 ? idx * 28 : 0), y: 78 })
        })
      } else {
        const parent = pos.get(owner) ?? { x: cx, y: 184 }
        const step = Math.min(138, 360 / Math.max(1, list.length))
        list.forEach((t, idx) => {
          const x = parent.x + (idx - (list.length - 1) / 2) * step
          pos.set(t.id, {
            x: Math.max(82, Math.min(width - 82, x)),
            y: 292 + (list.length >= 3 && idx === 1 ? 18 : 0),
          })
        })
      }
    }

    return { width, height, pos }
  }, [graph.nodes])

  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl bg-slate-50/70 topology-grid dark:bg-[#0b1120]">
      {fallbackReason && (
        <div className="absolute top-2.5 left-2.5 z-10 rounded-lg border border-amber-200 bg-amber-50/95 px-2.5 py-1 text-[10px] font-medium text-amber-800 dark:border-amber-500/40 dark:bg-amber-950/80 dark:text-amber-200">
          2D SVG fallback: {fallbackReason}
        </div>
      )}

      <svg
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        className="h-full w-full"
        role="img"
        aria-label={`2D topology of ${graph.networkName}`}
        onClick={() => onSelectNode(null)}
      >
        <defs>
          <filter id="pg-glow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="4" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Edges */}
        {graph.edges.map((edge) => {
          const from = layout.pos.get(edge.from)
          const to = layout.pos.get(edge.to)
          if (!from || !to) return null
          return (
            <g key={edge.id}>
              <line
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={edge.active ? edge.color : 'var(--viz-edge)'}
                strokeWidth={edge.active ? 2.5 : edge.kind === 'delegation' ? 1.8 : 1.2}
                strokeOpacity={edge.active ? 0.95 : 0.65}
                className={edge.active ? 'animate-edge-flow' : undefined}
              />
              {edge.active && (
                <circle r="3.5" fill={edge.color}>
                  <animateMotion dur="1.1s" repeatCount="indefinite" path={`M${from.x},${from.y} L${to.x},${to.y}`} />
                </circle>
              )}
            </g>
          )
        })}

        {/* Nodes */}
        {graph.nodes.map((node) => {
          const p = layout.pos.get(node.id)
          if (!p) return null
          const color = stateColor(node)
          const isSelected = selectedNodeId === node.id
          const isActive = node.activeState === 'active'
          const r = node.kind === 'coordinator' ? 28 : node.kind === 'specialist' ? 22 : 13

          return (
            <g
              key={node.id}
              transform={`translate(${p.x}, ${p.y})`}
              className="cursor-pointer"
              onClick={(e) => {
                e.stopPropagation()
                onSelectNode(node)
              }}
            >
              {(isActive || isSelected) && (
                <circle
                  r={r + 8}
                  fill="none"
                  stroke={color}
                  strokeWidth={isActive ? 2 : 1.5}
                  strokeOpacity={isActive ? 0.7 : 0.45}
                  className={isActive ? 'animate-agent-pulse' : undefined}
                />
              )}
              {node.kind === 'tool' ? (
                <polygon
                  points={`0,-${r} ${r},0 0,${r} -${r},0`}
                  fill="var(--bg-surface)"
                  stroke={color}
                  strokeWidth={isSelected || isActive ? 2.5 : 1.8}
                  filter={isActive ? 'url(#pg-glow)' : undefined}
                />
              ) : (
                <circle
                  r={r}
                  fill="var(--bg-surface)"
                  stroke={color}
                  strokeWidth={isSelected || isActive ? 3 : 2.2}
                  filter={isActive ? 'url(#pg-glow)' : undefined}
                />
              )}
              <circle
                r={node.kind === 'coordinator' ? 9 : node.kind === 'specialist' ? 7 : 4}
                fill={color}
                fillOpacity={isActive ? 1 : 0.8}
              />
              <text
                y={r + (node.kind === 'tool' ? 14 : 16)}
                textAnchor="middle"
                fill="var(--viz-node-text)"
                fontSize={node.kind === 'tool' ? 9.5 : 11.5}
                fontWeight={node.kind === 'tool' ? 500 : 600}
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                {node.label.length > 24 ? `${node.label.slice(0, 23)}…` : node.label}
              </text>
              {node.lastDurationMs !== undefined && (
                <text
                  y={r + (node.kind === 'tool' ? 28 : 30)}
                  textAnchor="middle"
                  fill="#10b981"
                  fontSize="8.5"
                  fontWeight={600}
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {node.lastDurationMs}ms
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
