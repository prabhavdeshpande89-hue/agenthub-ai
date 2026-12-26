import Ajv from 'ajv'
import type {
  AgentManifest,
  AgentNetworkDocument,
  CheckStatus,
  ValidationFinding,
  ValidationReport,
} from '../types/agentic'

const ajv = new Ajv({ strict: false, allErrors: true })

const SECRET_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'Anthropic key', regex: /\bsk-ant-[A-Za-z0-9_-]{16,}\b/ },
  { label: 'OpenRouter key', regex: /\bsk-or-[A-Za-z0-9_-]{16,}\b/ },
  { label: 'OpenAI-style key', regex: /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b/ },
  { label: 'Otari key', regex: /\botk_[A-Za-z0-9_-]{12,}\b/ },
  { label: 'Google API key', regex: /\bAIza[0-9A-Za-z_-]{20,}\b/ },
  { label: 'Groq key', regex: /\bgsk_[A-Za-z0-9]{16,}\b/ },
  { label: 'Hugging Face token', regex: /\bhf_[A-Za-z0-9]{16,}\b/ },
  { label: 'GitHub token', regex: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/ },
  { label: 'Bearer token literal', regex: /"authorization"\s*:\s*"Bearer\s+(?!<|\{|\$\{)[A-Za-z0-9._-]{16,}"/i },
]

function isLoopbackUrl(raw: string): boolean {
  try {
    const u = new URL(raw)
    return ['localhost', '127.0.0.1', '[::1]', '::1'].includes(u.hostname.toLowerCase())
  } catch {
    return false
  }
}

