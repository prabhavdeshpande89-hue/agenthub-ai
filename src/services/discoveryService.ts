import type {
  AgentManifest,
  AgentNetworkDocument,
  RegisteredAgent,
} from '../types/agentic'

export interface DiscoveryFetchResult {
  ok: boolean
  networkUrl: string
  manifestUrl: string
  baseUrl: string
  requestedNetworkName: string | null
  manifest?: AgentManifest
  network?: AgentNetworkDocument
  networkJsonUrl?: string
  rawManifestText?: string
  rawNetworkText?: string
  error?: string
  corsHint?: boolean
  durationMs: number
}

const DEFAULT_TIMEOUT_MS = 12000

function isLoopbackHost(hostname: string): boolean {
  return ['localhost', '127.0.0.1', '[::1]', '::1'].includes(hostname.toLowerCase())
}

/**
 * Canonicalizes a network URL for duplicate detection without collapsing
 * distinct origins or distinct network paths that share a networkName.
 */
export function normalizeNetworkUrl(raw: string): string {
  const trimmed = String(raw || '').trim()
  if (!trimmed) return ''
  try {
    const u = new URL(trimmed)
    const protocol = u.protocol.toLowerCase()
    const hostname = u.hostname.toLowerCase()
    const port =
      (protocol === 'https:' && u.port === '443') ||
      (protocol === 'http:' && u.port === '80')
        ? ''
        : u.port
    const host = port ? `${hostname}:${port}` : hostname
    const pathname = u.pathname.replace(/\/+$/, '').toLowerCase()
    return `${protocol}//${host}${pathname}`
  } catch {
    return trimmed.replace(/[#?].*$/, '').replace(/\/+$/, '').toLowerCase()
  }
}

/**
 * Resolves a site folder or network URL per Open Agentic Web MVP Spec §3.2:
 * https://peer.example/agents/transit -> base https://peer.example/agents, name "transit".
 */
export function parseTargetUrl(input: string): {
  baseUrl: string
  manifestUrl: string
  networkName: string | null
  normalizedUrl: string
} {
  const trimmed = input.trim().replace(/[#?].*$/, '')
  const parsed = new URL(trimmed)
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('URL must start with https:// (or http:// for local loopback testing).')
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs containing embedded credentials are not permitted.')
  }

  const pathname = parsed.pathname
  if (pathname.endsWith('/agent-manifest.json')) {
    const basePath = pathname.slice(0, -'/agent-manifest.json'.length) || ''
    const baseUrl = `${parsed.origin}${basePath}`.replace(/\/$/, '')
    return {
      baseUrl,
      manifestUrl: `${baseUrl}/agent-manifest.json`,
      networkName: null,
      normalizedUrl: `${baseUrl}/agent-manifest.json`,
    }
  }

  if (pathname.endsWith('/') || pathname === '' || pathname.endsWith('.html')) {
    const dirPath = pathname.endsWith('.html')
      ? pathname.slice(0, pathname.lastIndexOf('/'))
      : pathname.replace(/\/$/, '')
    const baseUrl = `${parsed.origin}${dirPath}`.replace(/\/$/, '')
    return {
      baseUrl,
      manifestUrl: `${baseUrl}/agent-manifest.json`,
      networkName: null,
      normalizedUrl: `${baseUrl}/`,
    }
  }

  const segments = pathname.split('/').filter(Boolean)
  const last = segments[segments.length - 1]
  if (last && !last.includes('.')) {
    const parentSegments = segments.slice(0, -1)
    const baseUrl = `${parsed.origin}${parentSegments.length ? '/' + parentSegments.join('/') : ''}`
    let decodedName = last
    try {
      decodedName = decodeURIComponent(last)
    } catch {
      decodedName = last
    }
    return {
      baseUrl,
      manifestUrl: `${baseUrl}/agent-manifest.json`,
      networkName: decodedName,
      normalizedUrl: `${baseUrl}/${last}`,
    }
  }

  const baseUrl = `${parsed.origin}${pathname.slice(0, pathname.lastIndexOf('/'))}`.replace(/\/$/, '')
  return {
    baseUrl,
    manifestUrl: `${baseUrl}/agent-manifest.json`,
    networkName: null,
    normalizedUrl: trimmed,
  }
}

async function fetchTextWithTimeout(url: string, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<string> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, {
      method: 'GET',
      credentials: 'omit',
      cache: 'no-store',
      signal: controller.signal,
    })
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} (${response.statusText || 'Error'}) from ${url}`)
    }
    return await response.text()
  } finally {
    window.clearTimeout(timer)
  }
}

export async function discoverAgentSite(inputUrl: string): Promise<DiscoveryFetchResult> {
  const started = performance.now()
  let parsedTarget: ReturnType<typeof parseTargetUrl>
  try {
    parsedTarget = parseTargetUrl(inputUrl)
  } catch (error) {
    return {
      ok: false,
      networkUrl: inputUrl.trim(),
      manifestUrl: '',
      baseUrl: '',
      requestedNetworkName: null,
      error: error instanceof Error ? error.message : 'Invalid URL.',
      durationMs: Math.round(performance.now() - started),
    }
  }

  const { baseUrl, manifestUrl, networkName, normalizedUrl } = parsedTarget
  const urlObj = new URL(manifestUrl)

  if (
    typeof window !== 'undefined' &&
    window.location.protocol === 'https:' &&
    urlObj.protocol === 'http:' &&
    !isLoopbackHost(urlObj.hostname)
  ) {
    return {
      ok: false,
      networkUrl: normalizedUrl,
      manifestUrl,
      baseUrl,
      requestedNetworkName: networkName,
      error: 'Mixed content blocked: an HTTPS site cannot fetch an http:// agent manifest.',
      durationMs: Math.round(performance.now() - started),
    }
  }

  try {
    const rawManifestText = await fetchTextWithTimeout(manifestUrl)
    let manifest: AgentManifest
    try {
      manifest = JSON.parse(rawManifestText) as AgentManifest
    } catch {
      return {
        ok: false,
        networkUrl: normalizedUrl,
        manifestUrl,
        baseUrl,
        requestedNetworkName: networkName,
        rawManifestText,
        error: `Response at ${manifestUrl} is not valid JSON.`,
        durationMs: Math.round(performance.now() - started),
      }
    }

    if (!manifest || typeof manifest !== 'object' || !Array.isArray(manifest.networks) || manifest.networks.length === 0) {
      return {
        ok: false,
        networkUrl: normalizedUrl,
        manifestUrl,
        baseUrl,
        requestedNetworkName: networkName,
        manifest,
        rawManifestText,
        error: 'Manifest is missing a non-empty "networks" array (§3.3).',
        durationMs: Math.round(performance.now() - started),
      }
    }

    const selectedEntry = networkName
      ? manifest.networks.find((entry) => entry.name === networkName)
      : manifest.networks[0]

    if (!selectedEntry) {
      return {
        ok: false,
        networkUrl: normalizedUrl,
        manifestUrl,
        baseUrl,
        requestedNetworkName: networkName,
        manifest,
        rawManifestText,
        error: `No network named "${networkName}" found in manifest (§3.2 requires exact match). Available: ${manifest.networks.map((n) => n.name).join(', ')}.`,
        durationMs: Math.round(performance.now() - started),
      }
    }

    let resolvedNetworkUrl: string
    try {
      const candidate = new URL(selectedEntry.hocon, `${baseUrl}/`)
      if (!['http:', 'https:'].includes(candidate.protocol) || candidate.username || candidate.password) {
        throw new Error('Invalid network file URL scheme or credentials.')
      }
      resolvedNetworkUrl = candidate.href
    } catch (err) {
      return {
        ok: false,
        networkUrl: `${baseUrl}/${selectedEntry.name}`,
        manifestUrl,
        baseUrl,
        requestedNetworkName: selectedEntry.name,
        manifest,
        rawManifestText,
        error: `Manifest hocon reference is invalid: ${err instanceof Error ? err.message : 'Bad URL'}.`,
        durationMs: Math.round(performance.now() - started),
      }
    }
    const canonicalNetworkUrl = `${baseUrl}/${selectedEntry.name}`
    let rawNetworkText: string | undefined
    let network: AgentNetworkDocument | undefined

    try {
      rawNetworkText = await fetchTextWithTimeout(resolvedNetworkUrl)
      try {
        network = JSON.parse(rawNetworkText) as AgentNetworkDocument
      } catch {
        // Leave network undefined if HOCON format; validator will report honestly.
      }
    } catch (netError) {
      return {
        ok: false,
        networkUrl: canonicalNetworkUrl,
        manifestUrl,
        baseUrl,
        requestedNetworkName: selectedEntry.name,
        manifest,
        rawManifestText,
        networkJsonUrl: resolvedNetworkUrl,
        error: `Fetched manifest, but could not load network file at ${resolvedNetworkUrl}: ${netError instanceof Error ? netError.message : 'Request failed'}.`,
        corsHint: netError instanceof TypeError,
        durationMs: Math.round(performance.now() - started),
      }
    }

    return {
      ok: true,
      networkUrl: canonicalNetworkUrl,
      manifestUrl,
      baseUrl,
      requestedNetworkName: selectedEntry.name,
      manifest,
      network,
      networkJsonUrl: resolvedNetworkUrl,
      rawManifestText,
      rawNetworkText,
      durationMs: Math.round(performance.now() - started),
    }
  } catch (error) {
    const isOpaqueCorsOrNet = error instanceof TypeError
    const isAbort = error instanceof DOMException && error.name === 'AbortError'
    return {
      ok: false,
      networkUrl: normalizedUrl,
      manifestUrl,
      baseUrl,
      requestedNetworkName: networkName,
      corsHint: isOpaqueCorsOrNet,
      error: isAbort
        ? `Request timed out after ${DEFAULT_TIMEOUT_MS / 1000}s while fetching ${manifestUrl}.`
        : isOpaqueCorsOrNet
          ? `Browser could not read ${manifestUrl}. This commonly means missing Access-Control-Allow-Origin: * headers, a blocked TLS certificate, or an unreachable host. Verify with the official conformance CLI.`
          : error instanceof Error
            ? error.message
            : 'Unknown fetch error.',
      durationMs: Math.round(performance.now() - started),
    }
  }
}

export function buildRegisteredAgentFromDiscovery(result: DiscoveryFetchResult): RegisteredAgent | null {
  if (!result.ok || !result.manifest) return null
  const entry = result.requestedNetworkName
    ? result.manifest.networks.find((item) => item.name === result.requestedNetworkName) ?? result.manifest.networks[0]
    : result.manifest.networks[0]

  const tools = Array.isArray(result.network?.tools) ? result.network.tools : []
  const agentsOnly = tools.filter((tool) => !tool.class && !tool.toolbox)
  const capabilities: string[] = []
  if (result.manifest.actions?.agentTools?.length) capabilities.push('Site Actions')
  if (result.manifest.actions?.bridge) capabilities.push('Bridge Declared')
  if (result.manifest.agent_mcp?.available) capabilities.push('MCP Server')
  if ((result.manifest.allowed_peers?.length ?? 0) > 0) capabilities.push('Peer Linking')
  if (capabilities.length === 0) capabilities.push('Declarative Network')

  const peerPolicyMode = (result.manifest.peer_policy ?? result.manifest.web_policy)?.mode
  const peerMode: RegisteredAgent['peerMode'] =
    peerPolicyMode === 'open'
      ? 'open'
      : peerPolicyMode === 'closed' || (result.manifest.allowed_peers?.length ?? 0) > 0
        ? 'closed'
        : 'unspecified'

  const hostname = new URL(result.manifestUrl).hostname

  return {
    id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: result.manifest.brand || entry.name,
    networkName: entry.name,
    frontMan: entry.front_man,
    networkUrl: result.networkUrl,
    manifestUrl: result.manifestUrl,
    siteUrl: `${result.baseUrl}/`,
    description:
      entry.description ||
      result.network?.metadata?.description ||
      'Discovered open agent network registered from its public manifest.',
    capabilities,
    tags: entry.tags?.length ? entry.tags : ['registered'],
    agentCount: Math.max(agentsOnly.length, 0),
    peerMode,
    sharesBridge: Boolean(result.manifest.actions?.bridge),
    validationStatus: 'pending',
    originType: 'user-registered',
    isDemoData: false,
    isLocalOnly: isLoopbackHost(hostname),
    sourceLabel: 'User registered URL',
    sampleQueries: entry.sample_queries ?? result.network?.metadata?.sample_queries ?? [],
    connectedPeers: [],
    addedAt: new Date().toISOString(),
    lastCheckedAt: new Date().toISOString(),
    rawManifest: result.manifest,
    rawNetwork: result.network,
  }
}
