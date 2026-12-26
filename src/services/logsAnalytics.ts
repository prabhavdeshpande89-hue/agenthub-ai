import type { ActivityLogEntry } from '../types/agentic'
import { redactPotentialSecrets } from './runtimeService'

export type DateRangeKey = 'all' | '24h' | '7d' | '30d'
export type SourceFilterKey = 'all' | 'real' | 'demo'
export type SortKey = 'newest' | 'oldest' | 'duration-desc' | 'duration-asc'

export interface LogsKpis {
  total: number
  realCount: number
  demoCount: number
  success: number
  error: number
  warning: number
  pending: number
  avgDurationMs: number | null
  agentCalls: number
  toolCalls: number
  llmRequests: number
  hasActivePending: boolean
}

export function isWebsiteToolEntry(entry: ActivityLogEntry): boolean {
  return (
    entry.agentName.startsWith('website_') ||
    /\bwebsite_[a-z_]+\b/i.test(entry.action) ||
    /\bwebsite_[a-z_]+\b/i.test(entry.details || '')
  )
}

export function extractToolName(entry: ActivityLogEntry): string | null {
  if (entry.agentName.startsWith('website_')) return entry.agentName
  const match = `${entry.action} ${entry.details || ''}`.match(/\b(website_[a-z_]+)\b/i)
  return match ? match[1] : null
}

export function isLlmRequestEntry(entry: ActivityLogEntry): boolean {
  const hay = `${entry.action} ${entry.details || ''}`.toLowerCase()
  return /\b(llm request|model_call|chat\/completions|gemini|otari|openrouter|anthropic|openai)\b/.test(hay) &&
    entry.category === 'runtime'
}

export function isBusinessRejection(entry: ActivityLogEntry): boolean {
  if (entry.status !== 'success') return false
  const hay = `${entry.action} ${entry.details || ''}`.toLowerCase()
  return /\b(already registered|duplicate|refused|rejected|declined|ok:\s*false)\b/.test(hay)
}

export function extractNetworkName(entry: ActivityLogEntry): string {
  const quoted = entry.action.match(/network\s+"([^"]+)"/i)
  if (quoted) return quoted[1]
  if (entry.agentName.startsWith('website_')) return 'agenthub'
  if (entry.category === 'runtime' && entry.agentName && entry.agentName !== 'Spec Validator') {
    return entry.agentName
  }
  return '—'
}

export function filterByDateRange(logs: ActivityLogEntry[], range: DateRangeKey): ActivityLogEntry[] {
  if (range === 'all') return logs
  const now = Date.now()
  const cutoffMs =
    range === '24h'
      ? now - 24 * 60 * 60 * 1000
      : range === '7d'
        ? now - 7 * 24 * 60 * 60 * 1000
        : now - 30 * 24 * 60 * 60 * 1000
  return logs.filter((entry) => {
    const t = Date.parse(entry.timestamp)
    return Number.isFinite(t) && t >= cutoffMs
  })
}

export function computeLogsKpis(logs: ActivityLogEntry[]): LogsKpis {
  let success = 0
  let error = 0
  let warning = 0
  let pending = 0
  let realPending = 0
  let demoCount = 0
  let realCount = 0
  let durationSum = 0
  let durationCount = 0
  let agentCalls = 0
  let toolCalls = 0
  let llmRequests = 0

  for (const entry of logs) {
    if (entry.isDemoData) demoCount += 1
    else realCount += 1

    if (entry.status === 'success') success += 1
    else if (entry.status === 'error') error += 1
    else if (entry.status === 'warning') warning += 1
    else if (entry.status === 'pending') {
      pending += 1
      if (!entry.isDemoData) realPending += 1
    }

    if (typeof entry.durationMs === 'number' && Number.isFinite(entry.durationMs)) {
      durationSum += entry.durationMs
      durationCount += 1
    }

    if (entry.category === 'runtime' || entry.category === 'collaboration') {
      agentCalls += 1
    }
    if (isWebsiteToolEntry(entry)) toolCalls += 1
    if (isLlmRequestEntry(entry)) llmRequests += 1
  }

  return {
    total: logs.length,
    realCount,
    demoCount,
    success,
    error,
    warning,
    pending,
    avgDurationMs: durationCount > 0 ? Math.round(durationSum / durationCount) : null,
    agentCalls,
    toolCalls,
    llmRequests,
    hasActivePending: realPending > 0,
  }
}

export function sanitizeLogForExport(entry: ActivityLogEntry, activeKey?: string): ActivityLogEntry {
  return {
    ...entry,
    action: redactPotentialSecrets(entry.action, activeKey),
    details: entry.details ? redactPotentialSecrets(entry.details, activeKey) : undefined,
  }
}

function csvCell(value: unknown): string {
  const s = value == null ? '' : String(value)
  if (/[",\n\r]/.test(s)) {
    return `"${s.replaceAll('"', '""')}"`
  }
  return s
}

export function buildLogsCsv(logs: ActivityLogEntry[], activeKey?: string): string {
  const header = ['id', 'timestamp', 'agentName', 'network', 'category', 'action', 'status', 'durationMs', 'source', 'details']
  const rows = logs.map((raw) => {
    const entry = sanitizeLogForExport(raw, activeKey)
    return [
      entry.id,
      entry.timestamp,
      entry.agentName,
      extractNetworkName(entry),
      entry.category,
      entry.action,
      entry.status,
      entry.durationMs ?? '',
      entry.isDemoData ? 'demo' : 'real',
      entry.details ?? '',
    ]
      .map(csvCell)
      .join(',')
  })
  return [header.join(','), ...rows].join('\n')
}

export function classifyWaterfallRole(entry: ActivityLogEntry): {
  label: string
  color: string
  depth: number
} {
  if (isWebsiteToolEntry(entry)) return { label: 'Tool', color: '#8b5cf6', depth: 2 }
  if (isLlmRequestEntry(entry)) return { label: 'LLM', color: '#06b6d4', depth: 2 }
  if (/discovery/i.test(entry.agentName) || entry.category === 'discovery') {
    return { label: 'Discovery', color: '#14b8a6', depth: 1 }
  }
  if (/validation|validator/i.test(entry.agentName) || entry.category === 'validation') {
    return { label: 'Validation', color: '#6366f1', depth: 1 }
  }
  if (/consent|confirm/i.test(`${entry.action} ${entry.details || ''}`)) {
    return { label: 'Consent', color: '#f59e0b', depth: 1 }
  }
  if (entry.category === 'runtime' || /coordinator/i.test(entry.agentName)) {
    return { label: 'Coordinator', color: '#3b82f6', depth: 0 }
  }
  return { label: entry.category, color: '#64748b', depth: 0 }
}
