import {
  AlertCircle,
  Check,
  Copy,
  Globe,
  Loader2,
  Radar,
  ShieldCheck,
} from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { JsonPreview } from '../components/JsonPreview'
import { StatusBadge } from '../components/StatusBadge'
import { CodeJsonEditor } from '../components/validator/CodeJsonEditor'
import type { ShieldVisualState } from '../components/validator/SecurityShield3D'
import { ValidationFindingCard } from '../components/validator/ValidationFindingCard'
import { ValidatorDonutChart } from '../components/validator/ValidatorDonutChart'
import { ValidatorNetworkGraph } from '../components/validator/ValidatorNetworkGraph'
import { useAgentHub } from '../context/AgentHubContext'
import { SAMPLE_MANIFEST_JSON, SAMPLE_NETWORK_JSON } from '../data/seedData'
import { discoverAgentSite } from '../services/discoveryService'
import { validateSpecificationText } from '../services/validatorService'
import type { AgentManifest, ValidationReport } from '../types/agentic'

const SecurityShield3D = lazy(() => import('../components/validator/SecurityShield3D'))

function ShieldSvgFallback({ state }: { state: ShieldVisualState }) {
  const color =
    state === 'pass'
      ? '#10b981'
      : state === 'warn'
        ? '#f59e0b'
        : state === 'fail'
          ? '#f43f5e'
          : state === 'scanning'
            ? '#06b6d4'
            : '#3b82f6'

  return (
    <div className="relative flex h-full w-full items-center justify-center">
      <div
        className={`h-32 w-32 rounded-full border border-dashed ${
          state === 'scanning' ? 'animate-radar-spin' : 'animate-orb-spin'
        }`}
        style={{ borderColor: color }}
      />
      <svg viewBox="0 0 120 132" className="absolute h-24 w-24 drop-shadow-lg" aria-hidden="true">
        <path
          d="M60 8 C82 14, 98 24, 104 30 L100 66 C94 96, 76 114, 60 124 C44 114, 26 96, 20 66 L16 30 C22 24, 38 14, 60 8 Z"
          fill={color}
          fillOpacity="0.22"
          stroke={color}
          strokeWidth="3.5"
        />
        <polyline
          points="42 66 55 79 80 51"
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  )
}

