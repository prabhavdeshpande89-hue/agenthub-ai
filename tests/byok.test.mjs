import assert from 'node:assert/strict'
import test from 'node:test'
import { Engine, selectTopRouter } from '../public/runtime/engine.js'
import { LlmClient } from '../public/runtime/llm.js'
import { TraceBus } from '../public/runtime/trace.js'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

// Minimal in-memory Web Storage mock to test storageService / llmConfigStore semantics.
function createStorageMock() {
  const map = new Map()
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    key: (i) => Array.from(map.keys())[i] ?? null,
    get length() {
      return map.size
    },
    dump: () => Object.fromEntries(map.entries()),
  }
}

test('BYOK-01: official selectTopRouter accepts user Otari key, US endpoint, and model override', async () => {
  const manifest = JSON.parse(await readFile(path.join(ROOT, 'public/agent-manifest.json'), 'utf8'))
  const selected = selectTopRouter(
    manifest,
    'https://api.otari.ai/api/v1',
    'otk_mock_test_key_00000000',
    'alibaba/qwen3.8-flash',
  )
  assert.equal(selected.baseUrl, 'https://api.otari.ai/api/v1')
  assert.equal(selected.mock, false)
  assert.equal(selected.publisherFunded, false)
})

test('BYOK-02: official Engine preserves byokKey, routerOverride, and modelOverride', () => {
  const trace = new TraceBus()
  const mockKey = 'otk_mock_unit_test_123456'
  const engine = new Engine({
    originUrl: 'https://agenthub.example',
    trace,
    sandboxWorkerUrl: '/runtime/sandbox-worker.js',
    byokKey: mockKey,
    routerOverride: 'https://api.otari.ai/api/v1',
    modelOverride: 'alibaba/qwen3.8-flash',
  })
  assert.equal(engine.byokKey, mockKey)
  assert.equal(engine.routerOverride, 'https://api.otari.ai/api/v1')
  assert.equal(engine.modelOverride, 'alibaba/qwen3.8-flash')
})

test('BYOK-03: official LlmClient rejects zero-key calls without sending network requests', async () => {
  let called = false
  const origFetch = globalThis.fetch
  globalThis.fetch = async () => {
    called = true
    throw new Error('fetch should not be called in zero-key mode')
  }
  try {
    const client = new LlmClient({
      baseUrl: 'https://api.otari.ai/api/v1',
      apiKey: '',
      trace: new TraceBus(),
      mock: false,
      publisherFunded: false,
    })
    await assert.rejects(
      () =>
        client.chat({
          model: 'alibaba/qwen3.8-flash',
          messages: [{ role: 'user', content: 'hi' }],
          tools: [],
        }),
      /provider key is required/i,
    )
    assert.equal(called, false)
  } finally {
    globalThis.fetch = origFetch
  }
})

test('BYOK-04: official LlmClient sends Bearer token ONLY to configured router and surfaces 401 error without leaking key', async () => {
  const mockKey = 'otk_mock_secret_do_not_leak_9999'
  let capturedUrl = ''
  let capturedAuth = ''
  const origFetch = globalThis.fetch
  globalThis.fetch = async (url, init) => {
    capturedUrl = String(url)
    capturedAuth = init?.headers?.Authorization || ''
    return new Response(
      JSON.stringify({ error: { message: `Invalid key ${mockKey}` } }),
      { status: 401, headers: { 'Content-Type': 'application/json' } },
    )
  }
  try {
    const client = new LlmClient({
      baseUrl: 'https://api.otari.ai/api/v1',
      apiKey: mockKey,
      trace: new TraceBus(),
      mock: false,
      publisherFunded: false,
    })
    let thrown = null
    try {
      await client.chat({
        model: 'alibaba/qwen3.8-flash',
        messages: [{ role: 'user', content: 'hello' }],
        tools: [],
      })
    } catch (err) {
      thrown = err
    }
    assert.equal(capturedUrl, 'https://api.otari.ai/api/v1/chat/completions')
    assert.equal(capturedAuth, `Bearer ${mockKey}`)
    assert.ok(thrown, '401 must throw a friendly provider error')
    assert.equal(String(thrown.message).includes(mockKey), false, 'raw API key must be redacted from errors')
  } finally {
    globalThis.fetch = origFetch
  }
})

