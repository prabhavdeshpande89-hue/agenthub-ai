import { Check, Monitor, Moon, Sun } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTheme } from '../../services/themeStore'
import type { ThemeMode } from '../../services/themeStore'

export function AppearancePreviews() {
  const { mode, resolved, setMode } = useTheme()
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  const cards: Array<{
    id: ThemeMode
    title: string
    subtitle: string
    icon: typeof Sun
    preview: ReactNode
  }> = [
    {
      id: 'light',
      title: 'Light Theme',
      subtitle: 'Crisp white & slate surfaces with soft shadows.',
      icon: Sun,
      preview: (
        <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-2">
          <div className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-blue-500" />
            <span className="h-2 w-12 rounded bg-slate-300" />
          </div>
          <div className="grid grid-cols-3 gap-1">
            <div className="h-7 rounded border border-slate-200 bg-white" />
            <div className="col-span-2 h-7 rounded border border-blue-200 bg-blue-50" />
          </div>
        </div>
      ),
    },
    {
      id: 'dark',
      title: 'Dark Theme',
      subtitle: 'Deep navy console with cyan, blue & violet accents.',
      icon: Moon,
      preview: (
        <div className="space-y-1.5 rounded-lg border border-slate-700 bg-[#0b1120] p-2">
          <div className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-cyan-400" />
            <span className="h-2 w-12 rounded bg-slate-600" />
          </div>
          <div className="grid grid-cols-3 gap-1">
            <div className="h-7 rounded border border-slate-700 bg-[#1e293b]" />
            <div className="col-span-2 h-7 rounded border border-blue-500/40 bg-blue-500/15" />
          </div>
        </div>
      ),
    },
    {
      id: 'system',
      title: 'System Default',
      subtitle: `Matches OS preference (currently ${resolved}).`,
      icon: Monitor,
      preview: (
        <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-slate-300 dark:border-slate-600">
          <div className="space-y-1 bg-slate-50 p-2">
            <span className="block h-2 w-8 rounded bg-blue-400" />
            <span className="block h-5 rounded border border-slate-200 bg-white" />
          </div>
          <div className="space-y-1 bg-[#0b1120] p-2">
            <span className="block h-2 w-8 rounded bg-violet-400" />
            <span className="block h-5 rounded border border-slate-700 bg-[#1e293b]" />
          </div>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-3" role="radiogroup" aria-label="Appearance theme">
        {cards.map((card) => {
          const Icon = card.icon
          const selected = mode === card.id
          return (
            <button
              key={card.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setMode(card.id)}
              className={`group rounded-2xl border p-4 text-left transition-all duration-200 hover:-translate-y-0.5 ${
                selected
                  ? 'border-blue-500 bg-blue-50/50 ring-2 ring-blue-500/20 dark:border-blue-400 dark:bg-blue-500/10'
                  : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/50 dark:hover:border-slate-600'
              }`}
            >
              {card.preview}
              <div className="mt-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {card.title}
                  </span>
                </div>
                {selected && (
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white">
                    <Check className="h-3 w-3" />
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{card.subtitle}</p>
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs dark:border-slate-700 dark:bg-slate-800/50">
        <div>
          <p className="font-semibold text-slate-800 dark:text-slate-100">Reduced Motion Preference</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            All 3D loops, particles, and CSS animations automatically pause when your OS requests reduced motion.
          </p>
        </div>
        <span className="rounded-full bg-white px-2.5 py-1 font-mono text-[10px] font-semibold text-slate-700 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700">
          OS: {reducedMotion ? 'reduce' : 'no-preference'}
        </span>
      </div>
    </div>
  )
}
