import { BookOpen, Code2, Compass, Cpu, ExternalLink, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { JsonPreview } from '../components/JsonPreview'
import { SAMPLE_MANIFEST_JSON } from '../data/seedData'

const OFFICIAL_LINKS = [
  {
    title: 'Official Cognizant Agentic Web Repository',
    url: 'https://github.com/cognizant-ai-labs/agentic-web',
    description: 'Reference documentation, agentify-website skill, patched browser runtime, examples, and Stage 1 conformance checker.',
  },
  {
    title: 'Minimum Viable Specification (MVP Profile 0.3)',
    url: 'https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md',
    description: 'Normative rules for portable HOCON/JSON networks, browser execution, peer loading, BYOK inference, and sly_data boundaries.',
  },
  {
    title: 'Neuro SAN Agent Network HOCON Reference',
    url: 'https://github.com/cognizant-ai-lab/neuro-san/blob/main/docs/agent_hocon_reference.md',
    description: 'Canonical data model behind published <network>.network.json files.',
  },
  {
    title: 'LLM Providers & Browser CORS Guide',
    url: 'https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/providers/providers.md',
    description: 'Supported OpenAI-compatible routers (Otari, OpenRouter, OpenAI, Anthropic, LiteLLM, Ollama).',
  },
  {
    title: 'Community Agentic Websites Directory',
    url: 'https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/agentic_websites.md',
    description: 'PR-based directory of live Open Agentic Web deployments you can discover and connect to.',
  },
] as const

export function DocsPage() {
  return (
    <div className="space-y-6">
      {/* Intro */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 ring-1 ring-blue-100">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Introduction</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              <strong>AgentHub AI</strong> is an open-source, browser-based platform built for the Cognizant Open Agentic Web Challenge. It helps developers and visitors discover public agent networks, validate structural compliance with MVP Profile 0.3, configure optional Bring-Your-Own-Key (BYOK) inference, and inspect transparent activity logs — all without a proprietary backend server.
            </p>
          </div>
        </div>
      </section>

      {/* Getting Started */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">Getting Started</h2>
        <ol className="mt-3 space-y-3 text-sm text-slate-600">
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-semibold text-blue-700">1</span>
            <span>
              Browse the <Link to="/discover" className="font-medium text-blue-600 hover:underline">Discover Agents</Link> catalog to inspect curated reference examples and community deployments.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-semibold text-blue-700">2</span>
            <span>
              Register any CORS-enabled public site URL in the <Link to="/registry" className="font-medium text-blue-600 hover:underline">Agent Registry</Link> (stored locally in your browser).
            </span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-semibold text-blue-700">3</span>
            <span>
              Run the <Link to="/validator" className="font-medium text-blue-600 hover:underline">Spec Validator</Link> on a URL or pasted JSON file to catch missing fields, unresolved tool refs, forbidden <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-xs">sly_data</code> wildcards, or leaked API keys.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-semibold text-blue-700">4</span>
            <span>
              Optionally add an LLM provider key in <Link to="/settings" className="font-medium text-blue-600 hover:underline">Settings</Link> to prepare for live browser runtime execution in the next phase.
            </span>
          </li>
        </ol>
      </section>

      {/* Registration & Discovery */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2">
            <Compass className="h-4.5 w-4.5 text-violet-600" />
            <h2 className="text-base font-semibold text-slate-900">Agent Discovery (§3.2)</h2>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            The Open Agentic Web requires no central registry. A network is identified by an HTTPS URL whose final path segment matches the published network name:
          </p>
          <div className="mt-3 rounded-xl bg-slate-900 p-3.5 font-mono text-xs text-slate-100">
            https://peer.example/agents/transit<br />
            <span className="text-slate-400">→ GET https://peer.example/agents/agent-manifest.json</span><br />
            <span className="text-slate-400">→ Match networks[].name === &quot;transit&quot;</span><br />
            <span className="text-slate-400">→ Resolve &amp; fetch manifest hocon JSON</span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-500">
            All public agent artifacts must be served over HTTPS (except loopback dev hosts) with <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">Access-Control-Allow-Origin: *</code>.
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4.5 w-4.5 text-emerald-600" />
            <h2 className="text-base font-semibold text-slate-900">Agent Registration</h2>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            To publish your own agentic website and register it in AgentHub AI:
          </p>
          <ul className="mt-3 list-inside list-disc space-y-1.5 text-xs leading-relaxed text-slate-600">
            <li>Publish <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">agent-manifest.json</code> and a resolved <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">.network.json</code> file.</li>
            <li>Serve both with <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">Access-Control-Allow-Origin: *</code>.</li>
            <li>Verify with <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">node conformance/check_site.mjs https://your-site/</code>.</li>
            <li>Paste your URL in the <Link to="/registry" className="font-medium text-blue-600 hover:underline">Agent Registry</Link> page to add it locally.</li>
          </ul>
        </section>
      </div>

      {/* Manifest Example */}
      <JsonPreview
        title="Minimal Compliant agent-manifest.json Example"
        content={SAMPLE_MANIFEST_JSON}
        maxHeightClass="max-h-80"
      />

      {/* Runtime Overview */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2">
          <Cpu className="h-4.5 w-4.5 text-blue-600" />
          <h2 className="text-base font-semibold text-slate-900">Runtime Overview &amp; Current Phase</h2>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          AgentHub AI is architected to reuse the official patched nsdeploy browser runtime (<code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-xs">agentic-web/skills/agentify-website/runtime/</code>) verbatim inside <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-xs">public/runtime/</code>.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs text-emerald-900">
            <p className="font-semibold">Live in AgentHub AI</p>
            <ul className="mt-1.5 list-inside list-disc space-y-1">
              <li>Verbatim <code className="font-mono">public/runtime/</code> (patched nsdeploy, Apache 2.0)</li>
              <li>3-agent network (<code className="font-mono">task_coordinator</code>, <code className="font-mono">discovery_agent</code>, <code className="font-mono">validation_agent</code>)</li>
              <li>7 real <code className="font-mono">website_*</code> actions + read-only <code className="font-mono">bridge/</code></li>
              <li>ConsentModal + ActionConfirmModal + TraceBus timeline</li>
            </ul>
          </div>
          <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 text-xs text-blue-900">
            <p className="font-semibold">Zero-Key vs. BYOK Mode</p>
            <ul className="mt-1.5 list-inside list-disc space-y-1">
              <li>No key needed: Discovery, Registry, Validator, deterministic actions</li>
              <li>BYOK key needed: Natural-language multi-agent turns &amp; peer chats</li>
              <li>Default router: Hosted Otari (<code className="font-mono">alibaba/qwen3.8-flash</code>)</li>
              <li>Keys stay in memory by default, never sent to peers or logs</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Official References */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">Official Specification References</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {OFFICIAL_LINKS.map((link) => (
            <a
              key={link.url}
              href={link.url}
              target="_blank"
              rel="noreferrer"
              className="group flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 transition hover:border-blue-200 hover:bg-blue-50/50"
            >
              <div>
                <p className="text-sm font-semibold text-slate-900 group-hover:text-blue-700">
                  {link.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">{link.description}</p>
              </div>
              <ExternalLink className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 group-hover:text-blue-600" />
            </a>
          ))}
        </div>
      </section>

      {/* GitHub Placeholder */}
      <section className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-slate-800 ring-1 ring-slate-200">
              <Code2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                AgentHub AI Repository (Open Source)
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Placeholder: replace with your public GitHub repository URL before hackathon submission.
              </p>
              <code className="mt-1.5 inline-block rounded-lg bg-white px-2.5 py-1 font-mono text-xs text-slate-600 ring-1 ring-slate-200">
                https://github.com/&lt;your-org-or-username&gt;/agenthub-ai
              </code>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
