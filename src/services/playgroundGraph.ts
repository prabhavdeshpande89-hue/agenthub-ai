import type { RuntimeActionCatalogEntry, RuntimeEngine, RuntimeTraceEvent } from '../types/runtime'

export type OrbState =
  | 'idle'
  | 'thinking'
  | 'delegating'
  | 'tool'
  | 'consent'
  | 'completed'
  | 'error'

export type NodeKind = 'coordinator' | 'specialist' | 'tool' | 'external'
export type NodeActiveState = 'idle' | 'active' | 'success' | 'error'

export interface GraphNode {
  id: string
  label: string
  kind: NodeKind
  subtitle: string
  description: string
  roleColor: string // semantic color key: blue | teal | violet | slate
  position: [number, number, number]
  ownerId?: string
  effect?: string
  activeState: NodeActiveState
  lastDurationMs?: number
}

export interface GraphEdge {
  id: string
  from: string
  to: string
  kind: 'delegation' | 'tool' | 'external'
  active: boolean
  color: string
}

export interface NetworkGraph {
  networkName: string
  frontMan: string
  isExternal: boolean
  nodes: GraphNode[]
  edges: GraphEdge[]
}

export interface TimelineEvent {
  id: string
  phase: RuntimeTraceEvent['phase']
  kind: string
  label: string
  detail: string
  status: 'running' | 'ok' | 'error'
  durationMs?: number
  timestamp: string
  agent?: string
  tool?: string
  model?: string
}

const KNOWN_HUB_TOOL_OWNERS: Record<string, string> = {
  website_get_hub_state: 'task_coordinator',
  website_register_agent: 'task_coordinator',
  website_search_registry: 'discovery_agent',
  website_get_network_details: 'discovery_agent',
  website_discover_network: 'discovery_agent',
  website_validate_spec: 'validation_agent',
  website_get_execution_summary: 'validation_agent',
}

function colorForAgent(name: string, kind: NodeKind): string {
  if (kind === 'coordinator') return '#3b82f6' // blue
  const lower = name.toLowerCase()
  if (lower.includes('discover')) return '#14b8a6' // teal
  if (lower.includes('validat') || lower.includes('audit') || lower.includes('trust')) return '#8b5cf6' // violet
  return kind === 'external' ? '#8b5cf6' : '#06b6d4'
}

/**
 * Dynamically builds a real 3D/2D graph from the compiled official runtime Engine.
 * Works for AgentHub AI's 3-agent/7-tool network AND any loaded external peer.
 */
