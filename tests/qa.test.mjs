import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { ActionRegistry } from '../public/runtime/actions.js'
import { parseHocon } from '../public/runtime/hocon.js'
import { AgentNetwork, validateNetwork } from '../public/runtime/kernel.js'
import { registerActions as registerSiteActions } from '../public/site-actions.js'
import { registerActions as registerBridgeActions } from '../public/bridge/bridge-actions.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PUBLIC_DIR = path.join(ROOT, 'public')
const DIST_DIR = path.join(ROOT, 'dist')
const SERVE_SCRIPT = path.resolve(ROOT, '../agentic-web/skills/agentify-website/scripts/serve_site.mjs')

function buildSiteRegistry() {
  const registry = new ActionRegistry()
  const scope = { base: 'https://agenthub.example', network: 'agenthub' }
  registerSiteActions({ register: (def) => registry.register(scope, def) })
  return { registry, scope, catalog: registry.catalog(scope) }
}

function buildBridgeRegistry() {
  const registry = new ActionRegistry()
  const scope = { base: 'https://agenthub.example/bridge', network: 'agenthub' }
  registerBridgeActions({ register: (def) => registry.register(scope, def) })
  return { registry, scope, catalog: registry.catalog(scope) }
}

async function execAction(registry, catalog, name, args, confirm = async () => true) {
  const entry = catalog.find((item) => item.name === name)
  assert.ok(entry, `Expected action ${name} to be registered`)
  const plan = registry.prepare({ kind: 'action', action: entry.ref, arguments: args })
  return registry.execute(plan, confirm, `qa-${name}-${Date.now()}`)
}

test('QA-01: public agent-manifest.json and network JSON are valid with zero localhost URLs', async () => {
  const manifestText = await readFile(path.join(PUBLIC_DIR, 'agent-manifest.json'), 'utf8')
  const networkText = await readFile(path.join(PUBLIC_DIR, 'agenthub.network.json'), 'utf8')
  assert.equal(/localhost|127\.0\.0\.1|\[::1\]/.test(manifestText), false, 'manifest must not reference localhost')
  assert.equal(/localhost|127\.0\.0\.1|\[::1\]/.test(networkText), false, 'network must not reference localhost')

  const manifest = JSON.parse(manifestText)
  assert.equal(manifest.networks[0].name, 'agenthub')
  assert.equal(manifest.networks[0].front_man, 'task_coordinator')
  assert.equal(manifest.actions.version, 1)
  assert.equal(manifest.peer_policy.mode, 'closed')

  const network = parseHocon(networkText)
  const validation = validateNetwork(new AgentNetwork(network, 'agenthub'))
  assert.deepEqual(validation.errors, [], 'official validateNetwork must return zero errors')
})

test('QA-02: public artifacts contain no hardcoded API keys or bearer tokens', async () => {
  const files = [
    'agent-manifest.json',
    'agenthub.network.json',
    'links.json',
    'agent-mcp.json',
    'seed-catalog.json',
    '.well-known/nsdeploy.json',
    '.well-known/nsdeploy-agent.json',
    'bridge/agent-manifest.json',
  ]
  const secretRegex = /\b(sk-ant-|sk-or-|sk-proj-|otk_|AIza|gsk_|hf_|ghp_)[A-Za-z0-9_-]{12,}\b/
  for (const rel of files) {
    const text = await readFile(path.join(PUBLIC_DIR, rel), 'utf8')
    assert.equal(secretRegex.test(text), false, `Potential secret found in ${rel}`)
  }
})

test('QA-03: site-actions.js registers all 7 official actions with safe effects', () => {
  const { catalog } = buildSiteRegistry()
  const names = catalog.map((a) => `${a.name}:${a.effect}`).sort()
  assert.deepEqual(names, [
    'discover_network:read',
    'get_execution_summary:read',
    'get_hub_state:read',
    'get_network_details:read',
    'register_agent:irreversible',
    'search_registry:read',
    'validate_spec:read',
  ])
})

