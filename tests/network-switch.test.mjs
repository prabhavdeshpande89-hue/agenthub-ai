import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  buildSessionKey,
  isSessionMatching,
  RuntimeSessionManager,
} from '../src/services/sessionController.ts'
import { ActionRegistry } from '../public/runtime/actions.js'
import { Engine } from '../public/runtime/engine.js'
import { TraceBus } from '../public/runtime/trace.js'
import { registerActions as registerHubActions } from '../public/site-actions.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST_DIR = path.join(ROOT, 'dist')
const PIZZA_DIR = path.resolve(ROOT, '../agentic-web/examples/marrow_point_pizza_agentified')
const SERVE_SCRIPT = path.resolve(ROOT, '../agentic-web/skills/agentify-website/scripts/serve_site.mjs')

function makeFakeSession(targetId, originBase, configSignature, extra = {}) {
  let disposed = false
  return {
    targetId,
    originBase,
    configSignature,
    sessionKey: buildSessionKey(targetId, originBase, configSignature),
    ...extra,
    isDisposed: () => disposed,
    dispose: () => {
      disposed = true
    },
  }
}

test('SWITCH-01: isSessionMatching rejects same LLM config signature when targetId or originBase differs', () => {
  const sameLlmSig = 'otari-us|https://api.otari.ai/api/v1|alibaba/qwen3.8-flash|1:20:12345'
  const atlasSession = makeFakeSession(
    'seed-agent-atlas',
    'https://agent-atlas-phi.vercel.app',
    sameLlmSig,
    { frontMan: 'atlas_guide', toolCount: 0 },
  )

  // Regression check: identical LLM config signature must NOT match Local AgentHub!
  assert.equal(
    isSessionMatching(atlasSession, '__agenthub_local__', 'http://localhost:5173', sameLlmSig),
    false,
  )
  assert.equal(
    isSessionMatching(atlasSession, 'seed-agent-atlas', 'https://other.example', sameLlmSig),
    false,
  )
  assert.equal(
    isSessionMatching(atlasSession, 'seed-agent-atlas', 'https://agent-atlas-phi.vercel.app', sameLlmSig),
    true,
  )

  // Disposed session never matches.
  atlasSession.dispose()
  assert.equal(
    isSessionMatching(atlasSession, 'seed-agent-atlas', 'https://agent-atlas-phi.vercel.app', sameLlmSig),
    false,
  )
})

test('SWITCH-02: local -> external switch immediately disposes local session and activates external peer', () => {
  const mgr = new RuntimeSessionManager()
  const sig = 'otari-us|https://api.otari.ai/api/v1|alibaba/qwen3.8-flash|1:20:99'

  const seqLocal = mgr.beginSwitch('__agenthub_local__')
  const local = makeFakeSession('__agenthub_local__', 'http://localhost:5173', sig, {
    frontMan: 'task_coordinator',
    toolCount: 7,
  })
  assert.equal(mgr.commitIfCurrent(seqLocal, local), true)
  assert.equal(mgr.activeSession.frontMan, 'task_coordinator')

  const seqAtlas = mgr.beginSwitch('seed-agent-atlas')
  assert.equal(local.isDisposed(), true, 'local session must be disposed immediately on switch')
  assert.equal(mgr.activeSession, null, 'activeSession must be null while compiling peer')

  const atlas = makeFakeSession('seed-agent-atlas', 'https://agent-atlas-phi.vercel.app', sig, {
    frontMan: 'atlas_guide',
    toolCount: 0,
  })
  assert.equal(mgr.commitIfCurrent(seqAtlas, atlas), true)
  assert.equal(mgr.activeSession.frontMan, 'atlas_guide')
})

test('SWITCH-03: external -> local switch disposes atlas_guide and restores task_coordinator with 7 local tools', () => {
  const mgr = new RuntimeSessionManager()
  const sig = 'otari-us|https://api.otari.ai/api/v1|alibaba/qwen3.8-flash|1:20:99'

  const seqAtlas = mgr.beginSwitch('seed-agent-atlas')
  const atlas = makeFakeSession('seed-agent-atlas', 'https://agent-atlas-phi.vercel.app', sig, {
    frontMan: 'atlas_guide',
    toolCount: 0,
  })
  assert.equal(mgr.commitIfCurrent(seqAtlas, atlas), true)

  const seqLocal = mgr.beginSwitch('__agenthub_local__')
  assert.equal(atlas.isDisposed(), true, 'atlas_guide must be disposed when switching to AgentHub AI (Local)')
  assert.equal(mgr.activeSession, null)

  const local = makeFakeSession('__agenthub_local__', 'http://localhost:5173', sig, {
    frontMan: 'task_coordinator',
    toolCount: 7,
  })
  assert.equal(mgr.commitIfCurrent(seqLocal, local), true)
  assert.equal(mgr.activeSession.frontMan, 'task_coordinator')
  assert.equal(mgr.activeSession.toolCount, 7)
  assert.equal(mgr.activeSession.originBase, 'http://localhost:5173')
})