export function buildNetworkGraph(
  engine: RuntimeEngine | null,
  fallbackMeta: {
    networkName: string
    frontMan: string
    isExternalPeer: boolean
    actionNames: Array<{ name: string; effect: string }>
  } | null,
): NetworkGraph {
  if (!engine?.top) {
    const netName = fallbackMeta?.networkName || 'agenthub'
    const front = fallbackMeta?.frontMan || 'task_coordinator'
    return {
      networkName: netName,
      frontMan: front,
      isExternal: Boolean(fallbackMeta?.isExternalPeer),
      nodes: [
        {
          id: front,
          label: front,
          kind: 'coordinator',
          subtitle: 'Front Agent',
          description: 'Waiting for runtime network compilation.',
          roleColor: '#3b82f6',
          position: [0, 0.35, 0],
          activeState: 'idle',
        },
      ],
      edges: [],
    }
  }

  const networkName = engine.top.network.name
  const frontMan = engine.top.network.findFrontMan()
  const config = (engine.top.network.config || {}) as {
    tools?: Array<{
      name?: string
      class?: string
      toolbox?: string
      tools?: Array<string | { url?: string }>
      function?: { description?: string }
    }>
  }
  const rawTools = Array.isArray(config.tools) ? config.tools : []
  const agentSpecs = rawTools.filter((t) => t?.name && !t.class && !t.toolbox)
  const isExternal = Boolean(fallbackMeta?.isExternalPeer)

  const actionByName = new Map<string, RuntimeActionCatalogEntry>()
  try {
    const catalog = engine.actions.catalog({ base: engine.top.base, network: networkName })
    for (const entry of catalog) {
      actionByName.set(`website_${entry.name}`, entry)
    }
  } catch {
    // Catalog optional on external peers without actions
  }

  const nodes: GraphNode[] = []
  const edges: GraphEdge[] = []
  const nodeIds = new Set<string>()

  // 1. Central coordinator (front_man)
  nodes.push({
    id: frontMan,
    label: frontMan,
    kind: 'coordinator',
    subtitle: isExternal ? 'External Front Agent' : 'Coordinator · front_man',
    description:
      agentSpecs.find((s) => s.name === frontMan)?.function?.description ||
      `Primary entry agent for "${networkName}".`,
    roleColor: '#3b82f6',
    position: [0, 0.72, 0],
    activeState: 'idle',
  })
  nodeIds.add(frontMan)

  // 2. Specialist agents arranged around the coordinator
  const specialists = agentSpecs.filter((s) => s.name && s.name !== frontMan)
  const specCount = specialists.length
  const specRadius = specCount <= 2 ? 3.05 : 3.25
  const specPosMap = new Map<string, [number, number, number]>()
  specPosMap.set(frontMan, [0, 0.72, 0])

  specialists.forEach((spec, i) => {
    const name = spec.name!
    const angle =
      specCount === 2
        ? i === 0
          ? Math.PI * 0.92
          : Math.PI * 0.08
        : (i / Math.max(1, specCount)) * Math.PI * 2 + Math.PI / 6
    const x = Math.cos(angle) * specRadius
    const z = Math.sin(angle) * (specCount === 2 ? 0.35 : specRadius * 0.65)
    const y = -0.25
    const pos: [number, number, number] = [x, y, z]
    specPosMap.set(name, pos)
    const color = colorForAgent(name, 'specialist')

    nodes.push({
      id: name,
      label: name,
      kind: 'specialist',
      subtitle: 'Specialist Agent',
      description: spec.function?.description || `Specialist agent inside "${networkName}".`,
      roleColor: color,
      position: pos,
      ownerId: frontMan,
      activeState: 'idle',
    })
    nodeIds.add(name)

    edges.push({
      id: `${frontMan}->${name}`,
      from: frontMan,
      to: name,
      kind: 'delegation',
      active: false,
      color,
    })
  })

  // 3. Tool nodes orbiting their exact owning agent
  const toolsByOwner = new Map<string, Array<{ name: string; description: string; effect?: string }>>()
  const pushTool = (owner: string, name: string, description: string, effect?: string) => {
    if (nodeIds.has(name)) return
    const list = toolsByOwner.get(owner) ?? []
    list.push({ name, description, effect })
    toolsByOwner.set(owner, list)
  }

  for (const spec of agentSpecs) {
    const owner = spec.name!
    for (const ref of spec.tools || []) {
      if (typeof ref === 'string') {
        if (nodeIds.has(ref)) continue
        const actionEntry = actionByName.get(ref)
        if (ref.startsWith('website_') || actionEntry) {
          pushTool(
            KNOWN_HUB_TOOL_OWNERS[ref] || owner,
            ref,
            actionEntry?.description || 'Registered website tool.',
            actionEntry?.effect,
          )
        }
      }
    }
  }

  // Include any website_* actions from catalog not explicitly attached above
  for (const [fullName, entry] of actionByName.entries()) {
    if (!nodes.some((n) => n.id === fullName)) {
      const already = Array.from(toolsByOwner.values()).some((arr) =>
        arr.some((t) => t.name === fullName),
      )
      if (!already) {
        pushTool(
          KNOWN_HUB_TOOL_OWNERS[fullName] || frontMan,
          fullName,
          entry.description,
          entry.effect,
        )
      }
    }
  }

  for (const [owner, list] of toolsByOwner.entries()) {
    const parentPos = specPosMap.get(owner) ?? [0, 0.72, 0]
    const isCenter = owner === frontMan

    list.forEach((tool, idx) => {
      let pos: [number, number, number]
      if (isCenter) {
        if (list.length === 2) {
          pos = [idx === 0 ? -2.2 : 2.2, 1.38, idx === 0 ? -0.35 : -0.35]
        } else {
          const a = (idx / list.length) * Math.PI * 2
          pos = [Math.cos(a) * 2.1, 1.38, Math.sin(a) * 1.1]
        }
      } else {
        const count = list.length
        const spreadX = count === 1 ? 0 : count === 2 ? 1.85 : 1.5
        const offsetX = (idx - (count - 1) / 2) * spreadX
        const offsetZ = (idx % 2 === 0 ? 0.45 : -0.45) + (count === 3 && idx === 1 ? 0.75 : 0)
        pos = [
          parentPos[0] + offsetX,
          parentPos[1] - 1.32,
          parentPos[2] + offsetZ,
        ]
      }
      const ownerColor = colorForAgent(owner, isCenter ? 'coordinator' : 'specialist')

      nodes.push({
        id: tool.name,
        label: tool.name.replace(/^website_/, ''),
        kind: 'tool',
        subtitle: tool.effect === 'irreversible' ? 'Website Tool · Asks First' : 'Website Tool',
        description: tool.description,
        roleColor: tool.effect === 'irreversible' ? '#f59e0b' : ownerColor,
        position: pos,
        ownerId: owner,
        effect: tool.effect,
        activeState: 'idle',
      })
      nodeIds.add(tool.name)

      edges.push({
        id: `${owner}->${tool.name}`,
        from: owner,
        to: tool.name,
        kind: 'tool',
        active: false,
        color: tool.effect === 'irreversible' ? '#f59e0b' : ownerColor,
      })
    })
  }

  return {
    networkName,
    frontMan,
    isExternal,
    nodes,
    edges,
  }
}

