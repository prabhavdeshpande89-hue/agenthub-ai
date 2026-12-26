import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { InteractiveJsonViewer } from './InteractiveJsonViewer'

interface SafeMarkdownProps {
  content: string
}

function tryParseJson(raw: string): { ok: true; value: unknown } | { ok: false } {
  const trimmed = raw.trim()
  if (!trimmed || (trimmed[0] !== '{' && trimmed[0] !== '[')) return { ok: false }
  try {
    return { ok: true, value: JSON.parse(trimmed) }
  } catch {
    return { ok: false }
  }
}

function highlightCodeTokens(code: string): ReactNode[] {
  const tokenRegex =
    /(\/\/.*$|#.*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:const|let|var|function|return|async|await|import|export|from|if|else|for|of|in|try|catch|throw|new|true|false|null|undefined|def|class|curl|node|npm)\b|\b\d+(?:\.\d+)?\b)/gm
  const parts: ReactNode[] = []
  let lastIdx = 0
  let match: RegExpExecArray | null
  let key = 0

  while ((match = tokenRegex.exec(code)) !== null) {
    if (match.index > lastIdx) {
      parts.push(code.slice(lastIdx, match.index))
    }
    const tok = match[0]
    let cls = 'text-sky-300'
    if (tok.startsWith('//') || tok.startsWith('#')) {
      cls = 'text-slate-400 italic'
    } else if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith('`')) {
      cls = 'text-emerald-300'
    } else if (/^\d/.test(tok)) {
      cls = 'text-amber-300'
    } else if (/^(?:true|false|null|undefined)$/.test(tok)) {
      cls = 'text-violet-300'
    }
    parts.push(
      <span key={key++} className={cls}>
        {tok}
      </span>,
    )
    lastIdx = match.index + tok.length
  }
  if (lastIdx < code.length) {
    parts.push(code.slice(lastIdx))
  }
  return parts
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false)

  if (language === 'json') {
    const parsed = tryParseJson(code)
    if (parsed.ok) {
      return <InteractiveJsonViewer data={parsed.value} title="JSON Block" defaultExpandedDepth={2} />
    }
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Ignore clipboard failures
    }
  }

  return (
    <div className="my-2 overflow-hidden rounded-xl border border-slate-200 bg-slate-900 text-slate-100 dark:border-slate-700 dark:bg-[#0b1120]">
      <div className="flex items-center justify-between border-b border-slate-700/80 bg-slate-800/80 px-3 py-1">
        <span className="font-mono text-[10px] uppercase tracking-wide text-slate-300">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-slate-300 hover:bg-slate-700 hover:text-white"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="custom-scrollbar overflow-x-auto p-3 font-mono text-[11px] leading-relaxed text-slate-100">
        <code>{highlightCodeTokens(code)}</code>
      </pre>
    </div>
  )
}

function isSafeHref(href?: string): boolean {
  if (!href) return false
  try {
    const parsed = new URL(href, window.location.origin)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' || href.startsWith('#')
  } catch {
    return false
  }
}

export function SafeMarkdown({ content }: SafeMarkdownProps) {
  const wholeJson = tryParseJson(content)
  if (wholeJson.ok) {
    return (
      <InteractiveJsonViewer
        data={wholeJson.value}
        title="Structured Output"
        defaultExpandedDepth={2}
        maxHeightClass="max-h-80"
      />
    )
  }

  return (
    <div className="space-y-2 text-xs leading-relaxed text-slate-800 dark:text-slate-200">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        components={{
          h1: ({ children }) => (
            <h1 className="mt-2 text-sm font-bold text-slate-900 dark:text-slate-50">{children}</h1>
          ),
          h2: ({ children }) => (
            <h2 className="mt-2 text-[13px] font-semibold text-slate-900 dark:text-slate-100">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
              {children}
            </h3>
          ),
          p: ({ children }) => <p className="break-words leading-relaxed">{children}</p>,
          ul: ({ children }) => <ul className="list-disc space-y-1 pl-4">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal space-y-1 pl-4">{children}</ol>,
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          strong: ({ children }) => (
            <strong className="font-semibold text-slate-900 dark:text-white">{children}</strong>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-blue-400 pl-3 italic text-slate-600 dark:text-slate-300">
              {children}
            </blockquote>
          ),
          a: ({ href, children }) =>
            isSafeHref(href) ? (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-blue-600 underline decoration-blue-300 underline-offset-2 hover:text-blue-700 dark:text-sky-400"
              >
                {children}
              </a>
            ) : (
              <span>{children}</span>
            ),
          table: ({ children }) => (
            <div className="custom-scrollbar my-2 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
              <table className="w-full border-collapse text-left text-[11px]">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {children}
            </thead>
          ),
          th: ({ children }) => (
            <th className="border-b border-slate-200 px-2.5 py-1.5 font-semibold dark:border-slate-700">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b border-slate-100 px-2.5 py-1.5 dark:border-slate-800">
              {children}
            </td>
          ),
          code: ({ className, children }) => {
            const match = /language-(\w+)/.exec(className || '')
            const raw = String(children).replace(/\n$/, '')
            const isBlock = Boolean(match) || raw.includes('\n')
            if (isBlock) {
              return <CodeBlock language={match?.[1] || ''} code={raw} />
            }
            return (
              <code className="rounded bg-slate-200/75 px-1 py-0.5 font-mono text-[11px] text-slate-900 dark:bg-slate-700/80 dark:text-sky-200">
                {children}
              </code>
            )
          },
          pre: ({ children }) => <>{children}</>,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}
