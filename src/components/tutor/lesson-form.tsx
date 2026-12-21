'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { saveLessonResult } from '@/lib/actions/lesson'
import type { MapState } from '@/lib/map/engine'
import { TUTOR_MARKS, tutorChanges, type ExerciseHint } from '@/lib/map/lesson'

// Stage 3a lesson form (staff, English; owner 2026-12-21: simple for the tutor
// and the student). The tutor marks only the skills they saw — any topic,
// four states; a topic follows its skills (lib/map/lesson.ts). After a live
// lesson (`focus`) only the lesson's skills are listed, with the exercise
// results as hints and their mark already picked; any other skill through
// «+ Another skill». On the student's page: search only.

export interface LessonFormSkill { code: string; canDo: string; level: string; state: MapState }
export interface LessonFormTopic { code: string; name: string; speaking: boolean; state: MapState; skills: LessonFormSkill[] }

const STATE_LABEL: Record<MapState, string> = { knows: 'Knows', passive: 'Passive', border: 'Border', fog: 'Not checked', fading: 'Fading' }
const STATE_HINT: Record<MapState, string> = {
  knows: 'uses it correctly', passive: 'recognises it, doesn’t use it yet', border: 'still learning it',
  fog: 'not checked yet', fading: 'knew it, now makes mistakes',
}
const STATE_DOT: Record<MapState, string> = { knows: 'bg-emerald-500', passive: 'bg-sky-500', border: 'bg-amber-500', fog: 'bg-slate-300', fading: 'bg-rose-500' }
const MARK_ON: Record<MapState, string> = {
  knows: 'bg-emerald-600 border-emerald-600 text-white', passive: 'bg-sky-600 border-sky-600 text-white',
  border: 'bg-amber-500 border-amber-500 text-white', fading: 'bg-rose-600 border-rose-600 text-white', fog: '',
}

function Dot({ s }: { s: MapState }) {
  return <span className={`inline-block w-2.5 h-2.5 rounded-full shrink-0 ${STATE_DOT[s]}`} title={`${STATE_LABEL[s]}: ${STATE_HINT[s]}`} />
}

function initialMarks(focus: string[] | undefined, hints: Record<string, ExerciseHint> | undefined): Record<string, MapState> {
  const out: Record<string, MapState> = {}
  for (const code of focus ?? []) { const m = hints?.[code]?.mark; if (m) out[code] = m }
  return out
}

