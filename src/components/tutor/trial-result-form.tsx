'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Send } from 'lucide-react'
import { sendTrialResult } from '@/lib/actions/trial-results'
import { MAX_GAPS, RESULT_LEVELS } from '@/lib/trial/result-core'

// Stage 4б, staff (English): after the trial lesson, send the student their
// result — level, up to 3 gaps, a school program and a package. The student
// opens it in their cabinet (and by email) and presses «Записатися» / «Хочу дзвінок».

const select = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300'

export function TrialResultForm(p: {
  studentId: string
  suggestedLevel: string | null
  suggestedGaps: string[]
  clusters: { code: string; name: string }[]
  programs: { id: string; title: string; lessonCount: number }[]
  packages: { id: string; name: string; price: string | null }[]
  last: { sentAt: string; stage: string; views: number } | null
}) {
  const router = useRouter()
  const [open, setOpen] = useState(!p.last)
  const [level, setLevel] = useState(p.suggestedLevel ?? '')
  const [gaps, setGaps] = useState<string[]>(() => [...p.suggestedGaps.slice(0, MAX_GAPS), '', '', ''].slice(0, MAX_GAPS))
  const [programId, setProgramId] = useState('')
  const [packageId, setPackageId] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()

  const fmt = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold text-slate-800">Trial lesson result</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            First mark what you heard on the map (lesson form below), then send the result. The student sees it in their cabinet and by email,
            with «Записатися» and «Хочу дзвінок».
          </p>
        </div>
        {p.last && (
          <div className="text-xs text-right text-slate-600">
            Sent {fmt(p.last.sentAt)} · <b>{p.last.stage}</b>
            {p.last.views > 0 && <> · opened {p.last.views}×</>}
            {!open && (
              <button type="button" onClick={() => setOpen(true)} className="block ml-auto mt-1 font-medium text-violet-700 hover:underline">
                Send a new result
              </button>
            )}
          </div>
        )}
      </div>

      {open && (
        <form
          className="space-y-3"
          onSubmit={e => {
            e.preventDefault()
            start(async () => {
              setMsg(null)
              const res = await sendTrialResult(p.studentId, { level, gaps: gaps.filter(Boolean), programId, packageId })
              if (!res.ok) { setMsg({ ok: false, text: res.error }); return }
              setMsg({ ok: true, text: res.emailed ? 'Sent. The student got an email too.' : `Sent to the cabinet. Email not sent${res.reason ? `: ${res.reason}` : ''}.` })
              setOpen(false)
              router.refresh()
            })
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-sm">
              <span className="text-slate-600">Level {p.suggestedLevel && <span className="text-slate-400">(map suggests {p.suggestedLevel})</span>}</span>
              <select value={level} onChange={e => setLevel(e.target.value)} className={select}>
                <option value="">Don’t show a level</option>
                {RESULT_LEVELS.map(l => <option key={l} value={l}>{l}</option>)}
              </select>
            </label>
            <div className="space-y-1 text-sm">
              <span className="text-slate-600">Gaps to work on first <span className="text-slate-400">(from the map’s next steps)</span></span>
              {gaps.map((g, i) => (
                <select
                  key={i}
                  value={g}
                  onChange={e => setGaps(prev => prev.map((x, j) => (j === i ? e.target.value : x)))}
                  className={select}
                >
                  <option value="">—</option>
                  {p.clusters.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
                </select>
              ))}
            </div>
            <label className="space-y-1 text-sm">
              <span className="text-slate-600">Recommended program</span>
              <select value={programId} onChange={e => setProgramId(e.target.value)} className={select}>
                <option value="">None</option>
                {p.programs.map(pr => <option key={pr.id} value={pr.id}>{pr.title} ({pr.lessonCount} lessons)</option>)}
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-slate-600">Package</span>
              <select value={packageId} onChange={e => setPackageId(e.target.value)} className={select}>
                <option value="">None</option>
                {p.packages.map(pk => <option key={pk.id} value={pk.id}>{pk.name}{pk.price ? ` — ${pk.price}` : ''}</option>)}
              </select>
              {p.packages.length === 0 && <span className="text-xs text-slate-400">No packages yet: an admin adds them in School → Packages.</span>}
            </label>
          </div>
          <div className="flex items-center gap-3">
            <button type="submit" disabled={pending} className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-50">
              <Send className="w-4 h-4" /> {pending ? 'Sending…' : 'Send result to student'}
            </button>
            {p.last && <button type="button" onClick={() => setOpen(false)} className="text-sm text-slate-500 hover:underline">Cancel</button>}
          </div>
        </form>
      )}
      {msg && <p className={`text-sm ${msg.ok ? 'text-emerald-700' : 'text-rose-600'}`}>{msg.text}</p>}
    </section>
  )
}