export function ValidatorPage() {
  const { addLog, agents, applyValidationToAgent } = useAgentHub()
  const [searchParams] = useSearchParams()
  const initialUrl = searchParams.get('url') ?? ''

  const [urlInput, setUrlInput] = useState(initialUrl)
  const [jsonInput, setJsonInput] = useState(SAMPLE_NETWORK_JSON)
  const [loadingUrl, setLoadingUrl] = useState(false)
  const [localScanning, setLocalScanning] = useState(false)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [report, setReport] = useState<ValidationReport | null>(null)
  const [fetchedManifest, setFetchedManifest] = useState<AgentManifest | null>(null)
  const [sourceUrl, setSourceUrl] = useState<string>('')
  const [copiedCli, setCopiedCli] = useState(false)
  const [webglFailed, setWebglFailed] = useState(false)
  const scanTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (scanTimerRef.current !== null) window.clearTimeout(scanTimerRef.current)
    }
  }, [])

  const isScanning = loadingUrl || localScanning
  const shieldState: ShieldVisualState = isScanning
    ? 'scanning'
    : !report
      ? 'idle'
      : report.overall === 'pass'
        ? 'pass'
        : report.overall === 'warn'
          ? 'warn'
          : 'fail'

  const runTextValidation = (text: string, label: string) => {
    const started = performance.now()
    const result = validateSpecificationText(text, label)
    setFetchedManifest(null)
    setSourceUrl('')
    setLocalScanning(true)
    if (scanTimerRef.current !== null) window.clearTimeout(scanTimerRef.current)
    scanTimerRef.current = window.setTimeout(() => {
      setLocalScanning(false)
      setReport(result)
      addLog({
        agentName: 'Spec Validator',
        action: `Validated ${label} (${result.overall.toUpperCase()})`,
        category: 'validation',
        status: result.overall === 'pass' ? 'success' : result.overall === 'warn' ? 'warning' : 'error',
        durationMs: Math.round(performance.now() - started),
        details: `${result.counts.pass} pass, ${result.counts.warn} warn, ${result.counts.fail} fail.`,
        isDemoData: false,
      })
    }, 380)
  }

  const handleFetchAndValidate = async (event: FormEvent) => {
    event.preventDefault()
    const target = urlInput.trim()
    if (!target) {
      setFetchError('Enter a public HTTPS URL to fetch agent-manifest.json or a network JSON file.')
      return
    }

    setLoadingUrl(true)
    setFetchError(null)
    const discovered = await discoverAgentSite(target)
    setLoadingUrl(false)

    if (!discovered.ok) {
      setFetchError(discovered.error || 'Could not fetch JSON from the URL.')
      addLog({
        agentName: 'Spec Validator',
        action: `URL fetch failed for ${target}`,
        category: 'validation',
        status: 'error',
        durationMs: discovered.durationMs,
        details: discovered.error,
        isDemoData: false,
      })
      return
    }

    const primaryText = discovered.rawNetworkText ?? discovered.rawManifestText ?? ''
    setJsonInput(primaryText)
    setFetchedManifest(discovered.manifest ?? null)
    setSourceUrl(discovered.networkJsonUrl ?? discovered.manifestUrl)
    const result = validateSpecificationText(
      primaryText,
      discovered.networkJsonUrl ?? discovered.manifestUrl,
      discovered.manifest,
    )
    setReport(result)
    const matched = agents.find(
      (a) =>
        a.manifestUrl === discovered.manifestUrl ||
        a.networkUrl === `${discovered.baseUrl}/${discovered.requestedNetworkName}`,
    )
    if (matched) applyValidationToAgent(matched.id, result)
    addLog({
      agentName: 'Spec Validator',
      action: `Audited ${discovered.manifest?.brand || discovered.requestedNetworkName || target}`,
      category: 'validation',
      status: result.overall === 'pass' ? 'success' : result.overall === 'warn' ? 'warning' : 'error',
      durationMs: discovered.durationMs,
      details: `${result.counts.pass} pass, ${result.counts.warn} warn, ${result.counts.fail} fail.`,
      isDemoData: false,
    })
  }

  const handleCopyCli = async () => {
    if (!report) return
    try {
      await navigator.clipboard.writeText(report.cliCommand)
      setCopiedCli(true)
      window.setTimeout(() => setCopiedCli(false), 1800)
    } catch {
      setCopiedCli(false)
    }
  }

  const errorFindings = report?.findings.filter((f) => f.status === 'fail') ?? []
  const warnFindings = report?.findings.filter((f) => f.status === 'warn' || f.status === 'review') ?? []
  const passFindings = report?.findings.filter((f) => f.status === 'pass') ?? []
  const infoFindings = report?.findings.filter((f) => f.status === 'info') ?? []

  return (
    <div className="space-y-6">
      {/* 1. Compact Premium Hero with Interactive 3D Security Shield */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-white via-blue-50/55 to-violet-50/65 p-6 shadow-xs dark:border-slate-700/80 dark:from-[#0f172a] dark:via-[#111d38] dark:to-[#1e1b3a]">
        <div
          aria-hidden="true"
          className="validator-grid-bg pointer-events-none absolute inset-0 opacity-75"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 right-10 h-56 w-56 rounded-full bg-blue-500/15 blur-3xl dark:bg-blue-500/20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-12 h-52 w-52 rounded-full bg-violet-500/15 blur-3xl dark:bg-violet-500/20"
        />

        <div className="relative grid items-center gap-6 md:grid-cols-12">
          <div className="md:col-span-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-white/80 px-3 py-1 text-[11px] font-semibold text-blue-700 backdrop-blur dark:border-blue-500/35 dark:bg-slate-900/70 dark:text-sky-300">
              <span
                className={`h-2 w-2 rounded-full ${
                  isScanning
                    ? 'animate-ping bg-cyan-500'
                    : shieldState === 'pass'
                      ? 'bg-emerald-500'
                      : shieldState === 'warn'
                        ? 'bg-amber-500'
                        : shieldState === 'fail'
                          ? 'bg-rose-500'
                          : 'bg-blue-500'
                }`}
              />
              Open Agentic Web MVP Profile 0.3
            </div>

            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Spec Validator
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Run deterministic browser-side structural checks on{' '}
              <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-xs text-blue-700 dark:bg-slate-800 dark:text-sky-300">
                agent-manifest.json
              </code>{' '}
              and resolved network JSON files, inspect declared architectures, and verify which checks still require the official CLI.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="rounded-lg border border-slate-200/80 bg-white/75 px-2.5 py-1 dark:border-slate-700 dark:bg-slate-900/60">
                Structural validation does not guarantee trustworthiness
              </span>
              <span className="rounded-lg border border-slate-200/80 bg-white/75 px-2.5 py-1 font-mono dark:border-slate-700 dark:bg-slate-900/60">
                credentials: &quot;omit&quot;
              </span>
            </div>
          </div>

          <div className="flex h-44 items-center justify-center md:col-span-4 md:h-48">
            {webglFailed ? (
              <ShieldSvgFallback state={shieldState} />
            ) : (
              <Suspense fallback={<ShieldSvgFallback state={shieldState} />}>
                <SecurityShield3D
                  state={shieldState}
                  onWebGLError={() => setWebglFailed(true)}
                />
              </Suspense>
            )}
          </div>
        </div>
      </section>

      {/* 2. URL Fetch Bar + Animated Network Scanner */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]">
        {isScanning && (
          <>
            <div
              aria-hidden="true"
              className="animate-scan-line pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-cyan-500/0 via-cyan-400/15 to-cyan-500/0"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-1 overflow-hidden bg-slate-100 dark:bg-slate-800"
            >
              <div className="animate-indeterminate h-full w-1/3 bg-gradient-to-r from-blue-500 via-cyan-400 to-violet-500" />
            </div>
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {isScanning ? (
              <Radar className="h-4.5 w-4.5 animate-radar-spin text-cyan-500" />
            ) : (
              <Globe className="h-4.5 w-4.5 text-blue-600 dark:text-blue-400" />
            )}
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Fetch Public JSON URL
            </h2>
          </div>

          {isScanning && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-50 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-700 ring-1 ring-cyan-200 dark:bg-cyan-500/15 dark:text-cyan-300 dark:ring-cyan-500/30">
              <span className="h-1.5 w-1.5 animate-ping rounded-full bg-cyan-500" />
              {loadingUrl ? 'Scanning remote endpoint…' : 'Auditing specification…'}
            </span>
          )}
        </div>

        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Fetches <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] dark:bg-slate-800">agent-manifest.json</code> and its declared network file directly from your browser (<code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] dark:bg-slate-800">credentials: &quot;omit&quot;</code>).
        </p>

        <form onSubmit={handleFetchAndValidate} className="mt-3 flex flex-col gap-2.5 sm:flex-row">
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://your-site.example/ or https://your-site.example/agent-manifest.json"
            aria-label="Public JSON URL"
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100"
          />
          <button
            type="submit"
            disabled={isScanning}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:from-blue-700 hover:to-violet-700 disabled:opacity-65"
          >
            {loadingUrl ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />}
            {loadingUrl ? 'Fetching…' : 'Fetch & Validate'}
          </button>
        </form>

        {/* Animated pulsating radar strip during active network scan */}
        {isScanning && (
          <div className="mt-3 flex items-center gap-3 rounded-xl border border-cyan-200/80 bg-cyan-50/60 px-3.5 py-2.5 text-xs text-cyan-800 dark:border-cyan-500/30 dark:bg-cyan-950/30 dark:text-cyan-200">
            <div className="relative flex h-6 w-6 shrink-0 items-center justify-center">
              <span className="animate-agent-pulse absolute inset-0 rounded-full border border-cyan-500" />
              <span className="h-2 w-2 rounded-full bg-cyan-500" />
            </div>
            <div className="flex flex-1 flex-wrap items-center justify-between gap-2">
              <span className="font-medium">
                {loadingUrl
                  ? 'Resolving manifest, network JSON, and declared endpoints…'
                  : 'Running deterministic MVP Profile 0.3 structural checks…'}
              </span>
              <span className="font-mono text-[10px] opacity-80">Indeterminate scan</span>
            </div>
          </div>
        )}

        {fetchError && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{fetchError}</span>
          </div>
        )}
      </section>

      {/* 3. Editor + Graphical Validation Results */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:sticky lg:top-20 lg:col-span-6 dark:border-slate-700/80 dark:bg-[#1e293b]">
          <CodeJsonEditor
            value={jsonInput}
            onChange={setJsonInput}
            onLoadManifest={() => setJsonInput(SAMPLE_MANIFEST_JSON)}
            onLoadNetwork={() => setJsonInput(SAMPLE_NETWORK_JSON)}
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Supports <code className="rounded bg-slate-100 px-1 py-0.5 font-mono dark:bg-slate-800">agent-manifest.json</code> and resolved <code className="rounded bg-slate-100 px-1 py-0.5 font-mono dark:bg-slate-800">.network.json</code>
            </span>
            <button
              type="button"
              disabled={isScanning}
              onClick={() => runTextValidation(jsonInput, 'Pasted JSON')}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:-translate-y-0.5 hover:bg-blue-700 disabled:translate-y-0 disabled:opacity-60"
            >
              {localScanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              {localScanning ? 'Scanning…' : 'Validate Specification'}
            </button>
          </div>
        </section>

        {/* Results Panel */}
        <section className="space-y-4 lg:col-span-6">
          {!report ? (
            <div className="flex h-full min-h-[360px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/80 p-10 text-center topology-grid dark:border-slate-700 dark:bg-[#1e293b]/70">
              <div className="relative flex h-16 w-16 items-center justify-center">
                <span className="absolute inset-0 rounded-full border border-dashed border-blue-300/80 animate-orb-spin dark:border-blue-500/40" />
                <ShieldCheck className="h-7 w-7 text-blue-500/80" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
                Ready for specification audit
              </h2>
              <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Click <strong>Validate Specification</strong> to run deterministic MVP Profile 0.3 structural checks on the JSON editor, or fetch a public URL above to animate the full network scan.
              </p>
            </div>
          ) : (
            <>
              {/* Graphical Summary Card with Interactive Donut Chart */}
              <div className="animate-msg-in rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      Validation Summary
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {report.engineNote}
                    </p>
                  </div>
                  <StatusBadge
                    status={report.overall}
                    label={
                      report.overall === 'pass'
                        ? 'STRUCTURAL PASS'
                        : report.overall === 'warn'
                          ? 'PASS WITH WARNINGS'
                          : 'FAIL'
                    }
                  />
                </div>

                <ValidatorDonutChart report={report} />
              </div>

              {/* Errors */}
              {errorFindings.length > 0 && (
                <div className="rounded-2xl border border-rose-200 bg-white p-4 shadow-xs dark:border-rose-500/35 dark:bg-[#1e293b]">
                  <h3 className="text-sm font-semibold text-rose-800 dark:text-rose-300">
                    Errors ({errorFindings.length})
                  </h3>
                  <ul className="mt-3 space-y-2.5">
                    {errorFindings.map((item, idx) => (
                      <ValidationFindingCard key={`${item.code}-${idx}`} finding={item} index={idx} />
                    ))}
                  </ul>
                </div>
              )}

              {/* Warnings */}
              {warnFindings.length > 0 && (
                <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-xs dark:border-amber-500/35 dark:bg-[#1e293b]">
                  <h3 className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                    Warnings &amp; Review ({warnFindings.length})
                  </h3>
                  <ul className="mt-3 space-y-2.5">
                    {warnFindings.map((item, idx) => (
                      <ValidationFindingCard key={`${item.code}-${idx}`} finding={item} index={idx} />
                    ))}
                  </ul>
                </div>
              )}

              {/* Passed + CLI Info */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-700/80 dark:bg-[#1e293b]">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Passed Checks ({passFindings.length})
                </h3>
                <ul className="custom-scrollbar mt-2.5 max-h-64 space-y-2 overflow-y-auto pr-1">
                  {passFindings.map((item, idx) => (
                    <ValidationFindingCard key={`${item.code}-${idx}`} finding={item} index={idx} />
                  ))}
                </ul>

                <h3 className="mt-4 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Requires Official CLI ({infoFindings.length})
                </h3>
                <ul className="mt-2 space-y-2">
                  {infoFindings.map((item, idx) => (
                    <ValidationFindingCard key={`${item.code}-${idx}`} finding={item} index={idx} />
                  ))}
                </ul>

                <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-slate-900 px-3 py-2 font-mono text-[11px] text-slate-100 dark:border dark:border-slate-700 dark:bg-[#0b1120]">
                  <span className="truncate">{report.cliCommand}</span>
                  <button
                    type="button"
                    onClick={handleCopyCli}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-[10px] font-sans font-medium text-slate-200 hover:bg-slate-700"
                  >
                    {copiedCli ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    {copiedCli ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {/* 4. Collapsible Network Architecture Graph */}
      <ValidatorNetworkGraph
        jsonText={jsonInput}
        manifest={fetchedManifest}
        sourceUrl={sourceUrl}
        overall={report?.overall}
      />

      {/* 5. Formatted JSON Preview */}
      {report?.formattedJson && (
        <JsonPreview
          title="Formatted JSON Preview"
          content={report.formattedJson}
          maxHeightClass="max-h-[420px]"
        />
      )}
    </div>
  )
}