export function LessonForm({ studentId, topics, focus, hints, sessionId, onSaved }: {
  studentId: string
  topics: LessonFormTopic[]
  /** The lesson's skills (after a live lesson); none = search only. */
  focus?: string[]
  hints?: Record<string, ExerciseHint>
  sessionId?: string
  onSaved?: () => void
}) {
  const router = useRouter()
  const [marks, setMarks] = useState<Record<string, MapState>>(() => initialMarks(focus, hints))
  const [query, setQuery] = useState('')
  const [more, setMore] = useState(!focus?.length)
  const [note, setNote] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()

  const index = useMemo(() => {
    const clusterOf = new Map<string, string>()
    const nodesOf = new Map<string, string[]>()
    const skill = new Map<string, LessonFormSkill & { topic: string }>()
    for (const t of topics) {
      nodesOf.set(t.code, t.skills.map(s => s.code))
      for (const s of t.skills) { clusterOf.set(s.code, t.code); skill.set(s.code, { ...s, topic: t.name }) }
    }
    return {
      clusterOf, nodesOf, skill,
      nodeStates: new Map(topics.flatMap(t => t.skills.map(s => [s.code, s.state] as const))),
      clusterStates: new Map(topics.map(t => [t.code, t.state] as const)),
      topicName: new Map(topics.map(t => [t.code, t.name])),
    }
  }, [topics])

  const changes = useMemo(() => tutorChanges(marks, index, index.nodeStates, index.clusterStates), [marks, index])
  const topicMoves = changes.filter(c => c.scope === 'cluster')
  const marked = Object.keys(marks)

  const q = query.trim().toLowerCase()
  const shown = new Set(focus ?? [])
  const found = q
    ? [...index.skill.values()].filter(s => !shown.has(s.code) && `${s.code} ${s.canDo} ${s.topic}`.toLowerCase().includes(q)).slice(0, 40)
    : []

  function toggle(code: string, state: MapState) {
    setMarks(m => {
      const n = { ...m }
      if (n[code] === state) delete n[code]
      else n[code] = state
      return n
    })
  }

  function save() {
    setMsg(null)
    start(async () => {
      const res = await saveLessonResult(studentId, { marks, note, sessionId })
      if (res.error) { setMsg({ ok: false, text: res.error }); return }
      setMsg({ ok: true, text: res.saved ? `Saved: ${res.saved} skill${res.saved === 1 ? '' : 's'} updated on the map.` : 'Nothing changed: the map already shows this.' })
      setMarks({}); setNote(''); setQuery('')
      router.refresh()
      onSaved?.()
    })
  }

  const row = (s: LessonFormSkill, topic?: string) => (
    <li key={s.code} className={`flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5 ${marks[s.code] ? 'bg-violet-50 -mx-2 px-2 rounded-lg' : ''}`}>
      <Dot s={s.state} />
      <span className="flex-1 min-w-[14rem] text-sm text-slate-700">
        {s.canDo} <span className="text-xs text-slate-400">· {s.level}{topic ? ` · ${topic}` : ''}</span>
        {hints?.[s.code] && (
          <span className="block text-xs text-violet-600">
            Exercises: {hints[s.code].correct}/{hints[s.code].total} right{hints[s.code].mark ? ` → ${STATE_LABEL[hints[s.code].mark!]}?` : ''}
          </span>
        )}
      </span>
      <span className="flex gap-1">
        {TUTOR_MARKS.map(st => (
          <button key={st} type="button" onClick={() => toggle(s.code, st)} title={STATE_HINT[st]} aria-pressed={marks[s.code] === st}
            className={`px-2 py-1 rounded-md border text-xs font-semibold transition-colors ${marks[s.code] === st ? MARK_ON[st] : 'border-slate-200 text-slate-600 hover:border-slate-400'}`}>
            {STATE_LABEL[st]}
          </button>
        ))}
      </span>
    </li>
  )

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-800">{focus ? 'Update the map after this lesson' : 'Update the map'}</h2>
        <p className="text-sm text-slate-500 mt-1">
          {focus
            ? 'The skills this lesson trains. Marks from the exercises are picked already: change what you saw differently, then save. A topic follows its skills.'
            : 'Find a skill and mark what you saw; leave the rest. A topic follows its skills.'}
        </p>
      </div>

      {focus && (focus.length ? (
        <ul className="divide-y divide-slate-100">
          {focus.map(code => { const s = index.skill.get(code); return s ? row(s, s.topic) : null })}
        </ul>
      ) : (
        <p className="text-sm text-slate-500">This lesson has no map codes yet: find the skills below.</p>
      ))}

      {more ? (
        <div className="space-y-2">
          <input
            type="search" value={query} onChange={e => setQuery(e.target.value)} autoFocus={!!focus?.length}
            placeholder="Find a skill: present perfect, meetings, phrasal verbs, F9…"
            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
          />
          {q && (found.length
            ? <ul className="divide-y divide-slate-100">{found.map(s => row(s, s.topic))}</ul>
            : <p className="text-sm text-slate-500">No skill matches «{query}».</p>)}
        </div>
      ) : (
        <button type="button" onClick={() => setMore(true)} className="text-sm font-medium text-violet-700 hover:underline">
          + Another skill
        </button>
      )}

      {marked.length > 0 && (
        <section className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-sm">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400">You marked</h3>
          <ul className="space-y-1">
            {marked.map(code => {
              const s = index.skill.get(code)!
              return (
                <li key={code} className="flex items-center gap-2 text-slate-700">
                  <Dot s={s.state} /> → <Dot s={marks[code]} />
                  <span className="flex-1">{s.canDo}</span>
                  <b className="text-xs">{STATE_LABEL[marks[code]]}</b>
                  <button type="button" onClick={() => toggle(code, marks[code])} className="text-xs text-slate-400 hover:text-red-600" aria-label="Remove">✕</button>
                </li>
              )
            })}
          </ul>
          {topicMoves.length > 0 && (
            <p className="text-xs text-slate-500 pt-1">
              Topics: {topicMoves.map(c => `${index.topicName.get(c.code)} ${STATE_LABEL[c.prev]} → ${STATE_LABEL[c.state]}`).join(' · ')}
            </p>
          )}
        </section>
      )}

      <textarea
        value={note} onChange={e => setNote(e.target.value)} rows={2} maxLength={1000}
        placeholder="Note for the history (optional): what you saw in the lesson"
        className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
      />

      <div className="flex items-center gap-3">
        <button type="button" onClick={save} disabled={pending || (marked.length === 0 && !sessionId)}
          className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white text-sm font-semibold">
          {pending ? 'Saving…' : marked.length ? `Save ${marked.length} skill${marked.length === 1 ? '' : 's'}` : sessionId ? 'Nothing to change' : 'Save'}
        </button>
        {msg && <span className={`text-sm ${msg.ok ? 'text-emerald-600' : 'text-red-600'}`}>{msg.text}</span>}
      </div>
    </div>
  )
}
