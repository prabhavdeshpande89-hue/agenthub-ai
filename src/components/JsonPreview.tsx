import { Check, Copy } from 'lucide-react'
import { useState } from 'react'

interface JsonPreviewProps {
  content: string
  title?: string
  maxHeightClass?: string
}

export function JsonPreview({ content, title = 'Formatted JSON', maxHeightClass = 'max-h-96' }: JsonPreviewProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">{title}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50 hover:text-slate-900"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className={`custom-scrollbar overflow-auto bg-slate-50/50 p-4 font-mono text-xs leading-relaxed text-slate-800 ${maxHeightClass}`}>
        <code>{content}</code>
      </pre>
    </div>
  )
}
