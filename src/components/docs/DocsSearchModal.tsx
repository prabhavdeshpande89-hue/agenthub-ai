import { CornerDownLeft, Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  DOC_SECTIONS,
  LOCAL_AGENTS,
  TROUBLESHOOTING_FAQS,
  WEBSITE_TOOLS,
} from '../../data/docsData'

interface SearchHit {
  id: string
  sectionId: string
  category: string
  title: string
  snippet: string
}

const INDEX: SearchHit[] = [
  ...DOC_SECTIONS.map((s) => ({
    id: `sec-${s.id}`,
    sectionId: s.id,
    category: s.group,
    title: s.title,
    snippet: s.keywords.join(' · '),
  })),
  ...LOCAL_AGENTS.map((a) => ({
    id: `agent-${a.name}`,
    sectionId: 'agents',
    category: 'Agent',
    title: a.name,
    snippet: a.description,
  })),
  ...WEBSITE_TOOLS.map((t) => ({
    id: `tool-${t.name}`,
    sectionId: 'tools',
    category: t.effect === 'irreversible' ? 'Tool · Asks First' : 'Tool',
    title: t.name,
    snippet: t.description,
  })),
  ...TROUBLESHOOTING_FAQS.map((f, i) => ({
    id: `faq-${i}`,
    sectionId: 'troubleshooting',
    category: 'Troubleshooting',
    title: f.q,
    snippet: f.a,
  })),
]

interface DocsSearchModalProps {
  open: boolean
  onClose: () => void
  onNavigate: (sectionId: string) => void
}

export function DocsSearchModal({ open, onClose, onNavigate }: DocsSearchModalProps) {
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    inputRef.current?.focus()
  }, [open])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return INDEX.slice(0, 10)
    return INDEX.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.snippet.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q),
    ).slice(0, 12)
  }, [query])

  if (!open) return null

  const choose = (hit: SearchHit) => {
    onNavigate(hit.sectionId)
    onClose()
    setQuery('')
    setCursor(0)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/45 px-4 pt-20 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Search documentation"
      onClick={onClose}
    >
      <div
        className="animate-modal-in w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-[#0f172a]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-3 dark:border-slate-700">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setCursor(0)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose()
              else if (e.key === 'ArrowDown') {
                e.preventDefault()
                setCursor((c) => Math.min(results.length - 1, c + 1))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setCursor((c) => Math.max(0, c - 1))
              } else if (e.key === 'Enter' && results[cursor]) {
                e.preventDefault()
                choose(results[cursor])
              }
            }}
            placeholder="Search sections, agents, tools, CORS, BYOK, errors…"
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ul className="custom-scrollbar max-h-80 overflow-y-auto p-2">
          {results.length === 0 ? (
            <li className="px-4 py-8 text-center text-xs text-slate-500">
              No matching documentation entries for &quot;{query}&quot;.
            </li>
          ) : (
            results.map((hit, idx) => (
              <li key={hit.id}>
                <button
                  type="button"
                  onMouseEnter={() => setCursor(idx)}
                  onClick={() => choose(hit)}
                  className={`flex w-full items-start justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                    cursor === idx
                      ? 'bg-blue-50 dark:bg-blue-500/15'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {hit.title}
                      </span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                        {hit.category}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {hit.snippet}
                    </p>
                  </div>
                  {cursor === idx && <CornerDownLeft className="mt-1 h-3.5 w-3.5 shrink-0 text-blue-500" />}
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  )
}
