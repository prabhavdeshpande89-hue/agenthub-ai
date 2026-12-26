import {
  Activity,
  ArrowRight,
  Compass,
  Cpu,
  Database,
  GitBranch,
  Globe,
  KeyRound,
  Menu,
  PlayCircle,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BrandLogo } from '../components/BrandLogo'
import { NetworkVisualization } from '../components/NetworkVisualization'
import { QuickAgentDrawer } from '../components/QuickAgentDrawer'

const FEATURES = [
  {
    icon: Compass,
    title: 'Agent Discovery & Registry',
    description:
      'Browse public Open Agentic Web manifests, inspect declared capabilities, and register new network URLs locally without a central gatekeeper.',
    accent: 'bg-blue-50 text-blue-600 ring-blue-100',
  },
  {
    icon: ShieldCheck,
    title: 'Specification Validator',
    description:
      'Audit agent-manifest.json and resolved network JSON files against MVP Profile 0.3 rules with clear error, warning, and CLI-only check notes.',
    accent: 'bg-violet-50 text-violet-600 ring-violet-100',
  },
  {
    icon: Cpu,
    title: 'Browser-Based Runtime',
    description:
      'Runs published declarative agent networks directly inside the visitor’s browser via the official runtime with no proprietary backend.',
    accent: 'bg-blue-50 text-blue-600 ring-blue-100',
  },
  {
    icon: GitBranch,
    title: 'Consent-Gated Collaboration',
    description:
      'Cross-origin peers load fetch-and-run-locally after explicit user consent. Private context (sly_data) stays deny-by-default across boundaries.',
    accent: 'bg-violet-50 text-violet-600 ring-violet-100',
  },
  {
    icon: KeyRound,
    title: 'Optional BYOK Inference',
    description:
      'Keep full control over your LLM provider, model, and API key. Site hosts never pay for visitor model calls and keys stay strictly router-scoped.',
    accent: 'bg-blue-50 text-blue-600 ring-blue-100',
  },
  {
    icon: Activity,
    title: 'Observable Activity Logs',
    description:
      'Inspect discovery fetches, validation results, and live runtime TraceBus execution spans with duration metrics and secret-safe metadata.',
    accent: 'bg-violet-50 text-violet-600 ring-violet-100',
  },
] as const

const STEPS = [
  {
    step: '01',
    icon: Database,
    title: 'Register or Discover',
    description:
      'Enter any public site or network URL following the §3.2 convention, or start from the curated catalog of Open Agentic Web examples.',
  },
  {
    step: '02',
    icon: ShieldCheck,
    title: 'Validate Against MVP 0.3',
    description:
      'Verify required manifest fields, agent references, private-context allow rules, JSON Schemas, and secret hygiene directly in the browser.',
  },
  {
    step: '03',
    icon: PlayCircle,
    title: 'Inspect & Collaborate',
    description:
      'Select agents in the Playground, review collaboration timelines, configure optional BYOK settings, and track activity logs transparently.',
  },
] as const

export function HomePage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label="AgentHub AI Home">
            <BrandLogo />
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex" aria-label="Primary navigation">
            <Link to="/discover" className="transition hover:text-slate-900">Discover</Link>
            <Link to="/registry" className="transition hover:text-slate-900">Registry</Link>
            <Link to="/validator" className="transition hover:text-slate-900">Validator</Link>
            <Link to="/docs" className="transition hover:text-slate-900">Docs</Link>
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            <Link
              to="/dashboard"
              className="rounded-xl px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
            >
              Dashboard
            </Link>
            <Link
              to="/playground"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-blue-700"
            >
              Launch Playground
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <button
            type="button"
            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 md:hidden"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col space-y-2 text-sm font-medium text-slate-700">
              <Link to="/discover" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-slate-100">Discover Agents</Link>
              <Link to="/registry" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-slate-100">Agent Registry</Link>
              <Link to="/validator" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-slate-100">Spec Validator</Link>
              <Link to="/dashboard" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-slate-100">Dashboard</Link>
              <Link to="/docs" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-slate-100">Documentation</Link>
              <Link
                to="/playground"
                onClick={() => setMobileMenuOpen(false)}
                className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-white hover:bg-blue-700"
              >
                Launch Playground
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="border-b border-slate-200/80 bg-slate-50/70">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-22 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-medium text-blue-700">
              <Globe className="h-3.5 w-3.5" />
              Open Agentic Web Challenge · MVP Profile 0.3
            </div>

            <h1 className="mt-6 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
              Discover. Connect.{' '}
              <span className="text-blue-600">Collaborate.</span>
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              AgentHub AI is an open-source, browser-based platform for discovering public agent
              networks, validating compliance with Cognizant&apos;s Open Agentic Web specification,
              and preparing transparent cross-origin collaboration — with zero required backend.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                to="/discover"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 sm:w-auto"
              >
                <Compass className="h-4 w-4" />
                Explore Agents
              </Link>
              <Link
                to="/playground"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 shadow-xs transition hover:border-slate-400 hover:bg-slate-50 sm:w-auto"
              >
                <PlayCircle className="h-4 w-4 text-violet-600" />
                Launch Playground
              </Link>
            </div>
          </div>

          <div className="mt-14">
            <NetworkVisualization />
          </div>
        </div>
      </section>

      {/* Core Features */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-violet-600">
            Platform Capabilities
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Everything needed to build on the Open Agentic Web
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
            Designed around standard web infrastructure — HTTPS, CORS, ES modules, JSON Schema, and MCP — without locking agents into closed platforms.
          </p>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, description, accent }) => (
            <div
              key={title}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm"
            >
              <div className={`flex h-11 w-11 items-center justify-center rounded-xl ring-1 ${accent}`}>
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="border-y border-slate-200/80 bg-slate-50/70">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-blue-600">
              How It Works
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              From public URL to interoperable agent network
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {STEPS.map(({ step, icon: Icon, title, description }) => (
              <div key={step} className="relative rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-xs font-semibold text-slate-400">STEP {step}</span>
                </div>
                <h3 className="mt-4 text-base font-semibold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Open Source Info */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xs sm:p-10 lg:flex lg:items-center lg:justify-between lg:gap-10">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-violet-600">
              Open Source &amp; Spec Aligned
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
              Built in the open for the Cognizant Open Agentic Web Challenge
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              AgentHub AI follows the official Minimum Viable Specification (MVP Profile 0.3) and prepares a clean adapter layer for Cognizant&apos;s browser runtime without modifying the reference repository. No backend server, tracking scripts, or hardcoded API keys.
            </p>
          </div>
          <div className="mt-6 flex flex-wrap gap-3 lg:mt-0 lg:shrink-0">
            <Link
              to="/docs"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 transition hover:bg-slate-50"
            >
              Read Documentation
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800"
            >
              Open Dashboard
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-slate-50">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <BrandLogo compact />
            <span>
              <strong className="font-semibold text-slate-700">AgentHub AI</strong> · Open Agent Discovery &amp; Collaboration Network
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <Link to="/discover" className="hover:text-slate-800">Discover</Link>
            <Link to="/validator" className="hover:text-slate-800">Validator</Link>
            <Link to="/docs" className="hover:text-slate-800">Docs</Link>
            <a
              href="https://github.com/cognizant-ai-labs/agentic-web"
              target="_blank"
              rel="noreferrer"
              className="hover:text-slate-800"
            >
              Official Spec Repo
            </a>
          </div>
        </div>
      </footer>

      <QuickAgentDrawer />
    </div>
  )
}