/**
 * Applies REAL runtime timeline event states onto the graph without inventing events.
 */
export function applyTraceToGraph(
  base: NetworkGraph,
  timeline: TimelineEvent[],
  execState: 'idle' | 'running' | 'error' | 'done',
): NetworkGraph {
  const nodeStateMap = new Map<string, { state: NodeActiveState; durationMs?: number }>()
  const activeEdgeSet = new Set<string>()

  const resolveToolId = (name?: string) => {
    if (!name) return ''
    if (base.nodes.some((n) => n.id === name)) return name
    const withPrefix = `website_${name}`
    if (base.nodes.some((n) => n.id === withPrefix)) return withPrefix
    return ''
  }

  for (const ev of timeline) {
    if (ev.kind === 'agent' && ev.agent) {
      const state: NodeActiveState =
        ev.status === 'error' ? 'error' : ev.status === 'running' ? 'active' : 'success'
      nodeStateMap.set(ev.agent, { state, durationMs: ev.durationMs })
      if (ev.status === 'running' && ev.agent !== base.frontMan) {
        activeEdgeSet.add(`${base.frontMan}->${ev.agent}`)
      }
    } else if (ev.kind === 'tool' && ev.tool) {
      const toolId = resolveToolId(ev.tool)
      if (toolId) {
        const state: NodeActiveState =
          ev.status === 'error' ? 'error' : ev.status === 'running' ? 'active' : 'success'
        nodeStateMap.set(toolId, { state, durationMs: ev.durationMs })
        const node = base.nodes.find((n) => n.id === toolId)
        if (node?.ownerId && (ev.status === 'running' || execState === 'running')) {
          activeEdgeSet.add(`${node.ownerId}->${toolId}`)
        }
      }
    }
  }

  if (execState === 'running' && !Array.from(nodeStateMap.values()).some((v) => v.state === 'active')) {
    nodeStateMap.set(base.frontMan, { state: 'active' })
  }

  return {
    ...base,
    nodes: base.nodes.map((node) => {
      const hit = nodeStateMap.get(node.id)
      return hit
        ? { ...node, activeState: hit.state, lastDurationMs: hit.durationMs }
        : node
    }),
    edges: base.edges.map((edge) => ({
      ...edge,
      active: activeEdgeSet.has(edge.id),
    })),
  }
}

export function deriveOrbState(
  execState: 'idle' | 'running' | 'error' | 'done',
  sessionState: 'idle' | 'booting' | 'ready' | 'error',
  timeline: TimelineEvent[],
  waitingConsent: boolean,
): OrbState {
  if (waitingConsent) return 'consent'
  if (sessionState === 'error' || execState === 'error') return 'error'
  if (sessionState === 'booting') return 'thinking'
  if (execState === 'running') {
    const latestRunning = [...timeline].reverse().find((ev) => ev.status === 'running')
    if (latestRunning?.kind === 'tool') return 'tool'
    if (latestRunning?.kind === 'agent' && latestRunning.agent && latestRunning.agent !== 'task_coordinator') {
      return 'delegating'
    }
    return 'thinking'
  }
  if (execState === 'done') return 'completed'
  return 'idle'
}