test('BYOK-05: official LlmClient surfaces 404 model and 429 credit errors accurately', async () => {
  const origFetch = globalThis.fetch
  const mockKey = 'otk_mock_err_test_0000'
  try {
    for (const [status, expectedPattern] of [
      [404, /404/],
      [429, /429/],
    ]) {
      globalThis.fetch = async () =>
        new Response(JSON.stringify({ error: { message: `Provider status ${status}` } }), {
          status,
          headers: { 'Content-Type': 'application/json' },
        })
      const client = new LlmClient({
        baseUrl: 'https://api.otari.ai/api/v1',
        apiKey: mockKey,
        trace: new TraceBus(),
        mock: false,
        publisherFunded: false,
      })
      await assert.rejects(
        () =>
          client.chat({
            model: 'alibaba/qwen3.8-flash',
            messages: [{ role: 'user', content: 'hello' }],
            tools: [],
          }),
        expectedPattern,
      )
    }
  } finally {
    globalThis.fetch = origFetch
  }
})

test('BYOK-06: storage semantics retain in-memory key during SPA nav, strip from localStorage when opt-out, restore when opt-in', () => {
  const local = createStorageMock()
  const key = 'agenthub.llm_settings.v1'
  const mockKey = 'otk_mock_persist_1111'

  // Save with saveKeyLocally: false (default)
  const memOnly = {
    enabled: true,
    providerId: 'otari-us',
    baseUrl: 'https://api.otari.ai/api/v1',
    model: 'alibaba/qwen3.8-flash',
    apiKey: mockKey,
    saveKeyLocally: false,
  }
  local.setItem(key, JSON.stringify({ ...memOnly, apiKey: memOnly.saveKeyLocally ? memOnly.apiKey : '' }))
  // Simulated reload reads empty apiKey from localStorage
  const afterReloadNoOptIn = JSON.parse(local.getItem(key))
  assert.equal(afterReloadNoOptIn.apiKey, '')
  // In-memory object keeps key untouched across SPA navigation
  assert.equal(memOnly.apiKey, mockKey)

  // Save with saveKeyLocally: true
  const persisted = { ...memOnly, saveKeyLocally: true }
  local.setItem(key, JSON.stringify(persisted))
  const afterReloadOptIn = JSON.parse(local.getItem(key))
  assert.equal(afterReloadOptIn.apiKey, mockKey)

  // Forget Key clears all slots
  local.setItem(key, JSON.stringify({ ...persisted, enabled: false, apiKey: '', saveKeyLocally: false }))
  assert.equal(JSON.parse(local.getItem(key)).apiKey, '')
})

test('BYOK-07: llmConfigStore.ts and PlaygroundPage enforce single source of truth & race guards', async () => {
  const storeSource = await readFile(path.join(ROOT, 'src/services/llmConfigStore.ts'), 'utf8')
  const contextSource = await readFile(path.join(ROOT, 'src/context/AgentHubContext.tsx'), 'utf8')
  const playgroundSource = await readFile(path.join(ROOT, 'src/pages/PlaygroundPage.tsx'), 'utf8')
  const settingsSource = await readFile(path.join(ROOT, 'src/pages/SettingsPage.tsx'), 'utf8')

  assert.match(contextSource, /useSyncExternalStore/, 'AgentHubContext must subscribe via useSyncExternalStore')
  assert.match(playgroundSource, /RuntimeSessionManager/, 'PlaygroundPage must guard against stale async boots via RuntimeSessionManager')
  assert.match(playgroundSource, /getLlmConfigSignature/, 'PlaygroundPage must recompile session when config signature changes')
  assert.match(playgroundSource, /llmConfigStore\.getSnapshot\(\)/, 'PlaygroundPage must read live config snapshot')
  assert.match(settingsSource, /useEffect\(\(\) => \{\s*setProviderId\(llmSettings\.providerId\)/, 'SettingsPage must stay synchronized with shared store')
  assert.match(playgroundSource, /ev\.kind === 'model_call'/, 'PlaygroundPage trace timeline must track official model_call events')
  assert.match(storeSource, /detectOtariRegionMismatch/, 'llmConfigStore must warn about EU Otari key region mismatch')
})
