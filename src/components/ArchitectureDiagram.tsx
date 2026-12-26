import {
  ArrowDown,
  ArrowRight,
  Compass,
  Cpu,
  Globe,
  GitBranch,
  Lock,
  ShieldCheck,
  Wrench,
} from 'lucide-react'

const LOCAL_TOOLS = [
  { name: 'website_get_hub_state', owner: 'task_coordinator', effect: 'read' },
  { name: 'website_register_agent', owner: 'task_coordinator', effect: 'asks first' },
  { name: 'website_search_registry', owner: 'discovery_agent', effect: 'read' },
  { name: 'website_get_network_details', owner: 'discovery_agent', effect: 'read' },
  { name: 'website_discover_network', owner: 'discovery_agent', effect: 'read' },
  { name: 'website_validate_spec', owner: 'validation_agent', effect: 'read' },
  { name: 'website_get_execution_summary', owner: 'validation_agent', effect: 'read' },
] as const

export function ArchitectureDiagram() {
  return (
    <div className="grid gap-5 lg:grid-cols-12">
      {/* Internal Browser-Local Architecture */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600 ring-1 ring-inset ring-blue-200/70">
              <Cpu className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Official Browser Runtime (Internal Delegation)
              </h3>
              <p className="font-mono text-[11px] text-slate-500">
                public/runtime/index.js · Apache 2.0 · Runs locally in visitor browser
              </p>
            </div>
          </div>
          <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-700 ring-1 ring-inset ring-blue-200/80">
            In-Origin Trust Zone
          </span>
        </div>

        {/* Front Agent */}
        <div className="mt-5 flex flex-col items-center">
          <div className="w-full max-w-sm rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-center">
            <div className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-blue-700">
              <GitBranch className="h-3.5 w-3.5" />
              task_coordinator (front_man)
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Interprets user intent, delegates to specialist agents, summarizes hub state, and triggers confirmed registry writes.
            </p>
          </div>

          <div className="flex w-full max-w-md items-center justify-around py-2 text-slate-400">
            <ArrowDown className="h-4 w-4" />
            <span className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
              Internal Agent Delegation
            </span>
            <ArrowDown className="h-4 w-4" />
          </div>

          {/* Specialists */}
          <div className="grid w-full gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-2">
                <Compass className="h-4 w-4 text-blue-600" />
                <span className="font-mono text-xs font-semibold text-slate-900">
                  discovery_agent
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Searches local catalog, inspects network metadata, and fetches public HTTPS manifests.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-violet-600" />
                <span className="font-mono text-xs font-semibold text-slate-900">
                  validation_agent
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Runs deterministic MVP Profile 0.3 checks and summarizes public execution metrics.
              </p>
            </div>
          </div>

          {/* 7 Website Tools */}
          <div className="mt-5 w-full rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <Wrench className="h-3.5 w-3.5 text-slate-600" />
                7 Registered Website Tools (public/site-actions.js)
              </span>
              <span className="font-mono text-[10px] text-slate-500">6 read · 1 asks first</span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {LOCAL_TOOLS.map((tool) => (
                <div
                  key={tool.name}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                >
                  <span className="truncate font-mono text-[11px] text-slate-800">
                    {tool.name}
                  </span>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 text-[9.5px] font-semibold uppercase ${
                      tool.effect === 'asks first'
                        ? 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200'
                        : 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200'
                    }`}
                  >
                    {tool.effect}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* External Discovery Boundary */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-dashed border-violet-300 bg-white p-5 shadow-xs sm:p-6 lg:col-span-4">
        <div>
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600 ring-1 ring-inset ring-violet-200/70">
              <Globe className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                External Agentic Networks
              </h3>
              <p className="text-[11px] text-slate-500">Cross-origin discovery boundary</p>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-violet-200 bg-violet-50/60 p-3.5 text-xs leading-relaxed text-violet-900">
            <div className="flex items-start gap-2">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-violet-600" />
              <span>
                <strong>Explicit Consent Required:</strong> External origins are never contacted silently. Peer manifests load fetch-and-run-locally in your browser only after approval.
              </span>
            </div>
          </div>

          <ol className="mt-4 space-y-2.5 text-xs text-slate-600">
            <li className="flex items-start gap-2">
              <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-500" />
              <span>Visitor initiates discovery or selects an external peer in Playground.</span>
            </li>
            <li className="flex items-start gap-2">
              <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-500" />
              <span>ConsentModal displays exact origin, network name, and shared request text.</span>
            </li>
            <li className="flex items-start gap-2">
              <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-500" />
              <span>Runtime fetches public <code className="font-mono text-[11px]">agent-manifest.json</code> and network JSON over HTTPS + CORS.</span>
            </li>
            <li className="flex items-start gap-2">
              <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-500" />
              <span>API keys, chat history, and private <code className="font-mono text-[11px]">sly_data</code> stay strictly inside your browser session.</span>
            </li>
          </ol>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-[10.5px] text-slate-600">
          <div className="font-sans text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
            Default Peer Policy
          </div>
          <div className="mt-1">peer_policy.mode: &quot;closed&quot;</div>
          <div>credentials: &quot;omit&quot;</div>
        </div>
      </div>
    </div>
  )
}
