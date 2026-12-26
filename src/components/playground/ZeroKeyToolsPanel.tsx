import {
  Activity,
  ChevronDown,
  ChevronUp,
  Database,
  FileSearch,
  Globe,
  Loader2,
  Play,
  PlusCircle,
  Search,
  ShieldAlert,
  ShieldCheck,
  Wrench,
} from 'lucide-react'
import { useState } from 'react'
import { InteractiveJsonViewer } from './InteractiveJsonViewer'

interface ZeroKeyToolsPanelProps {
  busy: boolean
  onRun: (actionName: string, args: Record<string, unknown>, label: string) => Promise<void>
  lastToolResult: { tool: string; ok: boolean; data: unknown; durationMs?: number } | null
}

interface ToolCardMeta {
  id:
    | 'get_hub_state'
    | 'get_execution_summary'
    | 'search_registry'
    | 'get_network_details'
    | 'discover_network'
    | 'validate_spec'
    | 'register_agent'
  title: string
  description: string
  effect: 'read' | 'irreversible'
  icon: typeof Database
  colorClass: string
}

const TOOLS: ToolCardMeta[] = [
  {
    id: 'get_hub_state',
    title: 'Hub State',
    description: 'Inspect catalog counts and platform capabilities.',
    effect: 'read',
    icon: Database,
    colorClass: 'text-blue-600 bg-blue-50 dark:bg-blue-500/15 dark:text-blue-400',
  },
  {
    id: 'get_execution_summary',
    title: 'Execution Summary',
    description: 'Read non-sensitive activity log totals and statuses.',
    effect: 'read',
    icon: Activity,
    colorClass: 'text-violet-600 bg-violet-50 dark:bg-violet-500/15 dark:text-violet-400',
  },
  {
    id: 'search_registry',
    title: 'Search Registry',
    description: 'Filter registered agents by keyword or capability.',
    effect: 'read',
    icon: Search,
    colorClass: 'text-teal-600 bg-teal-50 dark:bg-teal-500/15 dark:text-teal-400',
  },
  {
    id: 'get_network_details',
    title: 'Network Details',
    description: 'Look up stored metadata by id, network, or name.',
    effect: 'read',
    icon: FileSearch,
    colorClass: 'text-cyan-600 bg-cyan-50 dark:bg-cyan-500/15 dark:text-cyan-400',
  },
  {
    id: 'discover_network',
    title: 'Discover Network',
    description: 'Fetch public agent-manifest.json from an HTTPS URL.',
    effect: 'read',
    icon: Globe,
    colorClass: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-500/15 dark:text-emerald-400',
  },
  {
    id: 'validate_spec',
    title: 'Validate Spec',
    description: 'Audit a public URL or raw JSON/HOCON text (MVP 0.3).',
    effect: 'read',
    icon: ShieldCheck,
    colorClass: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-500/15 dark:text-indigo-400',
  },
  {
    id: 'register_agent',
    title: 'Register Agent',
    description: 'Add a public network URL to your local registry.',
    effect: 'irreversible',
    icon: PlusCircle,
    colorClass: 'text-amber-600 bg-amber-50 dark:bg-amber-500/15 dark:text-amber-400',
  },
]

