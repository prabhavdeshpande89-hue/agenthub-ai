import { Check, ChevronDown, ChevronRight, Copy, Maximize2, Minimize2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { llmConfigStore } from '../../services/llmConfigStore'
import { redactPotentialSecrets } from '../../services/runtimeService'

interface InteractiveJsonViewerProps {
  data: unknown
  title?: string
  defaultExpandedDepth?: number
  maxHeightClass?: string
}

function sanitizeForDisplay(value: unknown, activeKey: string, depth = 0): unknown {
  if (depth > 12) return '[max-depth]'
  if (typeof value === 'string') return redactPotentialSecrets(value, activeKey)
  if (value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map((item) => sanitizeForDisplay(item, activeKey, depth + 1))

  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    const lk = k.toLowerCase()
    if (
      lk === 'apikey' ||
      lk === 'api_key' ||
      lk === 'authorization' ||
      lk === 'sly_data' ||
      lk === 'slydata' ||
      lk === 'byokkey'
    ) {
      out[k] = '<redacted>'
    } else {
      out[k] = sanitizeForDisplay(v, activeKey, depth + 1)
    }
  }
  return out
}

interface JsonNodeProps {
  name?: string
  value: unknown
  depth: number
  expandMode: 'auto' | 'all' | 'none'
  defaultExpandedDepth: number
  isLast: boolean
}

function JsonNode({
  name,
  value,
  depth,
  expandMode,
  defaultExpandedDepth,
  isLast,
}: JsonNodeProps) {
  const isObject = value !== null && typeof value === 'object'
  const isArray = Array.isArray(value)
  const initialOpen =
    expandMode === 'all' ? true : expandMode === 'none' ? depth === 0 : depth < defaultExpandedDepth
  const [open, setOpen] = useState(initialOpen)

  const comma = isLast ? '' : ','

  if (!isObject) {
    let rendered: ReactNode
    if (typeof value === 'string') {
      rendered = (
        <span className="text-emerald-700 dark:text-emerald-300">
          &quot;{value}&quot;
        </span>
      )
    } else if (typeof value === 'number') {
      rendered = <span className="text-amber-700 dark:text-amber-300">{String(value)}</span>
    } else if (typeof value === 'boolean') {
      rendered = <span className="text-violet-700 dark:text-violet-300">{String(value)}</span>
    } else {
      rendered = <span className="italic text-slate-400">null</span>
    }

    return (
      <div className="leading-relaxed" style={{ paddingLeft: depth > 0 ? 14 : 0 }}>
        {name !== undefined && (
          <>
            <span className="text-blue-700 dark:text-sky-300">&quot;{name}&quot;</span>
            <span className="text-slate-500">: </span>
          </>
        )}
        <span className="break-all">{rendered}</span>
        <span className="text-slate-400">{comma}</span>
      </div>
    )
  }

  const entries = isArray
    ? (value as unknown[]).map((v) => [undefined, v] as const)
    : Object.entries(value as Record<string, unknown>)
  const count = entries.length
  const openBracket = isArray ? '[' : '{'
  const closeBracket = isArray ? ']' : '}'

  if (count === 0) {
    return (
      <div className="leading-relaxed" style={{ paddingLeft: depth > 0 ? 14 : 0 }}>
        {name !== undefined && (
          <>
            <span className="text-blue-700 dark:text-sky-300">&quot;{name}&quot;</span>
            <span className="text-slate-500">: </span>
          </>
        )}
        <span className="text-slate-600 dark:text-slate-300">
          {openBracket}
          {closeBracket}
        </span>
        <span className="text-slate-400">{comma}</span>
      </div>
    )
  }

  return (
    <div style={{ paddingLeft: depth > 0 ? 14 : 0 }}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="group -ml-1 inline-flex items-center gap-0.5 rounded px-1 text-left hover:bg-slate-200/70 dark:hover:bg-slate-700/60"
      >
        {open ? (
          <ChevronDown className="h-3 w-3 shrink-0 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200" />
        ) : (
          <ChevronRight className="h-3 w-3 shrink-0 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200" />
        )}
        {name !== undefined && (
          <>
            <span className="text-blue-700 dark:text-sky-300">&quot;{name}&quot;</span>
            <span className="text-slate-500">: </span>
          </>
        )}
        <span className="text-slate-600 dark:text-slate-300">{openBracket}</span>
        {!open && (
          <>
            <span className="mx-1 rounded bg-slate-200/80 px-1 text-[10px] text-slate-600 dark:bg-slate-700 dark:text-slate-300">
              {count} {isArray ? (count === 1 ? 'item' : 'items') : count === 1 ? 'key' : 'keys'}
            </span>
            <span className="text-slate-600 dark:text-slate-300">{closeBracket}</span>
            <span className="text-slate-400">{comma}</span>
          </>
        )}
      </button>

      {open && (
        <div className="border-l border-slate-200/80 pl-1 dark:border-slate-700/70">
          {entries.map(([k, v], idx) => (
            <JsonNode
              key={`${k ?? idx}-${expandMode}`}
              name={k}
              value={v}
              depth={depth + 1}
              expandMode={expandMode}
              defaultExpandedDepth={defaultExpandedDepth}
              isLast={idx === entries.length - 1}
            />
          ))}
          <div className="text-slate-600 dark:text-slate-300" style={{ paddingLeft: 14 }}>
            {closeBracket}
            <span className="text-slate-400">{comma}</span>
          </div>
        </div>
      )}
    </div>
  )
}

export function InteractiveJsonViewer({
  data,
  title = 'JSON Output',
  defaultExpandedDepth = 2,
  maxHeightClass = 'max-h-72',
}: InteractiveJsonViewerProps) {
  const [expandMode, setExpandMode] = useState<'auto' | 'all' | 'none'>('auto')
  const [expandKey, setExpandKey] = useState(0)
  const [copied, setCopied] = useState(false)

  const sanitized = useMemo(() => {
    const activeKey = llmConfigStore.getSnapshot().apiKey
    return sanitizeForDisplay(data, activeKey)
  }, [data])

  const formatted = useMemo(() => {
    try {
      return JSON.stringify(sanitized, null, 2)
    } catch {
      return String(sanitized)
    }
  }, [sanitized])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatted)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-[#0b1120]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white/80 px-3 py-1.5 dark:border-slate-700/80 dark:bg-slate-800/80">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
          {title}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setExpandMode('all')
              setExpandKey((k) => k + 1)
            }}
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
            title="Expand all nodes"
          >
            <Maximize2 className="h-2.5 w-2.5" />
            Expand
          </button>
          <button
            type="button"
            onClick={() => {
              setExpandMode('none')
              setExpandKey((k) => k + 1)
            }}
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
            title="Collapse all nodes"
          >
            <Minimize2 className="h-2.5 w-2.5" />
            Collapse
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {copied ? (
              <>
                <Check className="h-2.5 w-2.5 text-emerald-500" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-2.5 w-2.5" />
                Copy
              </>
            )}
          </button>
        </div>
      </div>
      <div className={`custom-scrollbar overflow-auto p-3 font-mono text-[11px] ${maxHeightClass}`}>
        <JsonNode
          key={expandKey}
          value={sanitized}
          depth={0}
          expandMode={expandMode}
          defaultExpandedDepth={defaultExpandedDepth}
          isLast
        />
      </div>
    </div>
  )
}
