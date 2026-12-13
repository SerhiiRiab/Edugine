'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { saveLessonResult } from '@/lib/actions/lesson'
import type { MapEdge, MapState } from '@/lib/map/engine'
import { SPEAKING_CLUSTERS, suggestLessonChanges, type SpeakingMark } from '@/lib/map/lesson'

// Stage 6 lesson form (staff, English): speaking F1–F5, the changes they
// imply for the test clusters (each can be unticked), manual corrections.

export interface LessonFormCluster { code: string; name: string; state: MapState; checkMethod: 'test' | 'speaking' }

const STATE_LABEL: Record<MapState, string> = { knows: 'Knows', passive: 'Passive', border: 'Border', fog: 'Fog', fading: 'Fading' }
const STATE_DOT: Record<MapState, string> = { knows: 'bg-emerald-500', passive: 'bg-sky-500', border: 'bg-amber-500', fog: 'bg-slate-300', fading: 'bg-rose-500' }
const MARKS: { value: SpeakingMark; label: string; cls: string }[] = [
  { value: 'knows', label: '✅ Knows', cls: 'bg-emerald-600 border-emerald-600 text-white' },
  { value: 'border', label: '⚠️ Border', cls: 'bg-amber-500 border-amber-500 text-white' },
  { value: 'fog', label: '❌ Fog', cls: 'bg-slate-600 border-slate-600 text-white' },
]

function Dot({ s }: { s: MapState }) {
  return <span className={`inline-block w-2.5 h-2.5 rounded-full ${STATE_DOT[s]}`} title={STATE_LABEL[s]} />
}

export function LessonForm({ studentId, clusters, edges }: { studentId: string; clusters: LessonFormCluster[]; edges: MapEdge[] }) {
  const router = useRouter()
  const [speaking, setSpeaking] = useState<Partial<Record<string, SpeakingMark>>>({})
  const [unticked, setUnticked] = useState<Set<string>>(new Set())
  const [overrides, setOverrides] = useState<Record<string, MapState>>({})
  const [note, setNote] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()

  const byCode = useMemo(() => new Map(clusters.map(c => [c.code, c])), [clusters])
  const current = useMemo(() => Object.fromEntries(clusters.map(c => [c.code, c.state])), [clusters])
  const suggested = useMemo(() => suggestLessonChanges(edges, current, speaking), [edges, current, speaking])
  const testClusters = clusters.filter(c => c.checkMethod === 'test')

  const changedOverrides = Object.entries(overrides).filter(([code, s]) => current[code] !== s)
  const count = Object.keys(speaking).length + suggested.filter(s => !unticked.has(s.code)).length + changedOverrides.length

  function save() {
    setMsg(null)
    start(async () => {
      const res = await saveLessonResult(studentId, {
        speaking,
        apply: suggested.filter(s => !unticked.has(s.code)).map(s => s.code),
        overrides: Object.fromEntries(changedOverrides),
        note,
      })
      if (res.error) { setMsg({ ok: false, text: res.error }); return }
      setMsg({ ok: true, text: res.saved ? `Saved ${res.saved} change${res.saved === 1 ? '' : 's'} to the map.` : 'Nothing changed.' })
      setSpeaking({}); setUnticked(new Set()); setOverrides({}); setNote('')
      router.refresh()
    })
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-800">Lesson result</h2>
        <p className="text-sm text-slate-500 mt-1">
          Speaking outweighs the test: «knows» by the test but ⚠️/❌ in speaking → passive; passive / border but ✅ → knows.
        </p>
      </div>

      <section className="space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400">Speaking</h3>
        <ul className="space-y-2">
          {SPEAKING_CLUSTERS.map(f => {
            const c = byCode.get(f)
            return (
              <li key={f} className="flex flex-wrap items-center gap-2">
                <span className="w-64 text-sm text-slate-700"><span className="text-slate-400 mr-1">{f}</span>{c?.name ?? f}</span>
                {c && <span className="text-xs text-slate-400 inline-flex items-center gap-1 w-20"><Dot s={c.state} />{STATE_LABEL[c.state]}</span>}
                <div className="flex gap-1">
                  {MARKS.map(m => (
                    <button
                      key={m.value}
                      type="button"
                      onClick={() => setSpeaking(s => (s[f] === m.value ? { ...s, [f]: undefined } : { ...s, [f]: m.value }))}
                      className={`px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors ${
                        speaking[f] === m.value ? m.cls : 'border-slate-200 text-slate-600 hover:border-slate-400'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      {suggested.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400">What this changes on the map</h3>
          <ul className="space-y-1.5">
            {suggested.map(s => (
              <li key={s.code}>
                <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!unticked.has(s.code)}
                    onChange={e => setUnticked(u => { const n = new Set(u); if (e.target.checked) n.delete(s.code); else n.add(s.code); return n })}
                  />
                  <span className="text-slate-400">{s.code}</span> {byCode.get(s.code)?.name}
                  <span className="inline-flex items-center gap-1 text-xs"><Dot s={s.from} />{STATE_LABEL[s.from]} → <Dot s={s.to} />{STATE_LABEL[s.to]}</span>
                  <span className="text-xs text-slate-400">({s.because})</span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      )}

      <details className="group">
        <summary className="cursor-pointer text-sm font-semibold text-violet-700">
          Correct other clusters {changedOverrides.length > 0 && <span className="text-slate-500 font-normal">({changedOverrides.length} changed)</span>}
        </summary>
        <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
          {testClusters.map(c => {
            const value = overrides[c.code] ?? c.state
            const changed = value !== c.state
            return (
              <li key={c.code} className={`flex items-center gap-2 text-sm rounded-lg px-2 py-1 ${changed ? 'bg-violet-50' : ''}`}>
                <Dot s={c.state} />
                <span className="flex-1 min-w-0 truncate" title={c.name}><span className="text-slate-400 mr-1">{c.code}</span>{c.name}</span>
                <select
                  value={value}
                  onChange={e => setOverrides(o => ({ ...o, [c.code]: e.target.value as MapState }))}
                  className="px-2 py-1 rounded-md border border-slate-200 text-xs bg-white"
                >
                  {(Object.keys(STATE_LABEL) as MapState[]).map(s => <option key={s} value={s}>{STATE_LABEL[s]}</option>)}
                </select>
              </li>
            )
          })}
        </ul>
      </details>

      <textarea
        value={note}
        onChange={e => setNote(e.target.value)}
        placeholder="Note for the history (optional): what you saw in the lesson"
        rows={2}
        maxLength={1000}
        className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
      />

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={pending || count === 0}
          className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white text-sm font-semibold"
        >
          {pending ? 'Saving…' : count ? `Save ${count} change${count === 1 ? '' : 's'}` : 'Save'}
        </button>
        {msg && <span className={`text-sm ${msg.ok ? 'text-emerald-600' : 'text-red-600'}`}>{msg.text}</span>}
      </div>
    </div>
  )
}
