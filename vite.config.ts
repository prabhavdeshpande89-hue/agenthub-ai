import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'

const PUBLIC_CORS_PATHS = new Set([
  '/agent-manifest.json',
  '/agenthub.network.json',
  '/links.json',
  '/agent-mcp.json',
  '/.well-known/nsdeploy.json',
  '/.well-known/nsdeploy-agent.json',
])

const WORKER_CSP = "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'"

function applySpecHeaders(
  url: string | undefined,
  setHeader: (name: string, value: string) => void,
) {
  const pathname = (url ?? '').split('?')[0]
  if (PUBLIC_CORS_PATHS.has(pathname)) {
    setHeader('Access-Control-Allow-Origin', '*')
  } else if (pathname === '/runtime/sandbox-worker.js') {
    setHeader('Content-Security-Policy', WORKER_CSP)
  }
}

function openAgenticWebHeadersPlugin(): Plugin {
  return {
    name: 'open-agentic-web-headers',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        applySpecHeaders(req.url, (name, value) => res.setHeader(name, value))
        next()
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        applySpecHeaders(req.url, (name, value) => res.setHeader(name, value))
        next()
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [tailwindcss(), react(), openAgenticWebHeadersPlugin()],
})
