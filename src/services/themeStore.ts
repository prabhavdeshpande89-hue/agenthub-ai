import { useSyncExternalStore } from 'react'

export type ThemeMode = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

const THEME_STORAGE_KEY = 'agenthub.theme.v1'
const DEFAULT_THEME_MODE: ThemeMode = 'light'

type Listener = () => void

function readStoredMode(): ThemeMode {
  if (typeof window === 'undefined') return DEFAULT_THEME_MODE
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw
  } catch {
    // Ignore storage restrictions.
  }
  return DEFAULT_THEME_MODE
}

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light'
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function resolveTheme(mode: ThemeMode): ResolvedTheme {
  return mode === 'system' ? getSystemTheme() : mode
}

function applyThemeToDom(resolved: ResolvedTheme): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.classList.toggle('dark', resolved === 'dark')
  root.dataset.theme = resolved
  root.style.colorScheme = resolved
}

let currentMode: ThemeMode = readStoredMode()
let currentResolved: ResolvedTheme = resolveTheme(currentMode)
const listeners = new Set<Listener>()
let mediaBound = false

function emit(): void {
  for (const listener of listeners) {
    listener()
  }
}

function ensureMediaListener(): void {
  if (mediaBound || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return
  }
  mediaBound = true
  const mql = window.matchMedia('(prefers-color-scheme: dark)')
  const handleChange = () => {
    if (currentMode !== 'system') return
    const nextResolved = mql.matches ? 'dark' : 'light'
    if (nextResolved !== currentResolved) {
      currentResolved = nextResolved
      applyThemeToDom(nextResolved)
      emit()
    }
  }
  if (typeof mql.addEventListener === 'function') {
    mql.addEventListener('change', handleChange)
  }
}

// Keep DOM synchronized on module load (mirrors head bootstrap script).
if (typeof window !== 'undefined') {
  applyThemeToDom(currentResolved)
  ensureMediaListener()
}

export const themeStore = {
  storageKey: THEME_STORAGE_KEY,

  getMode(): ThemeMode {
    return currentMode
  },

  getResolved(): ResolvedTheme {
    return currentResolved
  },

  subscribe(listener: Listener): () => void {
    ensureMediaListener()
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },

  setMode(nextMode: ThemeMode): void {
    if (nextMode !== 'light' && nextMode !== 'dark' && nextMode !== 'system') return
    currentMode = nextMode
    currentResolved = resolveTheme(nextMode)
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextMode)
    } catch {
      // Ignore storage restrictions.
    }
    applyThemeToDom(currentResolved)
    emit()
  },

  reloadFromStorage(): void {
    currentMode = readStoredMode()
    currentResolved = resolveTheme(currentMode)
    applyThemeToDom(currentResolved)
    emit()
  },
}

export function useTheme() {
  const mode = useSyncExternalStore(themeStore.subscribe, themeStore.getMode, () => DEFAULT_THEME_MODE)
  const resolved = useSyncExternalStore(themeStore.subscribe, themeStore.getResolved, () => 'light' as ResolvedTheme)
  return {
    mode,
    resolved,
    isDark: resolved === 'dark',
    setMode: themeStore.setMode,
  }
}
