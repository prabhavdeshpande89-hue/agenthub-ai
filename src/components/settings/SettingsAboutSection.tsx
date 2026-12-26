import { BookOpen, CheckCircle2, ExternalLink, GitBranch, Globe, Info, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { BrandLogo } from '../BrandLogo'

export function SettingsAboutSection() {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-white via-blue-50/40 to-violet-50/40 p-5 dark:border-slate-700 dark:from-[#0f172a] dark:via-[#12203b] dark:to-[#1d1838]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <BrandLogo />
          <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 font-mono text-[11px] font-semibold text-blue-700 dark:border-blue-500/35 dark:bg-blue-500/15 dark:text-sky-300">
            MVP Profile 0.3
          </span>
        </div>
        <p className="mt-3 max-w-2xl text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          AgentHub AI is an open-source, browser-based discovery, validation, and multi-agent collaboration platform built on the official Cognizant Open Agentic Web browser runtime (<code className="font-mono">/runtime/index.js</code>, Apache 2.0).
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            to="/agenthub"
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Globe className="h-3.5 w-3.5" />
            Published Network (/agenthub)
          </Link>
          <Link
            to="/docs"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Documentation
          </Link>
          <a
            href="https://github.com/cognizant-ai-labs/agentic-web"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <GitBranch className="h-3.5 w-3.5" />
            Official Reference Repo
            <ExternalLink className="h-3 w-3 opacity-70" />
          </a>
        </div>
      </div>

      {/* Historical Conformance Record */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700/80 dark:bg-[#1e293b]">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <ShieldCheck className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Historical Conformance Verification Record
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Previously verified using <code className="font-mono">check_site.mjs --local-site --scripted-only</code> (not a live test triggered by opening Settings).
            </p>
          </div>
        </div>

        <ul className="mt-4 space-y-2 text-xs">
          <li className="flex items-center gap-2 rounded-xl bg-emerald-50/70 px-3 py-2 text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
            <span><strong>Stage 1 &amp; Scripted Stage 2:</strong> PASS (M1–M5, N1–N12, F1, R1, P1, P3, P5, P6; localhost warnings S1/S2 expected in dev).</span>
          </li>
          <li className="flex items-center gap-2 rounded-xl bg-amber-50/70 px-3 py-2 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
            <Info className="h-4 w-4 shrink-0 text-amber-500" />
            <span><strong>Live Model Acceptance (P2 page.model):</strong> Skipped under <code className="font-mono">--scripted-only</code> — real Otari model acceptance requires manual verification with a live user-provided API key.</span>
          </li>
        </ul>
      </div>
    </div>
  )
}
