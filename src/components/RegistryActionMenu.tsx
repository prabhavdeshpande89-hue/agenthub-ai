import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  MoreHorizontal,
  PlayCircle,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { RegisteredAgent } from '../types/agentic'

interface RegistryActionMenuProps {
  agent: RegisteredAgent
  onViewDetails: (agent: RegisteredAgent) => void
  onCopyUrl: (agent: RegisteredAgent) => void
  onRemove: (agent: RegisteredAgent) => void
}

export function RegistryActionMenu({
  agent,
  onViewDetails,
  onCopyUrl,
  onRemove,
}: RegistryActionMenuProps) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 })
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node
      if (!buttonRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        setOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    const onScrollOrResize = () => setOpen(false)

    window.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('scroll', onScrollOrResize, true)
    window.addEventListener('resize', onScrollOrResize)
    return () => {
      window.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('scroll', onScrollOrResize, true)
      window.removeEventListener('resize', onScrollOrResize)
    }
  }, [open])

  const handleToggle = () => {
    if (!open && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect()
      const menuWidth = 196
      const left = Math.max(8, Math.min(window.innerWidth - menuWidth - 8, rect.right - menuWidth))
      const top = rect.bottom + 6 + 220 > window.innerHeight ? Math.max(8, rect.top - 224) : rect.bottom + 6
      setPos({ top, left })
    }
    setOpen((prev) => !prev)
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(agent.networkUrl)
      setCopied(true)
      onCopyUrl(agent)
      window.setTimeout(() => setCopied(false), 1400)
    } catch {
      onCopyUrl(agent)
    }
    setOpen(false)
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={handleToggle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Actions for ${agent.name}`}
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:border-[#334155] dark:bg-[#162033] dark:text-[#94A3B8] dark:hover:bg-[#263348] dark:hover:text-[#F1F5F9]"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      {open && (
        <div
          ref={menuRef}
          role="menu"
          style={{ top: pos.top, left: pos.left }}
          className="fixed z-50 w-[196px] overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-[#334155] dark:bg-[#1E293B]"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onViewDetails(agent)
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-[#F1F5F9] dark:hover:bg-[#263348]"
          >
            <Eye className="h-3.5 w-3.5 text-slate-400" />
            View Details
          </button>

          {!agent.isLocalOnly && (
            <Link
              to={`/validator?url=${encodeURIComponent(agent.manifestUrl)}`}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-[#F1F5F9] dark:hover:bg-[#263348]"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              Validate Network
            </Link>
          )}

          <Link
            to={`/playground?agent=${encodeURIComponent(agent.id)}`}
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-[#F1F5F9] dark:hover:bg-[#263348]"
          >
            <PlayCircle className="h-3.5 w-3.5 text-blue-500" />
            Open Playground
          </Link>

          {!agent.isLocalOnly && (
            <a
              href={agent.siteUrl}
              target="_blank"
              rel="noreferrer"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-[#F1F5F9] dark:hover:bg-[#263348]"
            >
              <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
              Visit Website
            </a>
          )}

          <button
            type="button"
            role="menuitem"
            onClick={() => void handleCopy()}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-[#F1F5F9] dark:hover:bg-[#263348]"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-slate-400" />
            )}
            Copy Network URL
          </button>

          <div className="my-1 border-t border-slate-100 dark:border-[#334155]" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onRemove(agent)
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remove Network
          </button>
        </div>
      )}
    </>
  )
}
