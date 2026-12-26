import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Compass,
  Database,
  GitBranch,
  Info,
  KeyRound,
  Lock,
  Menu,
  PlayCircle,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArchitectureDiagram } from '../components/ArchitectureDiagram'
import { BrandLogo } from '../components/BrandLogo'
import { HeroNetworkDiagram } from '../components/HeroNetworkDiagram'
import { QuickAgentDrawer } from '../components/QuickAgentDrawer'
import { ThemeToggle } from '../components/ThemeToggle'

const HIGHLIGHTS = [
  {
    value: '3',
    label: 'Specialized Local Agents',
    detail: 'task_coordinator, discovery_agent, validation_agent',
  },
  {
    value: '7',
    label: 'Website Tools',
    detail: '6 read-only actions + 1 confirmation-gated write',
  },
  {
    value: '0.3',
    label: 'MVP Profile',
    detail: 'Cognizant Open Agentic Web specification baseline',
  },
  {
    value: 'PASS',
    label: 'Official Stage 1 Conformance',
    detail: 'Verified with --local-site --scripted-only',
    highlight: true,
  },
] as const

const FEATURES = [
  {
    icon: GitBranch,
    title: 'Multi-Agent Orchestration',
    description:
      'Coordinates user tasks through the official browser runtime: task_coordinator delegates URL discovery and structural audits to specialized sub-agents.',
    span: 'lg:col-span-2',
    accent: 'bg-blue-50 text-blue-600 ring-blue-200/70',
  },
  {
    icon: Compass,
    title: 'Agent Discovery',
    description:
      'Inspect public agent-manifest.json files and discover external networks over standard HTTPS and CORS without a central directory gatekeeper.',
    span: '',
    accent: 'bg-violet-50 text-violet-600 ring-violet-200/70',
  },
  {
    icon: Database,
    title: 'Agent Registry',
    description:
      'Maintain a browser-local catalog of seed and discovered networks with normalized URL deduplication and instant metadata inspection.',
    span: '',
    accent: 'bg-blue-50 text-blue-600 ring-blue-200/70',
  },
  {
    icon: ShieldCheck,
    title: 'Specification Validation',
    description:
      'Run deterministic MVP Profile 0.3 structural checks on manifests and resolved network JSON, distinguishing browser checks from CLI-only rules.',
    span: '',
    accent: 'bg-emerald-50 text-emerald-600 ring-emerald-200/70',
  },
  {
    icon: Terminal,
    title: 'Zero-Key Execution',
    description:
      'Search the catalog, inspect hub state, discover public URLs, and validate specifications deterministically with zero API key required.',
    span: '',
    accent: 'bg-violet-50 text-violet-600 ring-violet-200/70',
  },
  {
    icon: Activity,
    title: 'Live Execution Traces',
    description:
      'Stream real TraceBus events — compilation, model requests, tool invocations, and duration metrics — with per-network isolation and secret redaction.',
    span: 'lg:col-span-2',
    accent: 'bg-blue-50 text-blue-600 ring-blue-200/70',
  },
  {
    icon: KeyRound,
    title: 'Secure BYOK Integration',
    description:
      'Bring your own key for Otari, OpenAI, OpenRouter, Gemini, Groq, Anthropic, Hugging Face, or Ollama. Keys stay in session memory by default and are sent only to your chosen router.',
    span: 'lg:col-span-2',
    accent: 'bg-blue-50 text-blue-600 ring-blue-200/70',
  },
  {
    icon: Lock,
    title: 'Consent and Security Controls',
    description:
      'External peer loading prompts for explicit approval showing target origin and request text. Irreversible actions always ask before running, and sly_data stays deny-by-default.',
    span: 'lg:col-span-2',
    accent: 'bg-violet-50 text-violet-600 ring-violet-200/70',
  },
] as const

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Discover',
    description: 'Browse curated public networks or enter any HTTPS site URL exposing agent-manifest.json.',
    icon: Compass,
  },
  {
    step: '02',
    title: 'Validate',
    description: 'Audit manifest syntax, network references, tool bindings, and secret hygiene against MVP 0.3.',
    icon: ShieldCheck,
  },
  {
    step: '03',
    title: 'Register',
    description: 'Save verified URLs into your browser-local registry with automatic duplicate prevention.',
    icon: Database,
  },
  {
    step: '04',
    title: 'Execute',
    description: 'Run zero-key tools immediately or orchestrate live multi-agent turns via the official runtime.',
    icon: PlayCircle,
  },
] as const

