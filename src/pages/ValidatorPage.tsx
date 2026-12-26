import {
  AlertCircle,
  Check,
  Copy,
  FileCode2,
  Globe,
  Loader2,
  ShieldCheck,
} from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { JsonPreview } from '../components/JsonPreview'
import { StatusBadge } from '../components/StatusBadge'
import { useAgentHub } from '../context/AgentHubContext'
import { SAMPLE_MANIFEST_JSON, SAMPLE_NETWORK_JSON } from '../data/seedData'
import { discoverAgentSite } from '../services/discoveryService'
import { validateSpecificationText } from '../services/validatorService'
import type { ValidationReport } from '../types/agentic'

export function ValidatorPage() {
  const { addLog, agents, applyValidationToAgent } = useAgentHub()
  const [searchParams] = useSearchParams()
  const initialUrl = searchParams.get('url') ?? ''

  const [urlInput, setUrlInput] = useState(initialUrl)
  const [jsonInput, setJsonInput] = useState(SAMPLE_NETWORK_JSON)
  const [loadingUrl, setLoadingUrl] = useState(false)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [report, setReport] = useState<ValidationReport | null>(null)
  const [copiedCli, setCopiedCli] = useState(false)

  const runTextValidation = (text: string, label: string) => {
    const started = performance.now()
    const result = validateSpecificationText(text, label)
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
      {/* URL Fetch Bar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <Globe className="h-4.5 w-4.5 text-blue-600" />
          <h2 className="text-base font-semibold text-slate-900">Fetch Public JSON URL</h2>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Fetches <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">agent-manifest.json</code> and its declared network file directly from your browser (<code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">credentials: &quot;omit&quot;</code>).
        </p>

        <form onSubmit={handleFetchAndValidate} className="mt-3 flex flex-col gap-2.5 sm:flex-row">
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://your-site.example/ or https://your-site.example/agent-manifest.json"
            aria-label="Public JSON URL"
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={loadingUrl}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            {loadingUrl ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />}
            {loadingUrl ? 'Fetching…' : 'Fetch & Validate'}
          </button>
        </form>

        {fetchError && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{fetchError}</span>
          </div>
        )}
      </section>

      {/* Editor + Controls */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileCode2 className="h-4.5 w-4.5 text-violet-600" />
              <h2 className="text-base font-semibold text-slate-900">JSON Editor</h2>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setJsonInput(SAMPLE_MANIFEST_JSON)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
              >
                Load Manifest Sample
              </button>
              <button
                type="button"
                onClick={() => setJsonInput(SAMPLE_NETWORK_JSON)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
              >
                Load Network Sample
              </button>
            </div>
          </div>

          <textarea
            value={jsonInput}
            onChange={(e) => setJsonInput(e.target.value)}
            rows={16}
            spellCheck={false}
            aria-label="Specification JSON editor"
            className="custom-scrollbar mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs leading-relaxed text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] text-slate-500">
              Supports <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">agent-manifest.json</code> and resolved <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">.network.json</code>
            </span>
            <button
              type="button"
              onClick={() => runTextValidation(jsonInput, 'Pasted JSON')}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-blue-700"
            >
              <ShieldCheck className="h-4 w-4" />
              Validate Specification
            </button>
          </div>
        </section>

        {/* Results Panel */}
        <section className="space-y-4 lg:col-span-6">
          {!report ? (
            <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <ShieldCheck className="h-10 w-10 text-slate-300" />
              <h2 className="mt-3 text-base font-semibold text-slate-900">
                No validation report yet
              </h2>
              <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
                Click <strong>Validate Specification</strong> to run deterministic MVP Profile 0.3 structural checks on the JSON editor, or fetch a public URL above.
              </p>
            </div>
          ) : (
            <>
              {/* Summary Bar */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">Validation Results</h2>
                    <p className="mt-0.5 text-xs text-slate-500">{report.engineNote}</p>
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

                <div className="mt-4 grid grid-cols-4 gap-2 text-center text-xs">
                  <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700">
                    <div className="text-lg font-semibold">{report.counts.pass}</div>
                    <div>Pass</div>
                  </div>
                  <div className="rounded-xl bg-amber-50 p-2.5 text-amber-700">
                    <div className="text-lg font-semibold">{report.counts.warn + report.counts.review}</div>
                    <div>Warn/Review</div>
                  </div>
                  <div className="rounded-xl bg-rose-50 p-2.5 text-rose-700">
                    <div className="text-lg font-semibold">{report.counts.fail}</div>
                    <div>Errors</div>
                  </div>
                  <div className="rounded-xl bg-blue-50 p-2.5 text-blue-700">
                    <div className="text-lg font-semibold">{report.counts.info}</div>
                    <div>CLI-Only</div>
                  </div>
                </div>
              </div>

              {/* Errors */}
              {errorFindings.length > 0 && (
                <div className="rounded-2xl border border-rose-200 bg-white p-4 shadow-xs">
                  <h3 className="text-sm font-semibold text-rose-800">Errors ({errorFindings.length})</h3>
                  <ul className="mt-3 space-y-2.5">
                    {errorFindings.map((item, idx) => (
                      <li key={`${item.code}-${idx}`} className="rounded-xl bg-rose-50 p-3 text-xs text-rose-900">
                        <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                          <span>{item.code} · {item.title}</span>
                          <span className="font-mono text-[10px] text-rose-700">{item.spec}</span>
                        </div>
                        <p className="mt-1 leading-relaxed">{item.message}</p>
                        {item.hint && <p className="mt-1 font-medium text-rose-800">Fix: {item.hint}</p>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Warnings */}
              {warnFindings.length > 0 && (
                <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-xs">
                  <h3 className="text-sm font-semibold text-amber-800">Warnings &amp; Review ({warnFindings.length})</h3>
                  <ul className="mt-3 space-y-2.5">
                    {warnFindings.map((item, idx) => (
                      <li key={`${item.code}-${idx}`} className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
                        <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                          <span>{item.code} · {item.title}</span>
                          <StatusBadge status={item.status} />
                        </div>
                        <p className="mt-1 leading-relaxed">{item.message}</p>
                        {item.hint && <p className="mt-1 font-medium text-amber-800">Hint: {item.hint}</p>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Passed + CLI Info */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <h3 className="text-sm font-semibold text-slate-900">Passed Checks ({passFindings.length})</h3>
                <ul className="mt-2.5 space-y-2">
                  {passFindings.map((item, idx) => (
                    <li key={`${item.code}-${idx}`} className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 text-xs">
                      <div>
                        <span className="font-semibold text-slate-900">{item.code} · {item.title}</span>
                        <p className="mt-0.5 text-slate-600">{item.message}</p>
                      </div>
                      <StatusBadge status="pass" />
                    </li>
                  ))}
                </ul>

                <h3 className="mt-4 text-sm font-semibold text-slate-900">Requires Official CLI ({infoFindings.length})</h3>
                <ul className="mt-2 space-y-2">
                  {infoFindings.map((item, idx) => (
                    <li key={`${item.code}-${idx}`} className="rounded-xl border border-blue-100 bg-blue-50/60 px-3 py-2 text-xs text-blue-900">
                      <span className="font-semibold">{item.code} · {item.title}:</span> {item.message}
                    </li>
                  ))}
                </ul>

                <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-slate-900 px-3 py-2 font-mono text-[11px] text-slate-100">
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

      {/* Formatted JSON Preview */}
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