test('QA-04: bridge-actions.js exposes ONLY public read-only actions', () => {
  const { registry, catalog } = buildBridgeRegistry()
  assert.deepEqual(
    catalog.map((a) => a.name).sort(),
    ['get_hub_state', 'get_network_details', 'search_registry', 'validate_spec'],
  )
  for (const entry of registry.entries.values()) {
    assert.equal(entry.effect, 'read')
    assert.equal(entry.availability, 'bridge')
    assert.deepEqual(entry.callerOrigins, ['*'])
  }
  assert.equal(catalog.some((a) => a.name === 'register_agent'), false)
  assert.equal(catalog.some((a) => a.name === 'get_execution_summary'), false)
})

test('QA-05: validate_spec passes valid official manifest and valid network JSON', async () => {
  const { registry, catalog } = buildSiteRegistry()
  const manifestText = await readFile(path.join(PUBLIC_DIR, 'agent-manifest.json'), 'utf8')
  const networkText = await readFile(path.join(PUBLIC_DIR, 'agenthub.network.json'), 'utf8')

  const mRes = await execAction(registry, catalog, 'validate_spec', { specText: manifestText })
  assert.equal(mRes[0].status, 'succeeded')
  assert.equal(mRes[0].result.overall, 'pass')

  const nRes = await execAction(registry, catalog, 'validate_spec', { specText: networkText })
  assert.equal(nRes[0].status, 'succeeded')
  assert.equal(nRes[0].result.overall, 'pass')
})

test('QA-06: validate_spec rejects malformed JSON syntax', async () => {
  const { registry, catalog } = buildSiteRegistry()
  const res = await execAction(registry, catalog, 'validate_spec', { specText: '{ bad json' })
  assert.equal(res[0].status, 'succeeded')
  assert.equal(res[0].result.overall, 'fail')
  assert.ok(res[0].result.findings.some((f) => f.code === 'N3' && f.status === 'fail'))
})

test('QA-07: validate_spec rejects missing mandatory fields and wrong field types', async () => {
  const { registry, catalog } = buildSiteRegistry()
  const badManifest = JSON.stringify({
    networks: [{ name: 123, front_man: '', hocon: null }],
    llm_router: ['invalid'],
    allowed_peers: 'https://example.org',
    actions: { version: 99 },
  })
  const res = await execAction(registry, catalog, 'validate_spec', { specText: badManifest })
  const failedCodes = res[0].result.findings.filter((f) => f.status === 'fail').map((f) => f.code)
  assert.equal(res[0].result.overall, 'fail')
  assert.ok(failedCodes.includes('M3'))
  assert.ok(failedCodes.includes('M4'))
  assert.ok(failedCodes.includes('M5'))
  assert.ok(failedCodes.includes('R1'))
})

test('QA-08: validate_spec rejects broken refs, duplicate names, and forbidden sly_data wildcards', async () => {
  const { registry, catalog } = buildSiteRegistry()
  const badNet = JSON.stringify({
    tools: [
      {
        name: 'front',
        instructions: 'Test',
        allow: { to_downstream: { sly_data: ['*'] } },
        tools: ['nonexistent_tool'],
      },
      { name: 'front', instructions: 'Duplicate name', tools: [] },
    ],
  })
  const res = await execAction(registry, catalog, 'validate_spec', { specText: badNet })
  const failedCodes = res[0].result.findings.filter((f) => f.status === 'fail').map((f) => f.code)
  assert.equal(res[0].result.overall, 'fail')
  assert.ok(failedCodes.includes('N5'))
  assert.ok(failedCodes.includes('N8'))
  assert.ok(failedCodes.includes('N11'))
})

