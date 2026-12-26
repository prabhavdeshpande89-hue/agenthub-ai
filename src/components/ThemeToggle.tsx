import { Check, Monitor, Moon, Sun } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTheme } from '../services/themeStore'
import type { ThemeMode } from '../services/themeStore'

const THEME_OPTIONS: ReadonlyArray<{
  mode: ThemeMode
  label: string
  description: string
  icon: typeof Sun
}> = [
  { mode: 'light', label: 'Light', description: 'Bright workspace', icon: Sun },
  { mode: 'dark', label: 'Dark', description: 'Low-glare slate', icon: Moon },
  { mode: 'system', label: 'System', description: 'Match OS theme', icon: Monitor },
]

export function ThemeToggle() {
  const { mode, resolved, setMode } = useTheme()
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const ActiveIcon = resolved === 'dark' ? Moon : Sun

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Appearance theme (${mode}${mode === 'system' ? `, currently ${resolved}` : ''})`}
        title={`Theme: ${mode.charAt(0).toUpperCase() + mode.slice(1)}`}
        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#263348]"
      >
        <ActiveIcon className="h-4 w-4 transition-transform duration-200" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Theme options"
          className="absolute right-0 z-50 mt-2 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-[#334155] dark:bg-[#1E293B]"
        >
          {THEME_OPTIONS.map(({ mode: optionMode, label, description, icon: Icon }) => {
            const active = mode === optionMode
            return (
              <button
                key={optionMode}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  setMode(optionMode)
                  setOpen(false)
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition ${
                  active
                    ? 'bg-blue-50 text-blue-700 dark:bg-[#3B82F6]/20 dark:text-blue-300'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-[#F1F5F9] dark:hover:bg-[#263348]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="flex flex-col leading-tight">
                    <span className="text-xs font-semibold">{label}</span>
                    <span className="text-[10px] text-slate-500 dark:text-[#94A3B8]">
                      {description}
                    </span>
                  </span>
                </span>
                {active && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
