'use client'

// Case Study, the student's screen (English, like every live panel): the case
// on top, then the stages the teacher has opened — each with its task, useful
// phrases and a notes box. Notes go to the host as `case_study_note` (after a
// short pause in typing); the host keeps them in the shared state.

import { useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { Briefcase, Lock, Megaphone, CheckCircle2, ChevronDown } from 'lucide-react'
import type { CaseStudyItem, CaseStudyState } from './types'
import { CASE_LIMITS, noteOf, readCaseStudy, spotlightNote } from './core'

export interface CaseStudyPlayerPanelProps {
  participantId: string
  nickname: string
  state: CaseStudyState
  items: CaseStudyItem[]
  channelRef: React.RefObject<RealtimeChannel | null>
  activityIndex: number
}

const SEND_AFTER_MS = 700

export function CaseStudyPlayerPanel({ participantId, nickname, state, items, channelRef, activityIndex }: CaseStudyPlayerPanelProps) {
  const { caseItem, stages } = readCaseStudy(items)
  // Local drafts win over the state while the student types.
  const [drafts, setDrafts] = useState<Record<number, string>>({})
  const timers = useRef<Record<number, ReturnType<typeof setTimeout>>>({})
  const [caseOpen, setCaseOpen] = useState(true)
  const lastOpen = useRef(state.open)

  // A new stage opens: fold the case away so the new task is in view.
  useEffect(() => {
    if (state.open > lastOpen.current) {
      setCaseOpen(false)
      document.getElementById(`case-stage-${state.open - 1}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
    lastOpen.current = state.open
  }, [state.open])

  useEffect(() => () => { for (const t of Object.values(timers.current)) clearTimeout(t) }, [])

  function send(stage: number, text: string) {
    channelRef.current?.send({
      type: 'broadcast',
      event: 'case_study_note',
      payload: { participantId, nickname, stage, text, activityIndex },
    })
  }

  function onType(stage: number, text: string) {
    const value = text.slice(0, CASE_LIMITS.note)
    setDrafts(d => ({ ...d, [stage]: value }))
    clearTimeout(timers.current[stage])
    timers.current[stage] = setTimeout(() => send(stage, value), SEND_AFTER_MS)
  }

  function flush(stage: number) {
    if (timers.current[stage] === undefined) return
    clearTimeout(timers.current[stage])
    delete timers.current[stage]
    send(stage, drafts[stage] ?? '')
  }

  const shown = spotlightNote(state)

  return (
    <div className="flex-1 flex flex-col overflow-y-auto p-4 gap-4 max-w-2xl w-full mx-auto">
      {shown && (
        <div className="bg-amber-400/15 border-2 border-amber-400/60 rounded-2xl p-4 space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wide text-amber-300 flex items-center gap-1.5">
            <Megaphone className="w-3.5 h-3.5" /> On screen · {shown.name} · stage {shown.stage + 1}
          </p>
          <p className="text-white text-base leading-relaxed whitespace-pre-wrap">{shown.text}</p>
        </div>
      )}

      {caseItem && (
        <div className="bg-slate-800 border border-amber-500/30 rounded-2xl overflow-hidden">
          <button type="button" onClick={() => setCaseOpen(o => !o)}
            className="w-full flex items-center gap-3 px-4 py-3 text-left">
            <span className="w-9 h-9 rounded-xl bg-amber-500/20 flex items-center justify-center shrink-0">
              <Briefcase className="w-5 h-5 text-amber-300" />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-[10px] font-bold uppercase tracking-wide text-amber-300">The case</span>
              <span className="block text-lg font-black text-white leading-tight">{caseItem.title}</span>
            </span>
            <ChevronDown className={`w-5 h-5 text-slate-400 transition-transform ${caseOpen ? 'rotate-180' : ''}`} />
          </button>
          {caseOpen && (
            <div className="px-4 pb-4 space-y-3">
              <p className="text-slate-200 leading-relaxed whitespace-pre-wrap">{caseItem.situation}</p>
              {caseItem.facts && caseItem.facts.length > 0 && (
                <ul className="grid gap-1.5 sm:grid-cols-2">
                  {caseItem.facts.map((f, i) => (
                    <li key={i} className="bg-slate-900/60 rounded-lg px-3 py-2 text-sm text-slate-200 border border-slate-700">{f}</li>
                  ))}
                </ul>
              )}
              {caseItem.role && <p className="text-sm font-semibold text-amber-200">{caseItem.role}</p>}
            </div>
          )}
        </div>
      )}

      {stages.map((stage, i) => {
        const open = i < state.open
        const current = i === state.open - 1 && !state.finished
        if (!open) {
          return (
            <div key={i} className="flex items-center gap-3 rounded-2xl border border-dashed border-slate-700 px-4 py-3 text-slate-500">
              <Lock className="w-4 h-4 shrink-0" />
              <span className="text-sm"><span className="font-bold">Stage {i + 1}</span> · {stage.title} — the teacher opens it</span>
            </div>
          )
        }
        const value = drafts[i] ?? noteOf(state, participantId, i)
        return (
          <details key={i} id={`case-stage-${i}`} open={current || undefined}
            className={`group rounded-2xl border overflow-hidden ${current ? 'bg-slate-800 border-violet-500/50' : 'bg-slate-800/60 border-slate-700'}`}>
            <summary className="list-none cursor-pointer flex items-center gap-3 px-4 py-3">
              <span className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-black shrink-0 ${current ? 'bg-violet-500 text-white' : 'bg-slate-700 text-slate-300'}`}>{i + 1}</span>
              <span className="flex-1 font-bold text-white">{stage.title}</span>
              {!current && value.trim() && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
              <ChevronDown className="w-4 h-4 text-slate-400 group-open:rotate-180 transition-transform" />
            </summary>
            <div className="px-4 pb-4 space-y-3">
              <p className="text-white text-lg font-semibold leading-snug">{stage.task}</p>
              {stage.phrases && stage.phrases.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {stage.phrases.map((p, k) => (
                    <span key={k} className="px-2.5 py-1 rounded-full bg-violet-500/15 border border-violet-400/30 text-violet-200 text-sm">{p}</span>
                  ))}
                </div>
              )}
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{state.finished ? 'Your notes' : 'Your notes · your teacher sees them'}</p>
              <textarea
                value={value}
                onChange={e => onType(i, e.target.value)}
                onBlur={() => flush(i)}
                readOnly={state.finished}
                rows={3}
                maxLength={CASE_LIMITS.note}
                placeholder={state.finished ? '' : 'Your ideas…'}
                className="w-full rounded-xl bg-slate-900 border border-slate-600 focus:border-violet-400 focus:outline-none text-white placeholder:text-slate-500 px-3 py-2 text-base leading-relaxed resize-y"
              />
            </div>
          </details>
        )
      })}

      {state.finished && (
        <div className="bg-emerald-500/10 border border-emerald-500/40 rounded-2xl p-4 text-center">
          <p className="text-emerald-300 font-bold">Case closed — well done!</p>
          <p className="text-slate-400 text-sm">Waiting for the next activity…</p>
        </div>
      )}
    </div>
  )
}
