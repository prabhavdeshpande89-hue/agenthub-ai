import {
  BookOpen,
  Box,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  GitBranch,
  Globe,
  Info,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { DocsArchitecture2D } from '../components/docs/DocsArchitecture2D'
import type { DocArchNodeInfo } from '../components/docs/DocsArchitecture3D'
import { DocsCodeBlock } from '../components/docs/DocsCodeBlock'
import { DocsSearchModal } from '../components/docs/DocsSearchModal'
import { WorkflowStepper } from '../components/docs/WorkflowStepper'
import {
  CODE_EXAMPLES,
  DOC_SECTIONS,
  GETTING_STARTED_STEPS,
  LOCAL_AGENTS,
  OFFICIAL_REFERENCES,
  TROUBLESHOOTING_FAQS,
  WEBSITE_TOOLS,
} from '../data/docsData'

const DocsArchitecture3D = lazy(() => import('../components/docs/DocsArchitecture3D'))

const GROUPS: Array<'Overview' | 'Architecture' | 'Reference' | 'Guides'> = [
  'Overview',
  'Architecture',
  'Reference',
  'Guides',
]

export function DocsPage() {
  const [activeId, setActiveId] = useState<string>('introduction')
  const [searchOpen, setSearchOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    Overview: true,
    Architecture: true,
    Reference: true,
    Guides: true,
  })
  const [archMode, setArchMode] = useState<'3d' | '2d'>('3d')
  const [webglFailed, setWebglFailed] = useState(false)
  const [resetSignal, setResetSignal] = useState(0)
  const [archFullscreen, setArchFullscreen] = useState(false)
  const [selectedArchNode, setSelectedArchNode] = useState<DocArchNodeInfo | null>(null)
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const [scrollPct, setScrollPct] = useState(0)

  // Ctrl+K / Cmd+K shortcut for docs search + Escape for fullscreen
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((prev) => !prev)
      } else if (e.key === 'Escape' && archFullscreen) {
        setArchFullscreen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [archFullscreen])

  // Real scroll progress bar + active heading observer
  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement
      const max = doc.scrollHeight - window.innerHeight
      setScrollPct(max > 0 ? Math.min(100, Math.round((window.scrollY / max) * 100)) : 0)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id)
        }
      },
      { rootMargin: '-18% 0px -65% 0px', threshold: 0.05 },
    )
    DOC_SECTIONS.forEach((sec) => {
      const el = document.getElementById(sec.id)
      if (el) io.observe(el)
    })

    return () => {
      window.removeEventListener('scroll', onScroll)
      io.disconnect()
    }
  }, [])

  const scrollToSection = (id: string) => {
    setActiveId(id)
    setMobileNavOpen(false)
    const el = document.getElementById(id)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const show3D = archMode === '3d' && !webglFailed

  const groupedSections = useMemo(
    () => GROUPS.map((g) => ({ group: g, items: DOC_SECTIONS.filter((s) => s.group === g) })),
    [],
  )

  return (
    <div className="space-y-6">
      {/* Scroll progress indicator */}
      <div className="fixed top-0 right-0 left-0 z-40 h-0.5 bg-transparent pointer-events-none">
        <div
          className="h-full bg-gradient-to-r from-blue-500 via-cyan-400 to-violet-500 transition-[width] duration-150"
          style={{ width: `${scrollPct}%` }}
        />
      </div>

      {/* 1. Premium Documentation Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-white via-blue-50/45 to-violet-50/55 p-6 shadow-xs dark:border-slate-700/80 dark:from-[#0f172a] dark:via-[#111d38] dark:to-[#1d1838]">
        <div aria-hidden="true" className="validator-grid-bg pointer-events-none absolute inset-0 opacity-65" />
        <div className="relative grid items-center gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-white/85 px-3 py-0.5 font-mono text-[11px] font-semibold text-blue-700 dark:border-blue-500/35 dark:bg-slate-900/70 dark:text-sky-300">
                <BookOpen className="h-3 w-3" />
                MVP Profile 0.3
              </span>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Open Agentic Web developer documentation
              </span>
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              AgentHub AI Documentation
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Complete technical reference for AgentHub AI’s 3-agent architecture, 7 website tools, official browser runtime integration, BYOK routing, security guardrails, and Stage 1 conformance testing.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => scrollToSection('getting-started')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
              >
                Getting Started
              </button>
              <Link
                to="/playground"
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-violet-600 dark:hover:bg-violet-500"
              >
                <Play className="h-3.5 w-3.5" />
                Launch Playground
              </Link>
              <Link
                to="/agenthub"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-white dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200"
              >
                <Globe className="h-3.5 w-3.5" />
                /agenthub
              </Link>
              <a
                href="https://github.com/cognizant-ai-labs/agentic-web"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-white dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200"
              >
                <GitBranch className="h-3.5 w-3.5" />
                Reference Repo
              </a>
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-xs text-slate-500 shadow-xs hover:border-blue-300 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-300"
              >
                <Search className="h-3.5 w-3.5" />
                <span>Search docs</span>
                <kbd className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  Ctrl K
                </kbd>
              </button>
            </div>
          </div>

          {/* Interactive compact 3D preview right inside the hero */}
          <div className="relative h-56 overflow-hidden rounded-2xl border border-slate-200/80 bg-white/75 backdrop-blur lg:col-span-5 dark:border-slate-700/80 dark:bg-[#0b1120]/80">
            {show3D ? (
              <Suspense
                fallback={
                  <div className="flex h-full items-center justify-center gap-2 text-xs text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading 3D diagram…
                  </div>
                }
              >
                <DocsArchitecture3D
                  onSelectNode={setSelectedArchNode}
                  onWebGLError={() => setWebglFailed(true)}
                  resetSignal={resetSignal}
                />
              </Suspense>
            ) : (
              <DocsArchitecture2D />
            )}
            <span className="pointer-events-none absolute top-2.5 left-3 rounded-full bg-white/85 px-2 py-0.5 font-mono text-[9px] font-semibold text-slate-600 dark:bg-slate-900/80 dark:text-slate-300">
              Drag to orbit · Click nodes
            </span>
          </div>
        </div>
      </section>

      {/* Mobile Docs Navigation Toggle */}
      <div className="flex items-center justify-between gap-2 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileNavOpen((o) => !o)}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <BookOpen className="h-3.5 w-3.5" />
          {mobileNavOpen ? 'Hide Sections' : 'Browse Sections'}
        </button>
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <Search className="h-3.5 w-3.5" />
          Search
        </button>
      </div>

      {/* 2. Three-Column Documentation Layout */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Left Navigation Panel */}
        <aside
          className={`${
            mobileNavOpen ? 'block' : 'hidden'
          } rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs lg:sticky lg:top-20 lg:col-span-3 lg:block xl:col-span-2 dark:border-slate-700/80 dark:bg-[#1e293b]`}
        >
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="mb-3 flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-500 hover:border-blue-300 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-400"
          >
            <span className="inline-flex items-center gap-1.5">
              <Search className="h-3 w-3" />
              Quick search…
            </span>
            <kbd className="font-mono text-[9px]">⌘K</kbd>
          </button>

          <nav aria-label="Documentation sections" className="space-y-3">
            {groupedSections.map(({ group, items }) => {
              const isOpen = openGroups[group]
              return (
                <div key={group}>
                  <button
                    type="button"
                    onClick={() => setOpenGroups((p) => ({ ...p, [group]: !p[group] }))}
                    className="flex w-full items-center justify-between px-1.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <span>{group}</span>
                    {isOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                  </button>
                  {isOpen && (
                    <ul className="mt-1 space-y-0.5">
                      {items.map((item) => {
                        const active = activeId === item.id
                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              onClick={() => scrollToSection(item.id)}
                              className={`w-full rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                                active
                                  ? 'bg-blue-50 font-semibold text-blue-700 dark:bg-blue-500/15 dark:text-sky-300'
                                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                              }`}
                            >
                              {item.title}
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>
              )
            })}
          </nav>
        </aside>

        {/* Center Main Documentation Content */}
        <main className="space-y-8 lg:col-span-9 xl:col-span-8">
          {/* Introduction */}
          <section id="introduction" className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Introduction</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              <strong>AgentHub AI</strong> is an open-source, browser-based platform built for the Cognizant Open Agentic Web Challenge. It reuses the official patched nsdeploy runtime (<code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-xs dark:bg-slate-800">/runtime/index.js</code>, Apache 2.0) to discover public agent networks, audit structural MVP Profile 0.3 compliance, run deterministic zero-key tools, and execute optional BYOK multi-agent turns — with zero proprietary backend server.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                { label: 'Local Agents', value: '3', note: 'task_coordinator, discovery, validation' },
                { label: 'Website Tools', value: '7', note: '6 read-only · 1 irreversible' },
                { label: 'Spec Baseline', value: 'MVP 0.3', note: 'Zero-key & BYOK modes' },
              ].map((s) => (
                <div key={s.label} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-800/50">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{s.label}</p>
                  <p className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white">{s.value}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{s.note}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Getting Started */}
          <section id="getting-started" className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Getting Started</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Nine quick steps from opening AgentHub AI to inspecting live multi-agent traces.
            </p>
            <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {GETTING_STARTED_STEPS.map((step, i) => (
                <li
                  key={step.title}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 transition hover:-translate-y-0.5 hover:border-blue-300 dark:border-slate-700 dark:bg-slate-800/45"
                >
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-violet-600 font-mono text-[11px] font-bold text-white">
                    {i + 1}
                  </span>
                  <p className="mt-2 text-xs font-semibold text-slate-900 dark:text-slate-100">{step.title}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">{step.desc}</p>
                </li>
              ))}
            </ol>
          </section>

          {/* Interactive 3D/2D Architecture */}
          <section
            id="architecture"
            className={`scroll-mt-24 ${
              archFullscreen
                ? 'fixed inset-4 z-50 flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-700 dark:bg-[#0f172a]'
                : 'rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">System Architecture</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Solid edges represent internal delegation; amber dashed edges represent consent-gated external peers.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => { setWebglFailed(false); setArchMode('3d') }}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold ${
                      show3D ? 'bg-white text-blue-600 shadow-xs dark:bg-slate-700 dark:text-sky-300' : 'text-slate-500'
                    }`}
                  >
                    <Box className="h-3 w-3" /> 3D
                  </button>
                  <button
                    type="button"
                    onClick={() => setArchMode('2d')}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold ${
                      !show3D ? 'bg-white text-blue-600 shadow-xs dark:bg-slate-700 dark:text-sky-300' : 'text-slate-500'
                    }`}
                  >
                    <Layers className="h-3 w-3" /> 2D
                  </button>
                </div>
                {show3D && (
                  <button
                    type="button"
                    onClick={() => setResetSignal((s) => s + 1)}
                    aria-label="Reset camera"
                    className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setArchFullscreen((f) => !f)}
                  aria-label={archFullscreen ? 'Exit fullscreen' : 'Fullscreen diagram'}
                  className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  {archFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <div className={`relative mt-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-50/70 dark:border-slate-700 dark:bg-[#0b1120] ${archFullscreen ? 'flex-1 min-h-0' : 'h-[360px]'}`}>
              {show3D ? (
                <Suspense fallback={<div className="flex h-full items-center justify-center text-xs text-slate-500">Loading 3D scene…</div>}>
                  <DocsArchitecture3D
                    onSelectNode={setSelectedArchNode}
                    onWebGLError={() => setWebglFailed(true)}
                    resetSignal={resetSignal}
                  />
                </Suspense>
              ) : (
                <DocsArchitecture2D />
              )}

              {selectedArchNode && (
                <div className="animate-msg-in absolute right-3 bottom-3 left-3 max-w-sm rounded-xl border border-slate-200 bg-white/95 p-3 text-xs shadow-lg backdrop-blur sm:left-auto dark:border-slate-700 dark:bg-slate-900/95">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      {selectedArchNode.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedArchNode(null)}
                      aria-label="Close component details"
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="text-[10px] font-medium text-slate-400">{selectedArchNode.subtitle}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                    {selectedArchNode.detail}
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Animated Educational Workflows */}
          <section id="workflows" className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Interactive Workflows</h2>
            <p className="mt-1 mb-4 text-xs text-slate-500 dark:text-slate-400">
              Step through all eight platform workflows interactively.
            </p>
            <WorkflowStepper />
          </section>

          {/* Local Agents Reference */}
          <section id="agents" className="scroll-mt-24 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Local Agents (3)</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Extracted directly from <code className="font-mono">public/agenthub.network.json</code>.
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {LOCAL_AGENTS.map((agent) => (
                <article
                  key={agent.name}
                  className="rounded-2xl border border-slate-200 border-t-4 bg-white p-4 shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]"
                  style={{ borderTopColor: agent.accent }}
                >
                  <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                    {agent.name}
                  </span>
                  <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">{agent.role}</p>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {agent.description}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1">
                    {agent.capabilities.map((cap) => (
                      <span key={cap} className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {cap}
                      </span>
                    ))}
                  </div>
                  <div className="mt-3 border-t border-slate-100 pt-2.5 text-[10px] dark:border-slate-700">
                    <p className="font-semibold uppercase text-slate-400">Tools &amp; Delegates</p>
                    <p className="mt-1 font-mono text-slate-700 dark:text-slate-300">
                      {agent.tools.join(', ')}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Website Tools Reference */}
          <section id="tools" className="scroll-mt-24 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Website Tool Reference (7)</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Exact parameter schemas and effects registered in <code className="font-mono">public/site-actions.js</code>.
              </p>
            </div>
            <div className="space-y-4">
              {WEBSITE_TOOLS.map((tool) => (
                <article
                  key={tool.name}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Wrench className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                      <h3 className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                        {tool.name}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        owner: {tool.owner}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          tool.effect === 'irreversible'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                            : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                        }`}
                      >
                        {tool.effect}
                      </span>
                    </div>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {tool.description}
                  </p>

                  {tool.params.length > 0 && (
                    <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                      <table className="w-full text-left text-[11px]">
                        <thead className="bg-slate-50 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                          <tr>
                            <th className="px-3 py-1.5 font-semibold">Parameter</th>
                            <th className="px-3 py-1.5 font-semibold">Type</th>
                            <th className="px-3 py-1.5 font-semibold">Required</th>
                            <th className="px-3 py-1.5 font-semibold">Description</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                          {tool.params.map((p) => (
                            <tr key={p.name}>
                              <td className="px-3 py-1.5 font-mono font-semibold text-blue-700 dark:text-sky-300">{p.name}</td>
                              <td className="px-3 py-1.5 font-mono text-slate-600 dark:text-slate-300">{p.type}</td>
                              <td className="px-3 py-1.5">{p.required ? 'Yes' : 'No'}</td>
                              <td className="px-3 py-1.5 text-slate-600 dark:text-slate-300">{p.desc}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div className="mt-3 grid gap-2 text-[11px] sm:grid-cols-2">
                    <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-800/50">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">Output:</span>{' '}
                      <code className="font-mono text-[10px] text-slate-600 dark:text-slate-300">{tool.outputSummary}</code>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-800/50">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">Example args:</span>{' '}
                      <code className="font-mono text-[10px] text-slate-600 dark:text-slate-300">{tool.example}</code>
                    </div>
                  </div>
                  <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <strong>Consent:</strong> {tool.consent} &nbsp;·&nbsp; <strong>Errors:</strong> {tool.errors.join('; ')}
                  </p>
                </article>
              ))}
            </div>
          </section>

          {/* Code Examples */}
          <section id="code-examples" className="scroll-mt-24 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Developer Code Examples</h2>
            <DocsCodeBlock title="agent-manifest.json" language="json" code={CODE_EXAMPLES.manifest} collapsible />
            <DocsCodeBlock title="agenthub.network.json (excerpt)" language="json" code={CODE_EXAMPLES.network} collapsible />
            <DocsCodeBlock title="site-actions.js tool registration" language="js" code={CODE_EXAMPLES.toolDef} collapsible defaultExpanded={false} />
            <DocsCodeBlock title="Discovery resolution (§3.2)" language="bash" code={CODE_EXAMPLES.discovery} />
            <DocsCodeBlock title="BYOK configuration shape (placeholder key)" language="json" code={CODE_EXAMPLES.byokConfig} />
            <DocsCodeBlock title="Official conformance checker CLI" language="bash" code={CODE_EXAMPLES.conformance} />
          </section>

          {/* Security & Conformance */}
          <section id="security" className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Security &amp; Conformance</h2>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/25 dark:text-emerald-200">
                <p className="flex items-center gap-1.5 font-semibold"><CheckCircle2 className="h-4 w-4" /> Verified Stage 1 / Scripted Stage 2</p>
                <p className="mt-1 leading-relaxed">
                  Previously verified with <code className="font-mono">check_site.mjs --local-site --scripted-only</code>: M1–M5, N1–N12, F1, R1, P1, P3, P5, and P6 PASS (localhost warnings S1/S2 expected in dev).
                </p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/25 dark:text-amber-200">
                <p className="flex items-center gap-1.5 font-semibold"><Info className="h-4 w-4" /> Live Model Acceptance Untested</p>
                <p className="mt-1 leading-relaxed">
                  Real Otari model acceptance (<code className="font-mono">P2 page.model</code>) was skipped under <code className="font-mono">--scripted-only</code> and requires manual verification with a live API key.
                </p>
              </div>
            </div>
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50/60 p-3.5 text-xs text-blue-900 dark:border-blue-500/30 dark:bg-blue-950/25 dark:text-blue-200">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
              <span>
                Browser structural validation never proves trustworthiness or resistance to prompt injection. Keys stay in memory by default, explicit consent gates external peers and <code className="font-mono">website_register_agent</code>, and <code className="font-mono">sly_data</code> is denied by default across origins.
              </span>
            </div>
          </section>

          {/* Troubleshooting & FAQ */}
          <section id="troubleshooting" className="scroll-mt-24 space-y-3">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Troubleshooting &amp; FAQ</h2>
            <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:divide-slate-700 dark:border-slate-700/80 dark:bg-[#1e293b]">
              {TROUBLESHOOTING_FAQS.map((item, idx) => {
                const open = openFaq === idx
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(open ? null : idx)}
                      aria-expanded={open}
                      className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left text-xs font-semibold text-slate-900 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800/50"
                    >
                      <span>{item.q}</span>
                      {open ? <ChevronDown className="h-4 w-4 shrink-0 text-blue-500" /> : <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />}
                    </button>
                    {open && (
                      <div className="animate-msg-in border-t border-slate-100 bg-slate-50/70 px-5 py-3 text-xs leading-relaxed text-slate-600 dark:border-slate-700/60 dark:bg-slate-900/40 dark:text-slate-300">
                        {item.a}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </section>

          {/* Official References */}
          <section id="references" className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Official References</h2>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {OFFICIAL_REFERENCES.map((link) => (
                <a
                  key={link.url}
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="group flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 transition hover:border-blue-300 hover:bg-blue-50/50 dark:border-slate-700 dark:bg-slate-800/45 dark:hover:border-blue-500/40"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-900 group-hover:text-blue-700 dark:text-slate-100 dark:group-hover:text-sky-300">
                      {link.title}
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                      {link.description}
                    </p>
                  </div>
                  <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-blue-600" />
                </a>
              ))}
            </div>
          </section>
        </main>

        {/* Right Panel: On This Page */}
        <aside className="hidden xl:sticky xl:top-20 xl:col-span-2 xl:block">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              On This Page
            </p>
            <ul className="mt-2.5 space-y-1 border-l border-slate-200 pl-3 dark:border-slate-700">
              {DOC_SECTIONS.map((sec) => {
                const active = activeId === sec.id
                return (
                  <li key={sec.id}>
                    <button
                      type="button"
                      onClick={() => scrollToSection(sec.id)}
                      className={`block text-left text-[11px] leading-snug transition ${
                        active
                          ? 'font-semibold text-blue-600 dark:text-sky-400'
                          : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      {sec.title}
                    </button>
                  </li>
                )
              })}
            </ul>
            <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-700">
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>Reading progress</span>
                <span className="font-mono">{scrollPct}%</span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500 transition-[width] duration-150"
                  style={{ width: `${scrollPct}%` }}
                />
              </div>
            </div>
          </div>
        </aside>
      </div>

      <DocsSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigate={scrollToSection}
      />
    </div>
  )
}
