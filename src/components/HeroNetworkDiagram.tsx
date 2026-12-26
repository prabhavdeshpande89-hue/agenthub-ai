/**
 * Animated SVG visualization of AgentHub AI's actual browser-hosted runtime graph.
 * Uses semantic CSS variables (--viz-*) for crisp Light & Dark theme parity and
 * respects prefers-reduced-motion via index.css.
 */
export function HeroNetworkDiagram() {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white/95 shadow-sm backdrop-blur-xs dark:border-[#334155] dark:bg-[#0F172A]/95">
      {/* Subtle window chrome */}
      <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-2.5 dark:border-[#334155]">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
          <span className="ml-2 font-mono text-[11px] text-slate-500 dark:text-[#94A3B8]">
            agenthub.network.json
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          MVP Profile 0.3
        </span>
      </div>

      <div className="topology-grid p-3 sm:p-5">
        <svg
          viewBox="0 0 640 310"
          className="h-auto w-full select-none"
          role="img"
          aria-label="Diagram of Task Coordinator delegating to Discovery Agent and Validation Agent, connected to 7 website tools and consent-gated external agent networks"
        >
          {/* Internal delegation dashed zone */}
          <rect
            x="22"
            y="22"
            width="416"
            height="266"
            rx="16"
            fill="none"
            stroke="var(--border-strong)"
            strokeWidth="1"
            strokeDasharray="4 4"
            opacity="0.7"
          />
          <text
            x="38"
            y="43"
            fill="var(--text-secondary)"
            fontSize="10"
            fontWeight="600"
            letterSpacing="0.06em"
          >
            OFFICIAL BROWSER RUNTIME · LOCAL ORIGIN
          </text>

          {/* Animated delegation connectors */}
          <path
            d="M 230 124 C 190 148, 150 156, 130 176"
            fill="none"
            stroke="var(--accent-primary)"
            strokeWidth="1.75"
            className="animate-agent-flow"
          />
          <path
            d="M 230 124 C 270 148, 310 156, 330 176"
            fill="none"
            stroke="var(--accent-secondary)"
            strokeWidth="1.75"
            className="animate-agent-flow"
          />
          {/* Tool connectors */}
          <line x1="130" y1="226" x2="130" y2="246" stroke="var(--viz-edge)" strokeWidth="1.5" />
          <line x1="330" y1="226" x2="330" y2="246" stroke="var(--viz-edge)" strokeWidth="1.5" />
          {/* External consent-gated connector */}
          <path
            d="M 326 94 L 468 94 C 482 94, 488 100, 488 112"
            fill="none"
            stroke="var(--accent-secondary)"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            className="animate-agent-flow"
          />
          <line
            x1="488"
            y1="176"
            x2="488"
            y2="206"
            stroke="var(--viz-edge)"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />

          {/* Subtle pulse behind coordinator */}
          <rect
            x="130"
            y="60"
            width="200"
            height="68"
            rx="16"
            fill="var(--accent-primary)"
            className="animate-agent-pulse"
          />

          {/* Front Agent: Task Coordinator */}
          <g>
            <rect
              x="134"
              y="64"
              width="192"
              height="60"
              rx="14"
              fill="var(--accent-primary)"
            />
            <text x="230" y="90" textAnchor="middle" fill="#ffffff" fontSize="13" fontWeight="600">
              task_coordinator
            </text>
            <text x="230" y="109" textAnchor="middle" fill="#dbeafe" fontSize="10.5">
              Front Agent · 2 direct tools
            </text>
          </g>

          {/* Discovery Agent */}
          <g>
            <rect
              x="46"
              y="176"
              width="168"
              height="52"
              rx="12"
              fill="var(--viz-node-blue-bg)"
              stroke="var(--viz-node-blue-stroke)"
              strokeWidth="1.5"
            />
            <text x="130" y="199" textAnchor="middle" fill="var(--viz-node-text)" fontSize="12" fontWeight="600">
              discovery_agent
            </text>
            <text x="130" y="216" textAnchor="middle" fill="var(--viz-node-sub)" fontSize="10">
              Search · Details · Fetch
            </text>
          </g>

          {/* Validation Agent */}
          <g>
            <rect
              x="246"
              y="176"
              width="168"
              height="52"
              rx="12"
              fill="var(--viz-node-violet-bg)"
              stroke="var(--viz-node-violet-stroke)"
              strokeWidth="1.5"
            />
            <text x="330" y="199" textAnchor="middle" fill="var(--viz-node-text)" fontSize="12" fontWeight="600">
              validation_agent
            </text>
            <text x="330" y="216" textAnchor="middle" fill="var(--viz-node-sub)" fontSize="10">
              MVP 0.3 Checks · Summary
            </text>
          </g>

          {/* Tools badges */}
          <g>
            <rect
              x="46"
              y="246"
              width="168"
              height="26"
              rx="8"
              fill="var(--viz-node-slate-bg)"
              stroke="var(--border-default)"
              strokeWidth="1"
            />
            <text x="130" y="263" textAnchor="middle" fill="var(--text-secondary)" fontSize="10" fontFamily="monospace">
              3 read-only tools
            </text>
          </g>
          <g>
            <rect
              x="246"
              y="246"
              width="168"
              height="26"
              rx="8"
              fill="var(--viz-node-slate-bg)"
              stroke="var(--border-default)"
              strokeWidth="1"
            />
            <text x="330" y="263" textAnchor="middle" fill="var(--text-secondary)" fontSize="10" fontFamily="monospace">
              2 read-only tools
            </text>
          </g>

          {/* Consent Gate node */}
          <g>
            <rect
              x="456"
              y="112"
              width="164"
              height="64"
              rx="12"
              fill="var(--viz-node-slate-bg)"
              stroke="var(--viz-node-violet-stroke)"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <text x="538" y="136" textAnchor="middle" fill="var(--accent-secondary)" fontSize="10" fontWeight="700" letterSpacing="0.04em">
              CONSENT GATE
            </text>
            <text x="538" y="153" textAnchor="middle" fill="var(--viz-node-text)" fontSize="11.5" fontWeight="600">
              User Approval
            </text>
            <text x="538" y="167" textAnchor="middle" fill="var(--viz-node-sub)" fontSize="9.5">
              API keys never shared
            </text>
          </g>

          {/* External Networks */}
          <g>
            <rect
              x="456"
              y="206"
              width="164"
              height="66"
              rx="12"
              fill="var(--viz-node-slate-bg)"
              stroke="var(--border-strong)"
              strokeWidth="1.25"
            />
            <text x="538" y="230" textAnchor="middle" fill="var(--viz-node-text)" fontSize="11.5" fontWeight="600">
              External Networks
            </text>
            <text x="538" y="246" textAnchor="middle" fill="var(--viz-node-sub)" fontSize="9.5" fontFamily="monospace">
              agent-manifest.json
            </text>
            <text x="538" y="260" textAnchor="middle" fill="var(--viz-node-sub)" fontSize="9.5">
              HTTPS GET · CORS
            </text>
          </g>
        </svg>
      </div>
    </div>
  )
}
