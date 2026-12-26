import { Check, ChevronDown, ChevronUp, Copy } from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'

interface DocsCodeBlockProps {
  title: string
  language: string
  code: string
  collapsible?: boolean
  defaultExpanded?: boolean
}

function highlightLine(line: string, lineIdx: number): ReactNode[] {
  const regex =
    /(#.*$|\/\/.*$|"(?:\\.|[^"\\])*"(?=\s*:)|"(?:\\.|[^"\\])*"|\b(?:const|async|await|curl|node|true|false|null)\b|-?\b\d+(?:\.\d+)?\b)/gm
  const parts: ReactNode[] = []
  let last = 0
  let m: RegExpExecArray | null
  let k = 0
  while ((m = regex.exec(line)) !== null) {
    if (m.index > last) parts.push(line.slice(last, m.index))
    const tok = m[0]
    let cls = 'text-sky-300'
    if (tok.startsWith('#') || tok.startsWith('//')) cls = 'text-slate-400 italic'
    else if (tok.startsWith('"')) {
      const rest = line.slice(m.index + tok.length)
      cls = /^\s*:/.test(rest) ? 'text-blue-300' : 'text-emerald-300'
    } else if (/^(?:true|false|null)$/.test(tok)) cls = 'text-violet-300'
    else if (/^-?\d/.test(tok)) cls = 'text-amber-300'
    parts.push(<span key={`${lineIdx}-${k++}`} className={cls}>{tok}</span>)
    last = m.index + tok.length
  }
  if (last < line.length) parts.push(line.slice(last))
  return parts.length ? parts : [' ']
}

export function DocsCodeBlock({
  title,
  language,
  code,
  collapsible = false,
  defaultExpanded = true,
}: DocsCodeBlockProps) {
  const [copied, setCopied] = useState(false)
  const [expanded, setExpanded] = useState(defaultExpanded)
  const lines = code.split('\n')

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-900 text-slate-100 dark:border-slate-700 dark:bg-[#0b1120]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/80 bg-slate-800/90 px-3.5 py-2">
        <div className="flex items-center gap-2">
          <span className="rounded bg-blue-500/20 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase text-sky-300">
            {language}
          </span>
          <span className="text-xs font-medium text-slate-200">{title}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {collapsible && (
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-medium text-slate-300 hover:bg-slate-700 hover:text-white"
            >
              {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
              {expanded ? 'Collapse' : 'Expand'}
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1 rounded border border-slate-600 bg-slate-900 px-2 py-0.5 text-[10px] font-medium text-slate-200 hover:bg-slate-700"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="custom-scrollbar overflow-x-auto p-3.5 font-mono text-[11px] leading-relaxed">
          <table>
            <tbody>
              {lines.map((line, idx) => (
                <tr key={idx}>
                  <td className="select-none pr-3 text-right text-slate-500">{idx + 1}</td>
                  <td className="whitespace-pre text-slate-100">{highlightLine(line, idx)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