test('SWITCH-04: external -> external switch disposes first peer before activating second peer', () => {
  const mgr = new RuntimeSessionManager()
  const sig = 'otari-us|https://api.otari.ai/api/v1|alibaba/qwen3.8-flash|1:20:99'

  const s1 = mgr.beginSwitch('seed-agent-atlas')
  const atlas = makeFakeSession('seed-agent-atlas', 'https://agent-atlas-phi.vercel.app', sig)
  assert.equal(mgr.commitIfCurrent(s1, atlas), true)

  const s2 = mgr.beginSwitch('seed-trustdesk')
  assert.equal(atlas.isDisposed(), true)
  const trustdesk = makeFakeSession('seed-trustdesk', 'https://ghea12.github.io/trustdesk', sig)
  assert.equal(mgr.commitIfCurrent(s2, trustdesk), true)
  assert.equal(mgr.activeSession.targetId, 'seed-trustdesk')
})

test('SWITCH-05: rapid switching discards stale async compilations regardless of resolution order', () => {
  const mgr = new RuntimeSessionManager()
  const sig = 'otari-us|https://api.otari.ai/api/v1|alibaba/qwen3.8-flash|1:20:99'

  const seqAtlas = mgr.beginSwitch('seed-agent-atlas')
  const seqTrust = mgr.beginSwitch('seed-trustdesk')
  const seqLocal = mgr.beginSwitch('__agenthub_local__')

  const atlasLate = makeFakeSession('seed-agent-atlas', 'https://agent-atlas-phi.vercel.app', sig)
  const trustLate = makeFakeSession('seed-trustdesk', 'https://ghea12.github.io/trustdesk', sig)
  const localFinal = makeFakeSession('__agenthub_local__', 'http://localhost:5173', sig, {
    frontMan: 'task_coordinator',
    toolCount: 7,
  })

  // Commit in reverse/out-of-order: local first, then stale peers arrive late.
  assert.equal(mgr.commitIfCurrent(seqLocal, localFinal), true)
  assert.equal(mgr.commitIfCurrent(seqAtlas, atlasLate), false)
  assert.equal(mgr.commitIfCurrent(seqTrust, trustLate), false)

  assert.equal(atlasLate.isDisposed(), true, 'late Atlas session must be disposed')
  assert.equal(trustLate.isDisposed(), true, 'late TrustDesk session must be disposed')
  assert.equal(mgr.activeSession.targetId, '__agenthub_local__')
  assert.equal(mgr.activeSession.frontMan, 'task_coordinator')
  assert.equal(mgr.activeSession.toolCount, 7)
})

test('SWITCH-06: PlaygroundPage separates conversation/trace per target and disables Execute Task during switch', async () => {
  const source = await readFile(path.join(ROOT, 'src/pages/PlaygroundPage.tsx'), 'utf8')
  assert.match(source, /RuntimeSessionManager/, 'must manage lifecycle via RuntimeSessionManager')
  assert.match(source, /isSessionMatching/, 'must match targetId + originBase + configSignature')
  assert.match(source, /conversationsByTarget/, 'must separate conversation state per network')
  assert.match(source, /timelinesByTarget/, 'must separate trace timeline state per network')
  assert.match(source, /Switching \/ Compiling…/, 'must show loading state while switching')
  assert.match(source, /!isActiveSessionReady/, 'must disable Execute Task until selected network is compiled')
})

async function startStatic(dir, port) {
  const server = spawn(process.execPath, [SERVE_SCRIPT, dir, '--host', '127.0.0.1', '--port', String(port)], {
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const baseUrl = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`serve_site timeout on ${port}`)), 5000)
    server.stdout.on('data', (chunk) => {
      const m = String(chunk).match(/Open (http:\/\/[^\s]+)/)
      if (m) {
        clearTimeout(timer)
        resolve(m[1].replace(/\/$/, ''))
      }
    })
    server.once('exit', (code) => {
      clearTimeout(timer)
      reject(new Error(`serve_site exited ${code}`))
    })
  })
  return { server, baseUrl }
}

