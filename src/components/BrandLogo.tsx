import { Network } from 'lucide-react'

interface BrandLogoProps {
  compact?: boolean
}

export function BrandLogo({ compact = false }: BrandLogoProps) {
  return (
    <div className="inline-flex min-w-0 items-center gap-2.5 select-none">
      <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs ring-1 ring-inset ring-blue-700/20 dark:bg-[#3B82F6] dark:ring-white/15">
        <Network className="h-[17px] w-[17px]" strokeWidth={2} />
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="flex items-center gap-1.5 text-[14px] font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
            <span className="truncate">AgentHub</span>
            <span className="rounded bg-violet-50 px-1 py-px text-[10px] font-semibold text-violet-700 ring-1 ring-inset ring-violet-200/80 dark:bg-[#8B5CF6]/20 dark:text-violet-300 dark:ring-[#8B5CF6]/35">
              AI
            </span>
          </div>
          <div className="truncate text-[10.5px] font-medium text-slate-500 dark:text-[#94A3B8]">
            Open Agentic Web
          </div>
        </div>
      )}
    </div>
  )
}