function isMcpRef(ref: unknown): boolean {
  if (typeof ref === 'object' && ref !== null) return true
  if (typeof ref !== 'string') return false
  if (!/^https?:\/\//i.test(ref)) return false
  const lower = ref.toLowerCase()
  return lower.endsWith('/mcp') || lower.includes('/mcp/') || lower.includes('//mcp.') || lower.includes('.mcp.')
}

function isExternalNetworkRef(ref: string): boolean {
  return (/^https?:\/\//i.test(ref) || ref.startsWith('/')) && !isMcpRef(ref)
}

function countStatuses(findings: ValidationFinding[]): Record<CheckStatus, number> {
  const counts: Record<CheckStatus, number> = { pass: 0, warn: 0, review: 0, fail: 0, info: 0 }
  for (const item of findings) counts[item.status] += 1
  return counts
}

function hasUnresolvedSubstitution(obj: unknown, depth = 0): string | null {
  if (depth > 32 || obj == null) return null
  if (typeof obj === 'string') {
    if (/^\$\{\??[^}]+\}$/.test(obj.trim())) return obj.trim()
    return null
  }
  if (Array.isArray(obj)) {
    for (const item of obj) {
      const hit = hasUnresolvedSubstitution(item, depth + 1)
      if (hit) return hit
    }
    return null
  }
  if (typeof obj === 'object') {
    for (const value of Object.values(obj as Record<string, unknown>)) {
      const hit = hasUnresolvedSubstitution(value, depth + 1)
      if (hit) return hit
    }
  }
  return null
}

function hasLocalFilePath(obj: unknown, depth = 0): string | null {
  if (depth > 32 || obj == null) return null
  if (typeof obj === 'string') {
    if (/^(file:\/\/|\/Users\/|\/home\/|[A-Za-z]:\\)/.test(obj.trim())) return obj.trim()
    return null
  }
  if (Array.isArray(obj)) {
    for (const item of obj) {
      const hit = hasLocalFilePath(item, depth + 1)
      if (hit) return hit
    }
    return null
  }
  if (typeof obj === 'object') {
    for (const value of Object.values(obj as Record<string, unknown>)) {
      const hit = hasLocalFilePath(value, depth + 1)
      if (hit) return hit
    }
  }
  return null
}

function validateSlyDataRule(rule: unknown): string | null {
  if (rule === undefined || rule === null || rule === false) return null
  if (rule === true) return 'Boolean `true` is forbidden by MVP Spec §5 — name explicit fields instead.'
  if (Array.isArray(rule)) {
    for (const item of rule) {
      if (item === null) continue
      if (typeof item !== 'string') return 'List entries must be field name strings.'
      if (item === '*') return 'Wildcard "*" is forbidden — list explicit field names.'
    }
    return null
  }
  if (typeof rule === 'object') {
    for (const [key, val] of Object.entries(rule as Record<string, unknown>)) {
      if (key === '*') return 'Wildcard "*" key is forbidden — name explicit fields.'
      if (typeof val !== 'boolean' && typeof val !== 'string') {
        return `Field "${key}" must map to true, false, or a string rename.`
      }
    }
    return null
  }
  return 'Rule must be false, a list of field names, or a mapping object.'
}

function validateManifestDoc(manifest: AgentManifest, findings: ValidationFinding[]): void {
  if (!Array.isArray(manifest.networks) || manifest.networks.length === 0) {
    findings.push({
      code: 'M3',
      id: 'manifest.networks',
      title: 'Manifest lists networks',
      spec: '§3.3',
      status: 'fail',
      message: '"networks" must be a non-empty array with name, front_man, and hocon on each entry.',
      hint: 'Add a networks array with at least one network object.',
      scope: 'browser-deterministic',
    })
  } else {
    const names = new Set<string>()
    let bad = false
    for (const entry of manifest.networks) {
      if (
        !entry ||
        typeof entry !== 'object' ||
        typeof entry.name !== 'string' ||
        !entry.name.trim() ||
        typeof entry.front_man !== 'string' ||
        !entry.front_man.trim() ||
        typeof entry.hocon !== 'string' ||
        !entry.hocon.trim()
      ) {
        bad = true
        findings.push({
          code: 'M3',
          id: 'manifest.networks',
          title: 'Manifest lists networks',
          spec: '§3.3',
          status: 'fail',
          message: 'Every network entry requires non-empty strings for name, front_man, and hocon.',
          scope: 'browser-deterministic',
        })
      } else if (names.has(entry.name)) {
        bad = true
        findings.push({
          code: 'M3',
          id: 'manifest.networks',
          title: 'Unique network names',
          spec: '§3.3',
          status: 'fail',
          message: `Duplicate network name "${entry.name}". Caller URL resolution requires unique names.`,
          scope: 'browser-deterministic',
        })
      } else {
        names.add(entry.name)
        if (!/^[A-Za-z0-9._-]+$/.test(entry.name)) {
          findings.push({
            code: 'R1',
            id: 'runtime.reference',
            title: 'Network name URL safety',
            spec: 'reference',
            status: 'warn',
            message: `Network name "${entry.name}" contains characters that URL encoding may alter.`,
            hint: 'Use only ASCII letters, digits, "-", "_" and ".".',
            scope: 'browser-deterministic',
          })
        }
      }
    }
    if (!bad) {
      findings.push({
        code: 'M3',
        id: 'manifest.networks',
        title: 'Manifest lists networks',
        spec: '§3.3',
        status: 'pass',
        message: `Lists ${manifest.networks.length} valid network entr${manifest.networks.length === 1 ? 'y' : 'ies'}: ${manifest.networks.map((n) => n.name).join(', ')}.`,
        scope: 'browser-deterministic',
      })
    }
  }

  const router = manifest.llm_router
  if (!router) {
    findings.push({
      code: 'M4',
      id: 'manifest.router',
      title: 'Default or BYOK LLM router',
      spec: '§3.3, §4',
      status: 'review',
      message: 'No "llm_router" declared. Conformance checker settles this during the page check.',
      hint: 'Add llm_router with base_url and byok_router (e.g., https://api.otari.ai/api/v1).',
      scope: 'browser-deterministic',
    })
  } else if (typeof router !== 'object' || Array.isArray(router)) {
    findings.push({
      code: 'M4',
      id: 'manifest.router',
      title: 'Default or BYOK LLM router',
      spec: '§3.3, §4',
      status: 'fail',
      message: '"llm_router" must be a JSON object.',
      scope: 'browser-deterministic',
    })
  } else if (router.base_url?.startsWith('https://') || router.byok_router?.startsWith('https://') || router.base_url?.startsWith('/')) {
    findings.push({
      code: 'M4',
      id: 'manifest.router',
      title: 'Default or BYOK LLM router',
      spec: '§3.3, §4',
      status: 'pass',
      message: `Router declared (${router.publisher_funded ? 'publisher-funded' : 'visitor BYOK'}): ${router.base_url || router.byok_router}.`,
      scope: 'browser-deterministic',
    })
  } else if (router.base_url && isLoopbackUrl(router.base_url)) {
    findings.push({
      code: 'M4',
      id: 'manifest.router',
      title: 'Default or BYOK LLM router',
      spec: '§3.3, §4',
      status: 'warn',
      message: `Default router points to a loopback address (${router.base_url}). Most visitors do not run a local model server.`,
      hint: 'Provide a public HTTPS byok_router fallback.',
      scope: 'browser-deterministic',
    })
  } else {
    findings.push({
      code: 'M4',
      id: 'manifest.router',
      title: 'Default or BYOK LLM router',
      spec: '§3.3, §4',
      status: 'warn',
      message: 'llm_router does not declare an HTTPS base_url or byok_router.',
      scope: 'browser-deterministic',
    })
  }

  const policy = manifest.peer_policy ?? manifest.web_policy
  const allowedPeers = manifest.allowed_peers
  if (!policy && !allowedPeers) {
    findings.push({
      code: 'M5',
      id: 'manifest.peer_policy',
      title: 'Peer policy declared',
      spec: '§3.3',
      status: 'review',
      message: 'Neither "allowed_peers" nor "peer_policy" is declared.',
      hint: 'Set peer_policy: { mode: "closed", deny_origins: [] } and list explicit partner origins in allowed_peers.',
      scope: 'browser-deterministic',
    })
  } else if (allowedPeers !== undefined && (!Array.isArray(allowedPeers) || allowedPeers.some((p) => typeof p !== 'string'))) {
    findings.push({
      code: 'M5',
      id: 'manifest.peer_policy',
      title: 'Peer policy declared',
      spec: '§3.3',
      status: 'fail',
      message: '"allowed_peers" must be an array of origin strings.',
      scope: 'browser-deterministic',
    })
  } else {
    const wildcards = (allowedPeers ?? []).filter((p) => p.includes('*'))
    if (wildcards.length > 0) {
      findings.push({
        code: 'M5',
        id: 'manifest.peer_policy',
        title: 'Peer policy declared',
        spec: '§3.3',
        status: 'warn',
        message: `Wildcard origin(s) in allowed_peers (${wildcards.join(', ')}) do not match exactly in the reference runtime.`,
        scope: 'browser-deterministic',
      })
    } else {
      findings.push({
        code: 'M5',
        id: 'manifest.peer_policy',
        title: 'Peer policy declared',
        spec: '§3.3',
        status: 'pass',
        message: `Peer policy mode is "${policy?.mode ?? 'closed'}" with ${allowedPeers?.length ?? 0} explicitly allowed origin(s).`,
        scope: 'browser-deterministic',
      })
    }
  }

  if (manifest.actions !== undefined) {
    if (!manifest.actions || typeof manifest.actions !== 'object' || Array.isArray(manifest.actions)) {
      findings.push({
        code: 'R1',
        id: 'runtime.reference',
        title: 'actions block format',
        spec: 'reference',
        status: 'fail',
        message: '"actions" must be a JSON object.',
        scope: 'browser-deterministic',
      })
    } else if (manifest.actions.version !== undefined && manifest.actions.version !== 1) {
      findings.push({
        code: 'R1',
        id: 'runtime.reference',
        title: 'Unsupported actions protocol version',
        spec: 'reference',
        status: 'fail',
        message: `Unsupported actions.version (${String(manifest.actions.version)}). The official runtime only supports version 1.`,
        scope: 'browser-deterministic',
      })
    } else if (manifest.actions.agentTools?.some((item) => typeof item !== 'string')) {
      findings.push({
        code: 'R1',
        id: 'runtime.reference',
        title: 'actions.agentTools format',
        spec: 'reference',
        status: 'warn',
        message: 'The reference runtime only turns string entries in actions.agentTools into website_<name> tools.',
        scope: 'browser-deterministic',
      })
    }
  }
}

function validateNetworkDoc(
  network: AgentNetworkDocument,
  manifest: AgentManifest | null,
  findings: ValidationFinding[],
): void {
  const substitution = hasUnresolvedSubstitution(network)
  if (substitution) {
    findings.push({
      code: 'N4',
      id: 'network.data_only',
      title: 'Network is resolved data',
      spec: '§2, §2.2',
      status: 'fail',
      message: `Unresolved substitution found: ${substitution}. Published JSON must be fully resolved.`,
      scope: 'browser-deterministic',
    })
  } else {
    const localPath = hasLocalFilePath(network)
    findings.push({
      code: 'N4',
      id: 'network.data_only',
      title: 'Network is resolved data',
      spec: '§2, §2.2',
      status: localPath ? 'warn' : 'pass',
      message: localPath
        ? `Possible local file path detected: ${localPath}.`
        : 'No unresolved ${...} substitutions or local file paths found.',
      scope: 'browser-deterministic',
    })
  }

  const tools = network.tools
  if (!Array.isArray(tools) || tools.length === 0) {
    findings.push({
      code: 'N5',
      id: 'network.agents',
      title: 'One or more uniquely named agents',
      spec: '§2.1, §6',
      status: 'fail',
      message: 'Network must include a non-empty "tools" array containing at least one agent.',
      scope: 'browser-deterministic',
    })
    return
  }

  const seenNames = new Set<string>()
  const duplicates: string[] = []
  const agents = tools.filter((t) => !t.class && !t.toolbox)
  const codedTools = tools.filter((t) => Boolean(t.class))

  for (const item of tools) {
    if (!item?.name || typeof item.name !== 'string') {
      findings.push({
        code: 'N5',
        id: 'network.agents',
        title: 'Unique tool/agent names',
        spec: '§2.1',
        status: 'fail',
        message: 'Every entry in "tools" must have a non-empty string "name".',
        scope: 'browser-deterministic',
      })
      continue
    }
    if (seenNames.has(item.name)) duplicates.push(item.name)
    seenNames.add(item.name)
  }

  if (duplicates.length > 0) {
    findings.push({
      code: 'N5',
      id: 'network.agents',
      title: 'Unique tool/agent names',
      spec: '§2.1',
      status: 'fail',
      message: `Duplicate name(s) found: ${duplicates.join(', ')}.`,
      scope: 'browser-deterministic',
    })
  } else if (agents.length === 0) {
    findings.push({
      code: 'N5',
      id: 'network.agents',
      title: 'One or more agents',
      spec: '§2.1, §6',
      status: 'fail',
      message: 'Network contains tools only and no agents.',
      scope: 'browser-deterministic',
    })
  } else {
    findings.push({
      code: 'N5',
      id: 'network.agents',
      title: 'One or more uniquely named agents',
      spec: '§2.1, §6',
      status: agents.length === 1 ? 'info' : 'pass',
      message:
        agents.length === 1
          ? `Found 1 agent (${agents[0].name}). MVP §6 recommends two agents for delegation demos.`
          : `Found ${agents.length} uniquely named agents (${agents.map((a) => a.name).join(', ')}).`,
      scope: 'browser-deterministic',
    })
  }

  // N6 Front man
  const frontManName = manifest?.networks?.[0]?.front_man
  if (frontManName) {
    const match = agents.find((a) => a.name === frontManName)
    findings.push({
      code: 'N6',
      id: 'network.front_agent',
      title: 'Manifest front_man exists in network',
      spec: '§1.2, §3.1, §3.3',
      status: match ? 'pass' : 'fail',
      message: match
        ? `Front agent "${frontManName}" is defined as an agent in the network.`
        : `Manifest front_man "${frontManName}" was not found as a valid agent (not coded/toolbox tool).`,
      scope: 'browser-deterministic',
    })
  } else {
    findings.push({
      code: 'N6',
      id: 'network.front_agent',
      title: 'Manifest front_man exists in network',
      spec: '§1.2, §3.1, §3.3',
      status: 'review',
      message: 'Provide agent-manifest.json alongside the network to verify front_man matches.',
      scope: 'browser-deterministic',
    })
  }

  // N7 Model instructions
  const withInstructions = agents.filter((a) => typeof a.instructions === 'string' && a.instructions.trim().length > 0)
  findings.push({
    code: 'N7',
    id: 'network.model',
    title: 'At least one agent has instructions',
    spec: '§2.1, §6',
    status: withInstructions.length > 0 ? 'pass' : 'fail',
    message:
      withInstructions.length > 0
        ? `${withInstructions.length} of ${agents.length} agent(s) define prompt instructions.`
        : 'No agent defines instructions.',
    scope: 'browser-deterministic',
  })

  // Validate JSON Schemas inside function.parameters using Ajv
  let schemaErrors = 0
  for (const agent of agents) {
    const params = agent.function?.parameters
    if (params && typeof params === 'object') {
      const valid = ajv.validateSchema(params)
      if (!valid) {
        schemaErrors += 1
        findings.push({
          code: 'N3',
          id: 'network.parse',
          title: 'Valid tool parameter JSON Schema',
          spec: '§2.1',
          status: 'warn',
          message: `Agent "${agent.name}" has invalid JSON Schema in function.parameters.`,
          scope: 'browser-deterministic',
        })
      }
    }
  }
  if (schemaErrors === 0) {
    findings.push({
      code: 'N3',
      id: 'network.parse',
      title: 'JSON structure & parameter schemas',
      spec: '§2, §3.3',
      status: 'pass',
      message: 'Document parses as valid JSON and agent function.parameters schemas are valid.',
      scope: 'browser-deterministic',
    })
  }

  // N8 References & N9 Peer URLs & N10 Grounded capability
  const missingRefs: string[] = []
  const peerWarnings: string[] = []
  let groundedCount = 0
  const declaredSiteActions = new Set(
    (manifest?.actions?.agentTools ?? []).map((a) => (typeof a === 'string' ? a : a?.name ?? '')).filter(Boolean),
  )

  for (const agent of agents) {
    if (agent.tools !== undefined && !Array.isArray(agent.tools)) {
      missingRefs.push(`${agent.name} -> "tools" must be an array`)
      continue
    }
    for (const ref of agent.tools ?? []) {
      if (isMcpRef(ref)) {
        groundedCount += 1
        if (typeof ref === 'object' && (!ref.url || typeof ref.url !== 'string')) {
          missingRefs.push(`${agent.name} -> MCP descriptor missing url`)
        }
        continue
      }
      if (typeof ref !== 'string') {
        missingRefs.push(`${agent.name} -> unsupported tool reference`)
        continue
      }
      if (isExternalNetworkRef(ref)) {
        if (!ref.startsWith('/')) {
          if (!ref.startsWith('https://') && !isLoopbackUrl(ref)) {
            peerWarnings.push(`${ref} should use HTTPS (§3.2).`)
          }
          if (/\.(json|hocon)$/i.test(ref)) {
            peerWarnings.push(`${ref} should end in the network name, not a file name (§3.2).`)
          }
        }
        continue
      }
      if (seenNames.has(ref)) {
        const target = tools.find((t) => t.name === ref)
        if (target?.toolbox || target?.class) groundedCount += 1
        continue
      }
      if (
        ref.startsWith('website_') &&
        declaredSiteActions.has(ref.slice('website_'.length))
      ) {
        groundedCount += 1
        continue
      }
      if (ref.startsWith('website_') || ref.startsWith('action:') || ref.startsWith('site_action:')) {
        groundedCount += 1
        continue
      }
      missingRefs.push(`${agent.name} -> "${ref}"`)
    }
  }

  findings.push({
    code: 'N8',
    id: 'network.references',
    title: 'Agent tool references resolve',
    spec: '§2.1, §3.1',
    status: missingRefs.length === 0 ? 'pass' : 'fail',
    message:
      missingRefs.length === 0
        ? 'All referenced tools and local agents resolve cleanly (or represent valid MCP/action refs).'
        : `Unresolved reference(s): ${missingRefs.slice(0, 5).join('; ')}${missingRefs.length > 5 ? '…' : ''}.`,
    hint: missingRefs.length ? 'Check agent names, toolbox entries, or links.json bindings.' : undefined,
    scope: 'browser-deterministic',
  })

  if (peerWarnings.length > 0) {
    findings.push({
      code: 'N9',
      id: 'network.peers',
      title: 'Partner network URL format',
      spec: '§3.2',
      status: 'warn',
      message: peerWarnings.join(' '),
      scope: 'browser-deterministic',
    })
  } else {
    findings.push({
      code: 'N9',
      id: 'network.peers',
      title: 'Partner network URL format',
      spec: '§3.2',
      status: 'pass',
      message: 'No malformed partner network URLs detected.',
      scope: 'browser-deterministic',
    })
  }

  findings.push({
    code: 'N10',
    id: 'network.grounded',
    title: 'Grounded capability declared',
    spec: '§6',
    status: groundedCount > 0 || declaredSiteActions.size > 0 ? 'pass' : 'review',
    message:
      groundedCount > 0 || declaredSiteActions.size > 0
        ? `Detected ${Math.max(groundedCount, declaredSiteActions.size)} grounded capability reference(s) (site actions, toolbox, or MCP).`
        : 'No MCP server, site action, or toolbox tool detected in the JSON alone.',
    scope: 'browser-deterministic',
  })

  // N11 sly_data rules
  const slyIssues: string[] = []
  for (const agent of agents) {
    const allow = agent.allow
    if (!allow) continue
    const rules: Array<[string, unknown]> = [
      ['allow.sly_data', allow.sly_data],
      ['allow.to_downstream.sly_data', allow.to_downstream?.sly_data],
      ['allow.to_upstream.sly_data', allow.to_upstream?.sly_data],
      ['allow.from_downstream.sly_data', allow.from_downstream?.sly_data],
    ]
    for (const [label, rule] of rules) {
      const err = validateSlyDataRule(rule)
      if (err) slyIssues.push(`${agent.name}.${label}: ${err}`)
    }
  }
  findings.push({
    code: 'N11',
    id: 'network.private_context',
    title: 'Private-context (sly_data) allow rules',
    spec: '§2.1, §3.2, §5',
    status: slyIssues.length === 0 ? 'pass' : 'fail',
    message:
      slyIssues.length === 0
        ? 'No forbidden wildcard or boolean true sly_data rules found.'
        : slyIssues.join(' '),
    scope: 'browser-deterministic',
  })

  // N12 Coded tools
  if (codedTools.length > 0 && !(manifest as { coded_tools?: { bundle?: string } } | null)?.coded_tools?.bundle) {
    findings.push({
      code: 'N12',
      id: 'network.coded_tools',
      title: 'Coded tools declare bundle',
      spec: '§2.2, §5',
      status: 'warn',
      message: `Found ${codedTools.length} coded tool(s) without a manifest coded_tools.bundle declaration.`,
      scope: 'browser-deterministic',
    })
  }
}

export function validateSpecificationText(
  rawText: string,
  targetLabel = 'Pasted JSON',
  pairedManifest?: AgentManifest | null,
): ValidationReport {
  const findings: ValidationFinding[] = []
  const cliCommand = targetLabel.startsWith('http')
    ? `node conformance/check_site.mjs ${targetLabel}`
    : 'node conformance/check_site.mjs https://your-site.example/'

  // Secret scan (F1)
  const secretHit = SECRET_PATTERNS.find((pattern) => pattern.regex.test(rawText))
  findings.push({
    code: 'F1',
    id: 'files.secrets',
    title: 'No hardcoded API keys in public files',
    spec: '§4',
    status: secretHit ? 'fail' : 'pass',
    message: secretHit
      ? `Potential ${secretHit.label} detected in input. Revoke and remove secrets from public files immediately.`
      : 'No known API key or Bearer token patterns detected.',
    scope: 'browser-deterministic',
  })

  let parsed: unknown
  try {
    parsed = JSON.parse(rawText)
  } catch (error) {
    findings.push({
      code: 'N3',
      id: 'network.parse',
      title: 'Valid JSON syntax',
      spec: '§2, §3.3',
      status: 'fail',
      message: `JSON parse error: ${error instanceof Error ? error.message : 'Invalid JSON'}. (Note: HOCON parsing activates when the official runtime hocon.js is mounted in Phase 2.)`,
      scope: 'browser-deterministic',
    })
    const counts = countStatuses(findings)
    return {
      targetLabel,
      checkedAt: new Date().toISOString(),
      overall: 'fail',
      counts,
      findings,
      cliCommand,
      parsedManifest: pairedManifest ?? null,
      parsedNetwork: null,
      engineNote: 'Deterministic client-side structural check. Official runtime hocon.js & kernel.js integration is scheduled next.',
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    findings.push({
      code: 'M1',
      id: 'manifest.read',
      title: 'Document is a JSON object',
      spec: '§3.3',
      status: 'fail',
      message: 'Top-level value must be a JSON object.',
      scope: 'browser-deterministic',
    })
    const counts = countStatuses(findings)
    return {
      targetLabel,
      checkedAt: new Date().toISOString(),
      overall: 'fail',
      counts,
      findings,
      cliCommand,
      engineNote: 'Deterministic client-side structural check.',
    }
  }

  const doc = parsed as Record<string, unknown>
  const looksLikeManifest = Array.isArray(doc.networks)
  const looksLikeNetwork = Array.isArray(doc.tools)

  let parsedManifest: AgentManifest | null = pairedManifest ?? null
  let parsedNetwork: AgentNetworkDocument | null = null

  if (targetLabel.startsWith('http://') && !isLoopbackUrl(targetLabel)) {
    findings.push({
      code: 'S2',
      id: 'site.https',
      title: 'Site uses HTTPS',
      spec: '§3.2, §3.3',
      status: 'fail',
      message: 'Production deployments MUST use HTTPS. Loopback HTTP is only permitted for local development.',
      scope: 'browser-deterministic',
    })
  } else if (targetLabel.startsWith('https://')) {
    findings.push({
      code: 'S2',
      id: 'site.https',
      title: 'Site uses HTTPS',
      spec: '§3.2, §3.3',
      status: 'pass',
      message: 'Target URL uses HTTPS.',
      scope: 'browser-deterministic',
    })
  }

  if (looksLikeManifest) {
    parsedManifest = doc as AgentManifest
    findings.push({
      code: 'M1',
      id: 'manifest.read',
      title: 'agent-manifest.json is a JSON object',
      spec: '§3.3',
      status: 'pass',
      message: 'Detected and parsed an agent-manifest.json document.',
      scope: 'browser-deterministic',
    })
    validateManifestDoc(parsedManifest, findings)
  }

  if (looksLikeNetwork) {
    parsedNetwork = doc as AgentNetworkDocument
    validateNetworkDoc(parsedNetwork, parsedManifest, findings)
  }

  if (!looksLikeManifest && !looksLikeNetwork) {
    findings.push({
      code: 'M1',
      id: 'manifest.read',
      title: 'Recognized Open Agentic Web artifact',
      spec: '§2, §3.3',
      status: 'warn',
      message: 'JSON parsed, but neither a "networks" array (agent-manifest.json) nor a "tools" array (.network.json) was found.',
      hint: 'Load a manifest or network sample to inspect the required structure.',
      scope: 'browser-deterministic',
    })
  }

  // Honest browser limitations (CLI-only checks)
  findings.push({
    code: 'M2 / N2',
    id: 'cors.headers',
    title: 'CORS headers & redirect inspection',
    spec: '§3.2, §3.3',
    status: 'info',
    message: 'Browsers mask Access-Control-Allow-Origin headers on blocked requests. Run the official CLI to verify CORS headers on redirects and files.',
    hint: cliCommand,
    scope: 'cli-only',
  })
  findings.push({
    code: 'P1–P6',
    id: 'page.conformance',
    title: 'Headless Chrome page & key isolation checks',
    spec: '§3, §4, §6',
    status: 'info',
    message: 'Live browser page execution, irreversible confirmation prompts, partner consent, and API key egress checks require the official Stage 1 Chrome checker.',
    hint: cliCommand,
    scope: 'cli-only',
  })

  const counts = countStatuses(findings)
  const overall: ValidationReport['overall'] =
    counts.fail > 0 ? 'fail' : counts.warn > 0 || counts.review > 0 ? 'warn' : 'pass'

  return {
    targetLabel,
    checkedAt: new Date().toISOString(),
    overall,
    counts,
    findings,
    cliCommand,
    formattedJson: JSON.stringify(parsed, null, 2),
    parsedManifest,
    parsedNetwork,
    engineNote:
      'Browser-side deterministic structural validation (MVP Profile 0.3). Official runtime validation is live via public/site-actions.js; full CORS/redirect and Chrome P1–P6 checks require the official CLI.',
  }
}