export function ZeroKeyToolsPanel({ busy, onRun, lastToolResult }: ZeroKeyToolsPanelProps) {
  const [open, setOpen] = useState(true)
  const [expandedTool, setExpandedTool] = useState<ToolCardMeta['id'] | null>(null)
  const [query, setQuery] = useState('')
  const [identifier, setIdentifier] = useState('')
  const [urlInput, setUrlInput] = useState('')
  const [specText, setSpecText] = useState('')
  const [runningId, setRunningId] = useState<string | null>(null)

  const trigger = async (toolId: string, args: Record<string, unknown>, label: string) => {
    setRunningId(toolId)
    try {
      await onRun(toolId, args, label)
    } finally {
      setRunningId(null)
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400">
            <Wrench className="h-3.5 w-3.5" />
          </div>
          <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Zero-Key Developer Tools
          </span>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30">
            7 real website_* tools · No LLM key needed
          </span>
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 text-slate-400" />
        ) : (
          <ChevronDown className="h-4 w-4 text-slate-400" />
        )}
      </button>

      {open && (
        <div className="border-t border-slate-100 p-4 dark:border-slate-700/70">
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {TOOLS.map((tool) => {
              const Icon = tool.icon
              const isExpanded = expandedTool === tool.id
              const isRunning = runningId === tool.id
              const isInstant = tool.id === 'get_hub_state' || tool.id === 'get_execution_summary'

              return (
                <div
                  key={tool.id}
                  className={`group rounded-xl border p-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm ${
                    tool.effect === 'irreversible'
                      ? 'border-amber-200/80 bg-amber-50/40 dark:border-amber-500/30 dark:bg-amber-950/20'
                      : isExpanded
                        ? 'border-blue-300 bg-blue-50/50 dark:border-blue-500/50 dark:bg-blue-950/20'
                        : 'border-slate-200 bg-slate-50/60 dark:border-slate-700 dark:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <span className={`inline-flex h-7 w-7 items-center justify-center rounded-lg ${tool.colorClass}`}>
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    {tool.effect === 'irreversible' && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                        <ShieldAlert className="h-2.5 w-2.5" />
                        Asks First
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {tool.title}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-slate-500 dark:text-slate-400">
                    {tool.description}
                  </p>

                  <div className="mt-2.5">
                    {isInstant ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void trigger(tool.id, {}, `${tool.id}()`)}
                        className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[10px] font-semibold text-white transition hover:bg-blue-600 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
                      >
                        {isRunning ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Play className="h-2.5 w-2.5" />
                        )}
                        Run
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setExpandedTool(isExpanded ? null : tool.id)}
                        className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-600 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-blue-500"
                      >
                        {isExpanded ? 'Hide Form' : 'Configure'}
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Expandable parameter form */}
          {expandedTool && (
            <div className="mt-3 animate-msg-in rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/60">
              {expandedTool === 'search_registry' && (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Keyword, capability, or tag (optional)…"
                    className="flex-1 min-w-[200px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void trigger('search_registry', { query }, `search_registry("${query}")`)
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {runningId === 'search_registry' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Run search_registry
                  </button>
                </div>
              )}

              {expandedTool === 'get_network_details' && (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Agent id, networkName (e.g. agenthub), or exact name…"
                    className="flex-1 min-w-[220px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    disabled={busy || !identifier.trim()}
                    onClick={() =>
                      void trigger(
                        'get_network_details',
                        { identifier: identifier.trim() },
                        `get_network_details("${identifier.trim()}")`,
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {runningId === 'get_network_details' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Inspect Details
                  </button>
                </div>
              )}

              {(expandedTool === 'discover_network' || expandedTool === 'register_agent') && (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://peer.example/network"
                    className="flex-1 min-w-[220px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    disabled={busy || !urlInput.trim()}
                    onClick={() =>
                      void trigger(
                        expandedTool,
                        { url: urlInput.trim() },
                        `${expandedTool}("${urlInput.trim()}")`,
                      )
                    }
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50 ${
                      expandedTool === 'register_agent'
                        ? 'bg-amber-600 hover:bg-amber-700'
                        : 'bg-blue-600 hover:bg-blue-700'
                    }`}
                  >
                    {runningId === expandedTool && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {expandedTool === 'register_agent' ? 'Register (Asks First)' : 'Discover URL'}
                  </button>
                </div>
              )}

              {expandedTool === 'validate_spec' && (
                <div className="space-y-2">
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="Public HTTPS URL (or paste raw JSON/HOCON below)…"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                  <textarea
                    rows={3}
                    value={specText}
                    onChange={(e) => setSpecText(e.target.value)}
                    placeholder='Optional raw JSON/HOCON, e.g. { "tools": [...] }'
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    disabled={busy || (!urlInput.trim() && !specText.trim())}
                    onClick={() => {
                      const args = specText.trim()
                        ? { specText: specText.trim() }
                        : { url: urlInput.trim() }
                      void trigger(
                        'validate_spec',
                        args,
                        specText.trim() ? 'validate_spec(raw text)' : `validate_spec("${urlInput.trim()}")`,
                      )
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {runningId === 'validate_spec' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Run validate_spec
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Latest JSON tool result preview */}
          {lastToolResult && (
            <div className="mt-3 animate-msg-in">
              <InteractiveJsonViewer
                data={lastToolResult.data}
                title={`website_${lastToolResult.tool} · ${lastToolResult.ok ? 'OK' : 'Refused'}${
                  lastToolResult.durationMs !== undefined ? ` · ${lastToolResult.durationMs}ms` : ''
                }`}
                defaultExpandedDepth={2}
                maxHeightClass="max-h-56"
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
