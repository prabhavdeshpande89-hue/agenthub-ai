import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { resolveTheme, themeStore } from '../src/services/themeStore.ts'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function makeStorageMock(initial = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    dump: () => Object.fromEntries(map.entries()),
  }
}

test('THEME-01: defaults to light mode and resolves explicit modes cleanly', () => {
  assert.equal(resolveTheme('light'), 'light')
  assert.equal(resolveTheme('dark'), 'dark')
  assert.equal(themeStore.storageKey, 'agenthub.theme.v1')
})

test('THEME-02: persists Light, Dark, and System modes in localStorage and falls back safely', () => {
  const prevWindow = globalThis.window
  const prevDocument = globalThis.document
  const storage = makeStorageMock()
  let prefersDark = true

  globalThis.document = {
    documentElement: {
      dataset: {},
      style: {},
      classList: {
        active: new Set(),
        toggle(cls, force) {
          if (force) this.active.add(cls)
          else this.active.delete(cls)
        },
      },
    },
  }
  globalThis.window = {
    localStorage: storage,
    matchMedia: () => ({
      get matches() {
        return prefersDark
      },
      addEventListener() {},
    }),
  }

  try {
    // Missing value -> defaults to light
    themeStore.reloadFromStorage()
    assert.equal(themeStore.getMode(), 'light')
    assert.equal(themeStore.getResolved(), 'light')

    // Explicit dark mode
    themeStore.setMode('dark')
    assert.equal(storage.getItem('agenthub.theme.v1'), 'dark')
    assert.equal(themeStore.getResolved(), 'dark')
    assert.equal(globalThis.document.documentElement.classList.active.has('dark'), true)
    assert.equal(globalThis.document.documentElement.dataset.theme, 'dark')

    // Explicit light mode
    themeStore.setMode('light')
    assert.equal(storage.getItem('agenthub.theme.v1'), 'light')
    assert.equal(themeStore.getResolved(), 'light')
    assert.equal(globalThis.document.documentElement.classList.active.has('dark'), false)

    // System mode respects prefers-color-scheme
    prefersDark = true
    themeStore.setMode('system')
    assert.equal(storage.getItem('agenthub.theme.v1'), 'system')
    assert.equal(themeStore.getResolved(), 'dark')
    assert.equal(globalThis.document.documentElement.classList.active.has('dark'), true)

    prefersDark = false
    themeStore.reloadFromStorage()
    assert.equal(themeStore.getResolved(), 'light')

    // Invalid stored value falls back to light
    storage.setItem('agenthub.theme.v1', 'neon-party')
    themeStore.reloadFromStorage()
    assert.equal(themeStore.getMode(), 'light')
    assert.equal(themeStore.getResolved(), 'light')
  } finally {
    globalThis.window = prevWindow
    globalThis.document = prevDocument
  }
})

test('THEME-03: index.html includes zero-FOUC bootstrap script and index.css defines dark palette tokens', async () => {
  const html = await readFile(path.join(ROOT, 'index.html'), 'utf8')
  const css = await readFile(path.join(ROOT, 'src/index.css'), 'utf8')

  assert.match(html, /agenthub\.theme\.v1/, 'index.html must read persisted theme key before mount')
  assert.match(html, /prefers-color-scheme:\s*dark/, 'index.html must resolve system theme before mount')
  assert.match(css, /@custom-variant\s+dark/, 'Tailwind v4 dark custom variant must be configured')

  for (const hex of ['#0b1120', '#0f172a', '#1e293b', '#3b82f6', '#8b5cf6', '#f1f5f9', '#94a3b8', '#334155']) {
    assert.ok(css.toLowerCase().includes(hex), `src/index.css must define dark palette color ${hex}`)
  }
})
