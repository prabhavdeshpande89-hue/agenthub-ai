/**
 * Pure, zero-dependency diagnostic helper for local runtime compilation failures.
 * Runs ONLY after a same-origin load/compile error so opaque browser errors like
 * "Failed to fetch" report the exact failing resource, HTTP status, content type,
 * redirect behavior, or Vercel Deployment Protection (SSO cookie stripping) hint.
 */

export const LOCAL_DIAGNOSTIC_ASSETS: ReadonlyArray<{
  path: string
  expectedType: 'json' | 'js'
}> = [
  { path: '/runtime/index.js', expectedType: 'js' },
  { path: '/agent-manifest.json', expectedType: 'json' },
  { path: '/agenthub.network.json', expectedType: 'json' },
  { path: '/links.json', expectedType: 'json' },
  { path: '/site-actions.js', expectedType: 'js' },
]

export async function diagnoseLocalRuntimeFailure(
  originBase: string,
  originalMessage: string,
  fetchImpl: typeof fetch = globalThis.fetch,
): Promise<string> {
  const base = originBase.replace(/\/$/, '')
  const findings: string[] = []

  for (const asset of LOCAL_DIAGNOSTIC_ASSETS) {
    const url = `${base}${asset.path}`
    try {
      const resp = await fetchImpl(url, {
        method: 'GET',
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'manual',
      })

      if (resp.type === 'opaqueredirect' || (resp.status >= 300 && resp.status < 400)) {
        findings.push(
          `${asset.path} redirected (HTTP ${resp.status || 'opaque'}) with credentials: "omit" — check Vercel Deployment Protection / SSO or trailing-slash redirects.`,
        )
        break
      }

      const contentType = (resp.headers.get('content-type') || '').toLowerCase()
      if (!resp.ok) {
        findings.push(`${asset.path} returned HTTP ${resp.status} (${contentType || 'no content-type'}).`)
        break
      }
      if (contentType.includes('text/html')) {
        findings.push(
          `${asset.path} returned text/html (SPA fallback) instead of ${asset.expectedType.toUpperCase()} — check hosting rewrites.`,
        )
        break
      }
    } catch (probeErr) {
      let sameOriginReachable = false
      try {
        const retry = await fetchImpl(url, {
          method: 'GET',
          credentials: 'same-origin',
          cache: 'no-store',
        })
        sameOriginReachable =
          retry.ok && !(retry.headers.get('content-type') || '').toLowerCase().includes('text/html')
      } catch {
        sameOriginReachable = false
      }
      if (sameOriginReachable) {
        findings.push(
          `${asset.path} failed with credentials: "omit" but succeeded with same-origin credentials — likely blocked by Vercel Deployment Protection / SSO authentication.`,
        )
      } else {
        const detail = probeErr instanceof Error ? probeErr.message : String(probeErr)
        findings.push(
          `${asset.path} (${url}) could not be fetched: ${detail}. Check network connectivity, browser extensions/ad blockers, proxy rules, or deployment protection.`,
        )
      }
      break
    }
  }

  if (findings.length === 0) {
    return originalMessage
  }
  return `${originalMessage} — ${findings[0]}`
}