test('SWITCH-07: live official Engine compilation switches Hub -> Peer -> Hub restoring task_coordinator + 7 tools', async () => {
  const hubSrv = await startStatic(DIST_DIR, 4196)
  const peerSrv = await startStatic(PIZZA_DIR, 4197)
  const prevLocation = globalThis.location
  // Simulate hub origin in Node so Engine loads manifest/network from hubSrv cleanly.
  globalThis.location = { origin: 'http://external-node-test.invalid' }
  try {
    const mgr = new RuntimeSessionManager()
    const llmSig = 'otari-us|https://api.otari.ai/api/v1|alibaba/qwen3.8-flash|1:16:1'

    // 1. Local AgentHub AI network
    const seq1 = mgr.beginSwitch('__agenthub_local__')
    const hubEngine = new Engine({
      originUrl: hubSrv.baseUrl,
      trace: new TraceBus(),
      sandboxWorkerUrl: '/runtime/sandbox-worker.js',
      byokKey: 'otk_mock_local_only_0000',
      routerOverride: 'https://api.otari.ai/api/v1',
      modelOverride: 'alibaba/qwen3.8-flash',
    })
    const hubManifest = await fetch(`${hubSrv.baseUrl}/agent-manifest.json`).then((r) => r.json())
    const { network: hubNet } = await hubEngine._compile(
      hubSrv.baseUrl,
      hubManifest,
      hubManifest.networks[0],
      { isTop: true },
    )
    const hubReg = new ActionRegistry()
    registerHubActions({ register: (def) => hubReg.register({ base: hubSrv.baseUrl, network: hubNet.name }, def) })
    const hubTools = hubReg.catalog({ base: hubSrv.baseUrl, network: hubNet.name })
    assert.equal(hubNet.findFrontMan(), 'task_coordinator')
    assert.equal(hubTools.length, 7)
    assert.equal(hubManifest.networks[0].name, 'agenthub')
    mgr.commitIfCurrent(
      seq1,
      makeFakeSession('__agenthub_local__', hubSrv.baseUrl, llmSig, {
        frontMan: hubNet.findFrontMan(),
        toolCount: hubTools.length,
      }),
    )

    // 2. Switch to external reference peer (little_oven_pizza)
    const seq2 = mgr.beginSwitch('seed-little-oven')
    const peerManifest = await fetch(`${peerSrv.baseUrl}/agent-manifest.json`).then((r) => r.json())
    const peerEngine = new Engine({
      originUrl: peerSrv.baseUrl,
      trace: new TraceBus(),
      sandboxWorkerUrl: '/runtime/sandbox-worker.js',
      byokKey: 'otk_mock_local_only_0000',
      routerOverride: 'https://api.otari.ai/api/v1',
      modelOverride: 'alibaba/qwen3.8-flash',
    })
    const { network: peerNet } = await peerEngine._compile(
      peerSrv.baseUrl,
      peerManifest,
      peerManifest.networks[0],
      { isTop: true },
    )
    assert.equal(peerNet.findFrontMan(), 'little_oven_assistant')
    assert.equal(
      mgr.commitIfCurrent(
        seq2,
        makeFakeSession('seed-little-oven', peerSrv.baseUrl, llmSig, {
          frontMan: peerNet.findFrontMan(),
          toolCount: 0,
        }),
      ),
      true,
    )
    assert.equal(mgr.activeSession.frontMan, 'little_oven_assistant')

    // 3. Switch back to AgentHub AI (Local) and assert task_coordinator + 7 tools restored
    const seq3 = mgr.beginSwitch('__agenthub_local__')
    const hubEngine2 = new Engine({
      originUrl: hubSrv.baseUrl,
      trace: new TraceBus(),
      sandboxWorkerUrl: '/runtime/sandbox-worker.js',
      byokKey: 'otk_mock_local_only_0000',
      routerOverride: 'https://api.otari.ai/api/v1',
      modelOverride: 'alibaba/qwen3.8-flash',
    })
    const hubManifest2 = await fetch(`${hubSrv.baseUrl}/agent-manifest.json`).then((r) => r.json())
    const { network: hubNet2 } = await hubEngine2._compile(
      hubSrv.baseUrl,
      hubManifest2,
      hubManifest2.networks[0],
      { isTop: true },
    )
    const hubReg2 = new ActionRegistry()
    registerHubActions({ register: (def) => hubReg2.register({ base: hubSrv.baseUrl, network: hubNet2.name }, def) })
    const hubTools2 = hubReg2.catalog({ base: hubSrv.baseUrl, network: hubNet2.name })

    assert.equal(
      mgr.commitIfCurrent(
        seq3,
        makeFakeSession('__agenthub_local__', hubSrv.baseUrl, llmSig, {
          frontMan: hubNet2.findFrontMan(),
          toolCount: hubTools2.length,
        }),
      ),
      true,
    )
    assert.equal(mgr.activeSession.targetId, '__agenthub_local__')
    assert.equal(mgr.activeSession.frontMan, 'task_coordinator')
    assert.equal(mgr.activeSession.toolCount, 7)
    assert.equal(mgr.activeSession.originBase, hubSrv.baseUrl)
  } finally {
    globalThis.location = prevLocation
    for (const s of [hubSrv.server, peerSrv.server]) {
      if (s.exitCode === null && s.signalCode === null) {
        s.kill('SIGTERM')
        await Promise.race([
          once(s, 'exit').catch(() => {}),
          new Promise((r) => setTimeout(r, 1500)),
        ])
      }
    }
  }
})
