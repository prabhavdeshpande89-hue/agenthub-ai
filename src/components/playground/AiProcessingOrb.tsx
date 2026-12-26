import type { OrbState } from '../../services/playgroundGraph'

const ORB_META: Record<
  OrbState,
  {
    label: string
    coreClass: string
    ringClass: string
    glowColor: string
    pulseClass: string
  }
> = {
  idle: {
    label: 'Idle',
    coreClass: 'from-blue-500 via-indigo-500 to-violet-500',
    ringClass: 'border-blue-400/35',
    glowColor: 'rgba(59, 130, 246, 0.25)',
    pulseClass: 'animate-orb-idle',
  },
  thinking: {
    label: 'Thinking',
    coreClass: 'from-blue-500 via-cyan-400 to-blue-600',
    ringClass: 'border-cyan-400/70',
    glowColor: 'rgba(59, 130, 246, 0.5)',
    pulseClass: 'animate-orb-active',
  },
  delegating: {
    label: 'Delegating',
    coreClass: 'from-teal-400 via-cyan-500 to-violet-500',
    ringClass: 'border-teal-400/75',
    glowColor: 'rgba(20, 184, 166, 0.5)',
    pulseClass: 'animate-orb-active',
  },
  tool: {
    label: 'Running Tool',
    coreClass: 'from-violet-500 via-fuchsia-500 to-blue-500',
    ringClass: 'border-violet-400/80',
    glowColor: 'rgba(139, 92, 246, 0.5)',
    pulseClass: 'animate-orb-active',
  },
  consent: {
    label: 'Awaiting Consent',
    coreClass: 'from-amber-400 via-orange-500 to-amber-500',
    ringClass: 'border-amber-400/80',
    glowColor: 'rgba(245, 158, 11, 0.45)',
    pulseClass: 'animate-orb-active',
  },
  completed: {
    label: 'Completed',
    coreClass: 'from-emerald-400 via-teal-500 to-emerald-600',
    ringClass: 'border-emerald-400/70',
    glowColor: 'rgba(16, 185, 129, 0.42)',
    pulseClass: 'animate-orb-idle',
  },
  error: {
    label: 'Error',
    coreClass: 'from-rose-500 via-red-500 to-rose-600',
    ringClass: 'border-rose-400/80',
    glowColor: 'rgba(244, 63, 94, 0.45)',
    pulseClass: 'animate-orb-idle',
  },
}

interface AiProcessingOrbProps {
  state: OrbState
  size?: 'sm' | 'md'
}

export function AiProcessingOrb({ state, size = 'md' }: AiProcessingOrbProps) {
  const cfg = ORB_META[state]
  const outer = size === 'sm' ? 'h-9 w-9' : 'h-11 w-11'
  const core = size === 'sm' ? 'h-5.5 w-5.5' : 'h-7 w-7'

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center ${outer}`}
      role="status"
      aria-label={`AI state: ${cfg.label}`}
      title={cfg.label}
    >
      {/* Subtle outer orbital ring + micro-particles */}
      <span
        aria-hidden="true"
        className={`absolute inset-0 rounded-full border border-dashed ${cfg.ringClass} ${
          state === 'thinking' || state === 'delegating' || state === 'tool'
            ? 'animate-orb-spin'
            : ''
        }`}
      >
        <span className="absolute -top-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-blue-400/90" />
        {(state === 'thinking' || state === 'delegating' || state === 'tool' || state === 'consent') && (
          <>
            <span className="absolute right-0 bottom-1 h-1 w-1 rounded-full bg-teal-400/90" />
            <span className="absolute -bottom-0.5 left-1.5 h-1 w-1 rounded-full bg-violet-400/90" />
          </>
        )}
      </span>
      {/* Glow halo */}
      <span
        aria-hidden="true"
        style={{ background: cfg.glowColor }}
        className={`absolute inset-1 rounded-full blur-md transition-colors duration-300 ${cfg.pulseClass}`}
      />
      {/* Core sphere */}
      <span
        aria-hidden="true"
        className={`relative block rounded-full bg-gradient-to-br shadow-inner transition-all duration-300 ${core} ${cfg.coreClass} ${cfg.pulseClass}`}
      >
        <span className="absolute top-1 left-1.5 h-1.5 w-1.5 rounded-full bg-white/75 blur-[0.5px]" />
      </span>
    </div>
  )
}
