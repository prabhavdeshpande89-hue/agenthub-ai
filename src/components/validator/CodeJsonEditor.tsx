import {
  Check,
  Code2,
  Copy,
  FileCode2,
  Maximize2,
  Minimize2,
  Sparkles,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'

interface CodeJsonEditorProps {
  value: string
  onChange: (next: string) => void
  onLoadManifest: () => void
  onLoadNetwork: () => void
}

function highlightJsonLine(line: string, lineKey: number): ReactNode[] {
  const regex =
    /("(?:\\.|[^"\\])*"(?=\s*:)|"(?:\\.|[^"\\])*"|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|[{}[\],:])/g
  const nodes: ReactNode[] = []
  let lastIdx = 0
  let match: RegExpExecArray | null
  let idx = 0

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(line.slice(lastIdx, match.index))
    }
    const tok = match[0]
    let cls = 'text-slate-500 dark:text-slate-400'
    if (tok.startsWith('"')) {
      const rest = line.slice(match.index + tok.length)
      cls = /^\s*:/.test(rest)
        ? 'text-blue-700 dark:text-sky-300 font-medium'
        : 'text-emerald-700 dark:text-emerald-300'
    } else if (/^(?:true|false|null)$/.test(tok)) {
      cls = 'text-violet-700 dark:text-violet-300 font-medium'
    } else if (/^-?\d/.test(tok)) {
      cls = 'text-amber-700 dark:text-amber-300'
    }
    nodes.push(
      <span key={`${lineKey}-${idx++}`} className={cls}>
        {tok}
      </span>,
    )
    lastIdx = match.index + tok.length
  }
  if (lastIdx < line.length) nodes.push(line.slice(lastIdx))
  if (nodes.length === 0) nodes.push(' ')
  return nodes
}

export function CodeJsonEditor({
  value,
  onChange,
  onLoadManifest,
  onLoadNetwork,
}: CodeJsonEditorProps) {
  const [copied, setCopied] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [formatError, setFormatError] = useState<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const highlightRef = useRef<HTMLPreElement>(null)
  const gutterRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!fullscreen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [fullscreen])

  const lines = useMemo(() => value.split('\n'), [value])
  const byteSize = useMemo(() => new Blob([value]).size, [value])

  const handleScroll = () => {
    const ta = textareaRef.current
    if (!ta) return
    if (highlightRef.current) {
      highlightRef.current.scrollTop = ta.scrollTop
      highlightRef.current.scrollLeft = ta.scrollLeft
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop
    }
  }

  const handleFormat = () => {
    try {
      const parsed = JSON.parse(value)
      onChange(JSON.stringify(parsed, null, 2))
      setFormatError(null)
    } catch (err) {
      setFormatError(err instanceof Error ? err.message : 'Invalid JSON syntax')
    }
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <div
      className={
        fullscreen
          ? 'fixed inset-4 z-50 flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-[#0f172a]'
          : 'overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-[#0b1120]'
      }
    >
      {/* Professional Editor Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2 dark:border-slate-700/80 dark:bg-slate-800/90">
        <div className="flex flex-wrap items-center gap-1.5">
          <FileCode2 className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
          <span className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200">
            spec.json
          </span>
          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 dark:bg-slate-700/70 dark:text-slate-300">
            {lines.length} ln · {byteSize} B
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setFormatError(null)
              onLoadManifest()
            }}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Load Manifest Sample
          </button>
          <button
            type="button"
            onClick={() => {
              setFormatError(null)
              onLoadNetwork()
            }}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Load Network Sample
          </button>
          <button
            type="button"
            onClick={handleFormat}
            title="Format JSON"
            className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2 py-1 text-[10px] font-semibold text-violet-700 hover:bg-violet-100 dark:border-violet-500/40 dark:bg-violet-500/15 dark:text-violet-300"
          >
            <Sparkles className="h-3 w-3" />
            Format
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            title="Copy JSON"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            type="button"
            onClick={() => setFullscreen((f) => !f)}
            title={fullscreen ? 'Exit fullscreen' : 'Fullscreen editor'}
            aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen editor'}
            className="rounded-lg border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {formatError && (
        <div className="flex items-center gap-1.5 border-b border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300">
          <Code2 className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Cannot format: {formatError}</span>
        </div>
      )}

      {/* Line-numbered syntax-highlighted code surface */}
      <div className={`relative flex ${fullscreen ? 'flex-1 min-h-0' : 'h-[400px]'}`}>
        {/* Line Numbers Gutter */}
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="select-none overflow-hidden border-r border-slate-200/80 bg-slate-100/80 px-2.5 py-3 text-right font-mono text-[11px] leading-[1.6] text-slate-400 dark:border-slate-700/70 dark:bg-slate-900/70 dark:text-slate-500"
          style={{ minWidth: '42px' }}
        >
          {lines.map((_, i) => (
            <div key={i}>{i + 1}</div>
          ))}
        </div>

        {/* Highlight Layer + Native Editable Textarea */}
        <div className="relative flex-1 overflow-hidden">
          <pre
            ref={highlightRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 m-0 overflow-hidden whitespace-pre p-3 font-mono text-xs leading-[1.6] text-slate-800 dark:text-slate-200"
          >
            {lines.map((line, i) => (
              <div key={i}>{highlightJsonLine(line, i)}</div>
            ))}
          </pre>

          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => {
              setFormatError(null)
              onChange(e.target.value)
            }}
            onScroll={handleScroll}
            spellCheck={false}
            wrap="off"
            aria-label="Specification JSON editor"
            className="custom-scrollbar absolute inset-0 h-full w-full resize-none overflow-auto whitespace-pre bg-transparent p-3 font-mono text-xs leading-[1.6] text-transparent caret-blue-600 focus:outline-none dark:caret-sky-400"
          />
        </div>
      </div>
    </div>
  )
}