test('QA-09: validate_spec detects fake secret key patterns without echoing them', async () => {
  const { registry, catalog } = buildSiteRegistry()
  const fakeKey = 'sk-proj-' + 'TESTFAKE0000000000000000'
  const text = JSON.stringify({ tools: [{ name: 'a', instructions: fakeKey }] })
  const res = await execAction(registry, catalog, 'validate_spec', { specText: text })
  assert.equal(res[0].result.overall, 'fail')
  const f1 = res[0].result.findings.find((f) => f.code === 'F1')
  assert.equal(f1.status, 'fail')
  assert.equal(f1.message.includes(fakeKey), false, 'secret value must never be echoed')
})

test('QA-10: register_agent aborts before execution when user declines confirmation', async () => {
  const { registry, catalog } = buildSiteRegistry()
  const receipts = await execAction(
    registry,
    catalog,
    'register_agent',
    { url: 'https://peer.example/net' },
    async () => false,
  )
  assert.equal(receipts, null)
})

test('QA-11: discover_network rejects invalid schemes and embedded credentials', async () => {
  const { registry, catalog } = buildSiteRegistry()
  const jsRes = await execAction(registry, catalog, 'discover_network', { url: 'javascript:alert(1)' })
  assert.equal(jsRes[0].result.ok, false)

  const credRes = await execAction(registry, catalog, 'discover_network', { url: 'https://user:pass@example.org/net' })
  assert.equal(credRes[0].result.ok, false)
})

test('QA-12: deterministic zero-key actions execute cleanly without API keys', async () => {
  const { registry, catalog } = buildSiteRegistry()
  const hub = await execAction(registry, catalog, 'get_hub_state', {})
  assert.equal(hub[0].status, 'succeeded')
  assert.equal(hub[0].result.specProfile, 'MVP Profile 0.3')

  const execSummary = await execAction(registry, catalog, 'get_execution_summary', {})
  assert.equal(execSummary[0].status, 'succeeded')
  assert.equal(typeof execSummary[0].result.totalLogEntries, 'number')

  const missing = await execAction(registry, catalog, 'get_network_details', { identifier: 'does-not-exist-xyz' })
  assert.equal(missing[0].result.ok, false)
})

test('QA-13: built dist/ serves static JSON, runtime, and bridge with correct headers (not SPA HTML)', async () => {
  const server = spawn(process.execPath, [SERVE_SCRIPT, DIST_DIR, '--host', '127.0.0.1', '--port', '4195'], {
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let baseUrl = ''
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('serve_site startup timeout')), 5000)
      server.stdout.on('data', (chunk) => {
        const match = String(chunk).match(/Open (http:\/\/[^\s]+)/)
        if (match) {
          baseUrl = match[1].replace(/\/$/, '')
          clearTimeout(timer)
          resolve()
        }
      })
      server.once('exit', (code) => {
        clearTimeout(timer)
        reject(new Error(`serve_site exited early with code ${code}`))
      })
    })

    const specCorsJsonPaths = [
      '/agent-manifest.json',
      '/agenthub.network.json',
      '/links.json',
      '/agent-mcp.json',
      '/.well-known/nsdeploy.json',
      '/.well-known/nsdeploy-agent.json',
    ]
    for (const p of specCorsJsonPaths) {
      const resp = await fetch(`${baseUrl}${p}`)
      assert.equal(resp.status, 200, `${p} must return 200`)
      assert.match(resp.headers.get('content-type') || '', /application\/json/, `${p} must return JSON, not HTML`)
      assert.equal(resp.headers.get('access-control-allow-origin'), '*', `${p} must send CORS *`)
      const text = await resp.text()
      assert.doesNotThrow(() => JSON.parse(text), `${p} must be valid JSON`)
    }

    // Same-origin catalog asset used by bridge-actions.js (CORS * also set in vercel.json).
    const catalogResp = await fetch(`${baseUrl}/seed-catalog.json`)
    assert.equal(catalogResp.status, 200)
    assert.match(catalogResp.headers.get('content-type') || '', /application\/json/)
    const catalogText = await catalogResp.text()
    assert.doesNotThrow(() => JSON.parse(catalogText))

    const workerResp = await fetch(`${baseUrl}/runtime/sandbox-worker.js`)
    assert.equal(workerResp.status, 200)
    assert.match(workerResp.headers.get('content-security-policy') || '', /default-src 'none'/)

    const bridgeResp = await fetch(`${baseUrl}/bridge/action-bridge.html`)
    assert.equal(bridgeResp.status, 200)
    assert.equal(bridgeResp.headers.get('x-frame-options'), null, 'bridge must remain frameable')
  } finally {
    server.kill()
    await once(server, 'exit').catch(() => {})
  }
})

