'use client'

import { useState, useTransition } from 'react'
import { Copy, KeyRound } from 'lucide-react'
import { toast } from 'sonner'
import { createApiKey, revokeApiKey } from '@/lib/actions/lesson-import'

export interface ApiKeyRow {
  id: string
  name: string
  prefix: string
  created_at: string
  last_used_at: string | null
}

const fmt = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

/** Personal API keys for POST /api/import/lesson (docs/lesson-import.md). */
export function ApiKeysSection({ keys }: { keys: ApiKeyRow[] }) {
  const [name, setName] = useState('')
  const [fresh, setFresh] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [pending, start] = useTransition()

  function create(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    start(async () => {
      const res = await createApiKey(name)
      if (res.error || !res.key) { setError(res.error ?? 'Could not create the key.'); return }
      setFresh(res.key)
      setName('')
    })
  }

  function revoke(id: string, label: string) {
    if (!confirm(`Revoke "${label}"? Anything using it stops working at once.`)) return
    start(async () => {
      const res = await revokeApiKey(id)
      if (res.error) toast.error(res.error)
      else toast.success('Key revoked')
    })
  }

  return (
    <div id="api-keys" className="scroll-mt-24 bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-5">
      <div>
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400">API keys</h2>
        <p className="text-sm text-slate-500 mt-2">
          A key lets a script or an assistant import whole lessons into your account
          (<code className="text-xs">POST /api/import/lesson</code>). Lessons arrive as private drafts. Treat a key like a password.
        </p>
      </div>

      {fresh && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-2">
          <p className="text-sm font-semibold text-slate-800">Copy your key now — it won&apos;t be shown again.</p>
          <div className="flex gap-2">
            <code className="flex-1 min-w-0 break-all text-xs bg-white border border-emerald-200 rounded-lg px-3 py-2">{fresh}</code>
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(fresh).then(() => toast.success('Copied'))}
              className="shrink-0 inline-flex items-center gap-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
            >
              <Copy className="w-4 h-4" />Copy
            </button>
          </div>
          <button type="button" onClick={() => setFresh(null)} className="text-xs text-slate-500 hover:underline">Done</button>
        </div>
      )}

      <form onSubmit={create} className="flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          placeholder='Key name, e.g. "Claude"'
          className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
        />
        <button
          type="submit"
          disabled={pending || !name.trim()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white text-sm font-semibold"
        >
          <KeyRound className="w-4 h-4" />Create key
        </button>
      </form>
      {error && <p className="text-sm text-red-500">{error}</p>}

      {keys.length > 0 && (
        <ul className="divide-y divide-slate-100 border border-slate-100 rounded-xl">
          {keys.map((k) => (
            <li key={k.id} className="flex items-center gap-3 px-4 py-3 text-sm">
              <div className="flex-1 min-w-0">
                <p className="font-medium text-slate-800 truncate">{k.name}</p>
                <p className="text-xs text-slate-400">
                  <code>{k.prefix}…</code> · created {fmt(k.created_at)} · {k.last_used_at ? `last used ${fmt(k.last_used_at)}` : 'never used'}
                </p>
              </div>
              <button
                type="button"
                disabled={pending}
                onClick={() => revoke(k.id, k.name)}
                className="text-xs font-semibold text-red-500 hover:text-red-700 disabled:opacity-40"
              >
                Revoke
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
