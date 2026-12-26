import { Network } from 'lucide-react'

interface BrandLogoProps {
  compact?: boolean
}

export function BrandLogo({ compact = false }: BrandLogoProps) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm ring-1 ring-blue-700/15">
        <Network className="h-5 w-5" strokeWidth={2} />
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="text-[15px] font-semibold tracking-tight text-slate-900">
            AgentHub <span className="text-violet-600">AI</span>
          </div>
          <div className="text-[11px] font-medium text-slate-500">Open Agentic Web</div>
        </div>
      )}
    </div>
  )
}