test('QA-14: Agent Atlas seed catalog metadata uses authoritative frontMan "atlas_guide"', async () => {
  const catalog = JSON.parse(await readFile(path.join(PUBLIC_DIR, 'seed-catalog.json'), 'utf8'))
  const atlas = catalog.agents.find((a) => a.id === 'seed-agent-atlas')
  assert.ok(atlas, 'seed-agent-atlas must exist')
  assert.equal(atlas.networkName, 'agent_atlas')
  assert.equal(atlas.frontMan, 'atlas_guide')
  assert.equal(atlas.networkUrl, 'https://agent-atlas-phi.vercel.app/agent_atlas')
})

test('QA-15: normalizeNetworkUrl deduplicates URL variants without merging distinct networks', async () => {
  const { normalizeNetworkUrl } = await import('../src/services/discoveryService.ts')
  assert.equal(
    normalizeNetworkUrl(' https://agenthub-ai.vercel.app/agenthub///?ref=1#top '),
    'https://agenthub-ai.vercel.app/agenthub',
  )
  assert.equal(
    normalizeNetworkUrl('https://agenthub-ai.vercel.app:443/agenthub/'),
    'https://agenthub-ai.vercel.app/agenthub',
  )
  assert.equal(
    normalizeNetworkUrl('http://localhost:80/agenthub'),
    'http://localhost/agenthub',
  )
  // Distinct origins sharing the same networkName must NOT collide.
  assert.notEqual(
    normalizeNetworkUrl('http://localhost:5173/agenthub'),
    normalizeNetworkUrl('https://agenthub-ai.vercel.app/agenthub'),
  )
})

test('QA-16: diagnoseLocalRuntimeFailure pinpoints SPA HTML fallback, HTTP errors, and SSO cookie stripping', async () => {
  const { diagnoseLocalRuntimeFailure } = await import('../src/services/runtimeDiagnostics.ts')
  // 1) SPA fallback returning text/html for /agent-manifest.json
  const htmlDiag = await diagnoseLocalRuntimeFailure('https://example.vercel.app', 'Unexpected token <', async (url) => {
    const u = String(url)
    if (u.endsWith('/runtime/index.js')) {
      return new Response('export {}', { status: 200, headers: { 'content-type': 'application/javascript' } })
    }
    if (u.endsWith('/agent-manifest.json')) {
      return new Response('<!doctype html>', { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } })
    }
    return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } })
  })
  assert.match(htmlDiag, /\/agent-manifest\.json/)
  assert.match(htmlDiag, /text\/html/i)

  // 2) Vercel Deployment Protection: omit fails, same-origin succeeds
  const ssoDiag = await diagnoseLocalRuntimeFailure('https://preview.vercel.app', 'Failed to fetch', async (url, init) => {
    const u = String(url)
    if (u.endsWith('/runtime/index.js') && init?.credentials === 'omit') {
      throw new TypeError('Failed to fetch')
    }
    return new Response('export {}', { status: 200, headers: { 'content-type': 'application/javascript' } })
  })
  assert.match(ssoDiag, /\/runtime\/index\.js/)
  assert.match(ssoDiag, /Vercel Deployment Protection/i)
})
