import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  Plus,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { StatusBadge } from './StatusBadge'
import {
  buildRegisteredAgentFromDiscovery,
  discoverAgentSite,
  normalizeNetworkUrl,
  parseTargetUrl,
} from '../services/discoveryService'
import type { DiscoveryFetchResult } from '../services/discoveryService'
import type { RegisteredAgent } from '../types/agentic'
import type { RuntimeConsentInfo } from '../types/runtime'

interface RegisterAgentDrawerProps {
  open: boolean
  existingNetworkUrls: Set<string>
  onClose: () => void
  onRequestConsent: (info: RuntimeConsentInfo) => Promise<'allow' | 'always' | 'decline'>
  onRegister: (agent: RegisteredAgent) => { added: boolean; reason?: string }
  onLogDiscoveryError: (target: string, durationMs: number, error?: string) => void
  onRegisteredSuccess: (agent: RegisteredAgent) => void
}

export function RegisterAgentDrawer({
  open,
  existingNetworkUrls,
  onClose,
  onRequestConsent,
  onRegister,
  onLogDiscoveryError,
  onRegisteredSuccess,
}: RegisterAgentDrawerProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [urlInput, setUrlInput] = useState('')
  const [step, setStep] = useState<'idle' | 'fetching' | 'preview' | 'error' | 'done'>('idle')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [corsHint, setCorsHint] = useState(false)
  const [fetchResult, setFetchResult] = useState<DiscoveryFetchResult | null>(null)
  const [candidate, setCandidate] = useState<RegisteredAgent | null>(null)
  const [regOutcome, setRegOutcome] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null)

  useEffect(() => {
    if (!open) return
    inputRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  const isDuplicate = candidate
    ? existingNetworkUrls.has(normalizeNetworkUrl(candidate.networkUrl))
    : false

  const resetForm = () => {
    setUrlInput('')
    setStep('idle')
    setErrorMsg(null)
    setCorsHint(false)
    setFetchResult(null)
    setCandidate(null)
    setRegOutcome(null)
  }

  const handleFetchPreview = async (event: FormEvent) => {
    event.preventDefault()
    const trimmed = urlInput.trim()
    setErrorMsg(null)
    setCorsHint(false)
    setFetchResult(null)
    setCandidate(null)
    setRegOutcome(null)

    if (!trimmed) {
      setStep('error')
      setErrorMsg('Enter a public HTTPS site, manifest, or network URL.')
      return
    }

    let parsed: ReturnType<typeof parseTargetUrl>
    try {
      parsed = parseTargetUrl(trimmed)
    } catch (err) {
      setStep('error')
      setErrorMsg(err instanceof Error ? err.message : 'Invalid URL format.')
      return
    }

    // Preserve MVP Profile 0.3 §3.2 explicit consent before contacting external origins.
    const targetOrigin = new URL(parsed.manifestUrl).origin
    if (typeof window !== 'undefined' && targetOrigin !== window.location.origin) {
      const decision = await onRequestConsent({
        kind: 'network',
        peerLabel: new URL(parsed.manifestUrl).hostname,
        peerOrigin: targetOrigin,
        requestText: `Fetch public agent-manifest.json and declared network JSON from ${parsed.manifestUrl} to preview before registration (credentials omitted). Your API key will NOT be sent.`,
      })
      if (decision === 'decline') {
        setStep('error')
        setErrorMsg(`Consent declined. No network request was sent to ${targetOrigin}.`)
        return
      }
    }

    setStep('fetching')
    const result = await discoverAgentSite(trimmed)
    if (!result.ok) {
      setStep('error')
      setErrorMsg(result.error || 'Could not fetch agent manifest from the supplied URL.')
      setCorsHint(Boolean(result.corsHint))
      onLogDiscoveryError(targetOrigin, result.durationMs, result.error)
      return
    }

    const built = buildRegisteredAgentFromDiscovery(result)
    if (!built) {
      setStep('error')
      setErrorMsg('Manifest was fetched, but could not construct a valid registry entry.')
      return
    }

    setFetchResult(result)
    setCandidate(built)
    setStep('preview')
  }

  const handleConfirmRegister = () => {
    if (!candidate) return
    const outcome = onRegister(candidate)
    if (!outcome.added) {
      setRegOutcome({
        tone: 'warn',
        text: outcome.reason || 'Fetch succeeded, but this network URL is already registered (duplicate prevented).',
      })
      return
    }
    setStep('done')
    setRegOutcome({
      tone: 'ok',
      text: `Registered "${candidate.name}" (${candidate.networkName}) into your browser-local registry.`,
    })
    onRegisteredSuccess(candidate)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="register-drawer-title"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-[#334155] dark:bg-[#0F172A]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-[#334155]">
          <div>
            <h2
              id="register-drawer-title"
              className="text-lg font-semibold text-slate-900 dark:text-[#F1F5F9]"
            >
              Register Agent Network
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#94A3B8]">
              Fetch and preview <code className="font-mono text-[11px]">agent-manifest.json</code> before adding it to your local registry (§3.2).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close registration drawer"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#1E293B] dark:hover:text-[#F1F5F9]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="custom-scrollbar flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Step 1: URL Form */}
          <form onSubmit={(e) => void handleFetchPreview(e)} className="space-y-3">
            <div>
              <label
                htmlFor="registry-url-input"
                className="block text-xs font-semibold text-slate-700 dark:text-[#CBD5E1]"
              >
                Public Network URL
              </label>
              <div className="relative mt-1.5">
                <Globe className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="registry-url-input"
                  ref={inputRef}
                  type="text"
                  value={urlInput}
                  onChange={(e) => {
                    setUrlInput(e.target.value)
                    if (step === 'error') setStep('idle')
                    setErrorMsg(null)
                  }}
                  placeholder="https://example.org/my_network"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-10 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9]"
                />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500 dark:text-[#94A3B8]">
                External origins always trigger the consent gate with <code className="font-mono">credentials: &quot;omit&quot;</code>. API keys are never sent.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={step === 'fetching'}
                className="inline-flex h-9.5 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-60 dark:bg-[#3B82F6] dark:hover:bg-blue-600"
              >
                {step === 'fetching' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                {step === 'fetching' ? 'Fetching Manifest…' : 'Fetch & Preview'}
              </button>
              {(urlInput || candidate || errorMsg) && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="inline-flex h-9.5 items-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9]"
                >
                  Reset
                </button>
              )}
            </div>
          </form>

          {/* Error state */}
          {step === 'error' && errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium">{errorMsg}</p>
                {corsHint && (
                  <p className="mt-1 text-[11px] opacity-90">
                    Ensure the remote server responds with <code className="font-mono">Access-Control-Allow-Origin: *</code>.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Metadata Preview */}
          {candidate && fetchResult && (step === 'preview' || step === 'done') && (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-[#334155] dark:bg-[#1E293B]">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                      {candidate.name}
                    </h3>
                    <StatusBadge status="pending" label="Fetched Live" />
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-[#94A3B8]">
                    {candidate.networkName} · {fetchResult.durationMs}ms
                  </p>
                </div>
                {isDuplicate && step !== 'done' && (
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10.5px] font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                    Duplicate URL
                  </span>
                )}
              </div>

              <p className="text-xs leading-relaxed text-slate-600 dark:text-[#CBD5E1]">
                {candidate.description}
              </p>

              <dl className="grid gap-2.5 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-[10.5px] font-semibold text-slate-500 uppercase dark:text-[#94A3B8]">
                    Front Agent
                  </dt>
                  <dd className="mt-0.5 font-mono text-slate-900 dark:text-[#F1F5F9]">
                    {candidate.frontMan}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10.5px] font-semibold text-slate-500 uppercase dark:text-[#94A3B8]">
                    Peer Policy
                  </dt>
                  <dd className="mt-0.5 capitalize text-slate-900 dark:text-[#F1F5F9]">
                    {candidate.peerMode}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10.5px] font-semibold text-slate-500 uppercase dark:text-[#94A3B8]">
                    Bridge Sharing
                  </dt>
                  <dd className="mt-0.5 text-slate-900 dark:text-[#F1F5F9]">
                    {candidate.sharesBridge ? 'Declared' : 'Not declared'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10.5px] font-semibold text-slate-500 uppercase dark:text-[#94A3B8]">
                    Declared Agents
                  </dt>
                  <dd className="mt-0.5 font-mono text-slate-900 dark:text-[#F1F5F9]">
                    {candidate.agentCount}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap gap-3 border-t border-slate-200/80 pt-3 text-[11px] dark:border-[#334155]">
                <a
                  href={fetchResult.manifestUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-blue-700 hover:underline dark:text-blue-400"
                >
                  agent-manifest.json
                  <ExternalLink className="h-3 w-3" />
                </a>
                {fetchResult.networkJsonUrl && (
                  <a
                    href={fetchResult.networkJsonUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-blue-700 hover:underline dark:text-blue-400"
                  >
                    network JSON
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>

              {isDuplicate && step !== 'done' && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                  Fetch succeeded, but this exact network URL is already registered. Duplicate entries are blocked.
                </p>
              )}

              {step === 'preview' && (
                <button
                  type="button"
                  onClick={handleConfirmRegister}
                  disabled={isDuplicate}
                  className="inline-flex h-9.5 w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  {isDuplicate ? 'Already Registered' : 'Confirm & Register Locally'}
                </button>
              )}
            </div>
          )}

          {/* Registration Outcome */}
          {regOutcome && (
            <div
              role="status"
              className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
                regOutcome.tone === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200'
                  : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200'
              }`}
            >
              {regOutcome.tone === 'ok' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <div className="space-y-2">
                <p className="font-medium">{regOutcome.text}</p>
                {regOutcome.tone === 'ok' && candidate && (
                  <div className="flex flex-wrap gap-2">
                    <Link
                      to={`/validator?url=${encodeURIComponent(candidate.manifestUrl)}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 ring-1 ring-inset ring-slate-200 hover:bg-slate-50 dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:ring-[#334155]"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                      Validate Now
                    </Link>
                    <button
                      type="button"
                      onClick={onClose}
                      className="inline-flex items-center rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                    >
                      Done
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