const SECURITY_POINTS = [
  {
    icon: KeyRound,
    title: 'Visitor-Controlled API Keys',
    description:
      'Keys remain in JavaScript memory during navigation and are persisted to localStorage only when explicitly opted in. They are never logged or forwarded to peer sites.',
  },
  {
    icon: ShieldCheck,
    title: 'Explicit Consent for State Changes',
    description:
      'website_register_agent is marked irreversible and always invokes a browser confirmation modal showing exact origin and arguments before mutating the local registry.',
  },
  {
    icon: Database,
    title: 'Duplicate Registration Prevention',
    description:
      'Network URLs are normalized and checked against the existing registry before insertion so duplicate entries cannot pollute local discovery state.',
  },
  {
    icon: ShieldAlert,
    title: 'Validation vs. Trust Limitations',
    description:
      'Structural schema validity never proves an external site is trustworthy or immune to prompt injection. External manifests and descriptions are treated strictly as untrusted data.',
  },
] as const

const GITHUB_SPEC_URL = 'https://github.com/cognizant-ai-labs/agentic-web'

export function HomePage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  return (
    <div className="min-h-screen overflow-x-clip bg-slate-50 text-slate-900 dark:bg-[#0B1120] dark:text-[#F1F5F9]">
      {/* 1. Sticky Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-[#334155] dark:bg-[#0F172A]/90">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label="AgentHub AI Home" className="shrink-0">
            <BrandLogo />
          </Link>

          <nav
            className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex dark:text-[#94A3B8]"
            aria-label="Primary navigation"
          >
            <a href="#features" className="transition hover:text-slate-900 dark:hover:text-[#F1F5F9]">
              Features
            </a>
            <a href="#architecture" className="transition hover:text-slate-900 dark:hover:text-[#F1F5F9]">
              Architecture
            </a>
            <Link to="/docs" className="transition hover:text-slate-900 dark:hover:text-[#F1F5F9]">
              Documentation
            </Link>
            <a
              href={GITHUB_SPEC_URL}
              target="_blank"
              rel="noreferrer"
              className="transition hover:text-slate-900 dark:hover:text-[#F1F5F9]"
            >
              GitHub
            </a>
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            <ThemeToggle />
            <Link
              to="/playground"
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-blue-700 dark:bg-[#3B82F6] dark:hover:bg-blue-600"
            >
              Launch Playground
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <ThemeToggle />
            <button
              type="button"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8]"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden dark:border-[#334155] dark:bg-[#0F172A]">
            <div className="flex flex-col space-y-1 text-sm font-medium text-slate-700 dark:text-[#F1F5F9]">
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-100 dark:hover:bg-[#1E293B]"
              >
                Features
              </a>
              <a
                href="#architecture"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-100 dark:hover:bg-[#1E293B]"
              >
                Architecture
              </a>
              <Link
                to="/docs"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-100 dark:hover:bg-[#1E293B]"
              >
                Documentation
              </Link>
              <a
                href={GITHUB_SPEC_URL}
                target="_blank"
                rel="noreferrer"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-100 dark:hover:bg-[#1E293B]"
              >
                GitHub
              </a>
              <Link
                to="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-100 dark:hover:bg-[#1E293B]"
              >
                Dashboard
              </Link>
              <Link
                to="/playground"
                onClick={() => setMobileMenuOpen(false)}
                className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2.5 text-white hover:bg-blue-700"
              >
                Launch Playground
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* 2. Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/80 dark:border-[#334155]">
        <div className="hero-grid-bg pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-24 mx-auto h-72 max-w-4xl rounded-full bg-blue-500/8 blur-3xl dark:bg-blue-500/12"
        />

        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-22 lg:px-8 lg:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/90 px-3.5 py-1 text-xs font-medium text-slate-700 shadow-xs dark:border-[#334155] dark:bg-[#1E293B]/90 dark:text-[#F1F5F9]">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-600 dark:bg-[#3B82F6]" />
              Built for the Open Agentic Web
            </div>

            <h1 className="mt-6 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.5rem] lg:leading-[1.08] dark:text-[#F1F5F9]">
              Discover. Validate.{' '}
              <span className="text-blue-600 dark:text-[#3B82F6]">Orchestrate.</span>
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-[#94A3B8]">
              A unified platform for discovering, validating and orchestrating open agentic networks.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                to="/playground"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 sm:w-auto dark:bg-[#3B82F6] dark:hover:bg-blue-600"
              >
                <PlayCircle className="h-4 w-4" />
                Launch Playground
              </Link>
              <Link
                to="/docs"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 shadow-xs transition hover:border-slate-400 hover:bg-slate-50 sm:w-auto dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#263348]"
              >
                Explore Documentation
              </Link>
            </div>
          </div>

          <div className="mx-auto mt-14 max-w-4xl">
            <HeroNetworkDiagram />
          </div>
        </div>
      </section>

      {/* 3. Platform Highlights (Verified Facts Only) */}
      <section className="border-b border-slate-200/80 bg-white dark:border-[#334155] dark:bg-[#0F172A]/60">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {HIGHLIGHTS.map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 dark:border-[#334155] dark:bg-[#1E293B]"
              >
                <p
                  className={`font-mono text-2xl font-bold tracking-tight sm:text-3xl ${
                    'highlight' in item && item.highlight
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-900 dark:text-[#F1F5F9]'
                  }`}
                >
                  {item.value}
                </p>
                <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  {item.label}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-[#94A3B8]">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>

          <p className="mt-5 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs leading-relaxed text-slate-600 dark:border-[#334155] dark:bg-[#1E293B]/70 dark:text-[#94A3B8]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-[#3B82F6]" />
            <span>
              <strong>Verification transparency:</strong> Automated Stage 1 browser checks run with{' '}
              <code className="font-mono text-[11px]">--local-site --scripted-only</code>. Real Otari model acceptance (<code className="font-mono text-[11px]">P2 page.model</code>) was not tested by the official checker and requires a visitor-supplied API key.
            </span>
          </p>
        </div>
      </section>

      {/* 4. Features Section (Bento Grid) */}
      <section id="features" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6 sm:py-22 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.08em] text-blue-600 uppercase dark:text-[#3B82F6]">
            Capabilities
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-[#F1F5F9]">
            Engineered for open, browser-native agent workflows
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base dark:text-[#94A3B8]">
            Every capability maps directly to live code running inside your browser on standard web primitives — HTTPS, CORS, ES modules, and declarative JSON.
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, description, span, accent }) => (
            <article
              key={title}
              className={`group rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm ${span}`}
            >
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ring-1 ring-inset ${accent}`}>
                <Icon className="h-5 w-5" strokeWidth={1.8} />
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
            </article>
          ))}
        </div>
      </section>

      {/* 5. Architecture Section */}
      <section id="architecture" className="scroll-mt-20 border-y border-slate-200/80 bg-white dark:border-[#334155] dark:bg-[#0F172A]/50">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-22 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.08em] text-violet-600 uppercase dark:text-[#8B5CF6]">
              Architecture
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-[#F1F5F9]">
              Three-agent orchestration with explicit trust boundaries
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base dark:text-[#94A3B8]">
              Internal agent delegation executes inside the official browser runtime on this origin. External agentic networks are isolated behind explicit user consent and never receive API keys or private context.
            </p>
          </div>

          <div className="mt-10">
            <ArchitectureDiagram />
          </div>
        </div>
      </section>

      {/* 6. How It Works */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-22 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.08em] text-blue-600 uppercase dark:text-[#3B82F6]">
            Workflow
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-[#F1F5F9]">
            From public manifest to orchestrated execution
          </h2>
        </div>

        <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STEPS.map(({ step, title, description, icon: Icon }, idx) => (
            <div key={step} className="relative rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-800 ring-1 ring-inset ring-slate-200">
                  <Icon className="h-5 w-5 text-blue-600" strokeWidth={1.8} />
                </div>
                <span className="font-mono text-xs font-semibold text-slate-400">{step}</span>
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
              {idx < WORKFLOW_STEPS.length - 1 && (
                <ArrowRight
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-3.5 top-1/2 z-10 hidden h-5 w-5 -translate-y-1/2 rounded-full border border-slate-200 bg-white p-0.5 text-slate-400 lg:block"
                />
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 7. Security and Conformance */}
      <section className="border-y border-slate-200/80 bg-white dark:border-[#334155] dark:bg-[#0F172A]/50">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-22 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold tracking-[0.08em] text-emerald-600 uppercase dark:text-emerald-400">
                Security &amp; Conformance
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-[#F1F5F9]">
                Transparent security boundaries by design
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                AgentHub AI avoids hidden backends and central key custody, surfacing exact runtime checks and limitations honestly.
              </p>

              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                {SECURITY_POINTS.map(({ icon: Icon, title, description }) => (
                  <div
                    key={title}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-[#334155] dark:bg-[#1E293B]"
                  >
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                      <Icon className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      {title}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                      {description}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 lg:col-span-5 dark:border-[#334155] dark:bg-[#1E293B]">
              <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-[#334155]">
                <div>
                  <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-[#94A3B8]">
                    Official Conformance Check
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    MVP Profile 0.3 · Stage 1
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  PASS
                </span>
              </div>

              <dl className="mt-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <dt className="font-mono text-slate-600 dark:text-[#94A3B8]">S1 · M1–M5 · L1</dt>
                  <dd className="font-semibold text-emerald-700 dark:text-emerald-400">PASS</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="font-mono text-slate-600 dark:text-[#94A3B8]">N1–N12 · F1 · R1</dt>
                  <dd className="font-semibold text-emerald-700 dark:text-emerald-400">PASS</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="font-mono text-slate-600 dark:text-[#94A3B8]">P1 · P3 · P5 · P6</dt>
                  <dd className="font-semibold text-emerald-700 dark:text-emerald-400">PASS</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="font-mono text-slate-600 dark:text-[#94A3B8]">P2 page.model</dt>
                  <dd className="font-medium text-slate-500 dark:text-[#94A3B8]">Untested (--scripted-only)</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="font-mono text-slate-600 dark:text-[#94A3B8]">P4 page.asks</dt>
                  <dd className="font-medium text-blue-700 dark:text-blue-400">INFO (runtime-gated)</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="font-mono text-slate-600 dark:text-[#94A3B8]">S2 site.https</dt>
                  <dd className="font-medium text-amber-700 dark:text-amber-400">WARN (local HTTP)</dd>
                </div>
              </dl>

              <div className="mt-5 rounded-xl bg-slate-900 p-3 font-mono text-[11px] leading-relaxed text-slate-200">
                node conformance/check_site.mjs /agenthub --local-site --scripted-only
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Final CTA */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-22 lg:px-8">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xs sm:p-12 dark:border-[#334155] dark:bg-[#1E293B]">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-[#F1F5F9]">
            Ready to explore the Open Agentic Web?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base dark:text-[#94A3B8]">
            Run deterministic tools immediately in zero-key mode, or connect your own LLM provider key to orchestrate the live three-agent network.
          </p>
          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              to="/playground"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 sm:w-auto dark:bg-[#3B82F6] dark:hover:bg-blue-600"
            >
              <PlayCircle className="h-4 w-4" />
              Launch Playground
            </Link>
            <Link
              to="/docs"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 sm:w-auto dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:bg-[#263348]"
            >
              Read Documentation
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white dark:border-[#334155] dark:bg-[#0F172A]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8 dark:text-[#94A3B8]">
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
            <BrandLogo compact />
            <span className="font-semibold text-slate-800 dark:text-[#F1F5F9]">AgentHub AI</span>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span className="font-mono text-[11px]">MVP Profile 0.3</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <Link to="/docs" className="transition hover:text-slate-900 dark:hover:text-[#F1F5F9]">
              Documentation
            </Link>
            <Link to="/agenthub" className="transition hover:text-slate-900 dark:hover:text-[#F1F5F9]">
              Published Network (/agenthub)
            </Link>
            <a
              href={GITHUB_SPEC_URL}
              target="_blank"
              rel="noreferrer"
              className="transition hover:text-slate-900 dark:hover:text-[#F1F5F9]"
            >
              GitHub (agentic-web)
            </a>
          </div>
        </div>
      </footer>

      {/* Preserves checker-compatible launcher & accessible controls on / */}
      <QuickAgentDrawer />
    </div>
  )
}
