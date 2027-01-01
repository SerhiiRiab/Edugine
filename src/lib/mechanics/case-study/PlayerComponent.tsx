'use client'

// Case Study, the student's screen (English, like every live panel).
// Tabs instead of one long page (owner, 2027-01-01): «The case», «Task N»,
// «Phrases», «Earlier», «Help» — one part on screen at a time, so a student
// can flip to the conditions while writing. The notes box stays under the
// tabs for the open stage. A new stage switches to its task.
// Notes go to the host as `case_study_note` (after a short pause in typing).

import { useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { Briefcase, Megaphone, CheckCircle2, ChevronDown, UserRound, Info, BookOpen, Plus, MessageSquareQuote, ListChecks, History, HelpCircle, Lock } from 'lucide-react'
import type { CaseStudyItem, CaseStudyState } from './types'
import { CASE_LIMITS, noteOf, readCaseStudy, spotlightNote } from './core'
import { CaseTimerPill } from './Timer'

export interface CaseStudyPlayerPanelProps {
  participantId: string
  nickname: string
  state: CaseStudyState
  items: CaseStudyItem[]
  channelRef: React.RefObject<RealtimeChannel | null>
  activityIndex: number
}

type Tab = 'case' | 'task' | 'phrases' | 'earlier' | 'help'

const SEND_AFTER_MS = 700

export function CaseStudyPlayerPanel({ participantId, nickname, state, items, channelRef, activityIndex }: CaseStudyPlayerPanelProps) {
  const { caseItem, stages } = readCaseStudy(items)
  // Local drafts win over the state while the student types.
  const [drafts, setDrafts] = useState<Record<number, string>>({})
  const timers = useRef<Record<number, ReturnType<typeof setTimeout>>>({})
  const reading = state.open === 0 && !state.finished
  const [tab, setTab] = useState<Tab>(reading || state.finished ? 'case' : 'task')
  const [pastOpen, setPastOpen] = useState<number | null>(null)
  const lastOpen = useRef(state.open)
  const noteRef = useRef<HTMLTextAreaElement>(null)

  // A new stage opens: show its task.
  useEffect(() => {
    if (state.open > lastOpen.current) { setTab('task'); setPastOpen(null) }
    lastOpen.current = state.open
  }, [state.open])
  useEffect(() => { if (state.finished) setTab(t => (t === 'task' || t === 'phrases' ? 'earlier' : t)) }, [state.finished])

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

  const noteFor = (i: number) => drafts[i] ?? noteOf(state, participantId, i)

  /** Tap a phrase: it goes into the notes, ready to finish. */
  function usePhrase(stage: number, phrase: string) {
    if (state.finished) return
    const cur = noteFor(stage)
    const stem = phrase.replace(/…$/, '').trimEnd()
    const next = cur.trim() ? `${cur.replace(/\s+$/, '')}\n${stem} ` : `${stem} `
    onType(stage, next)
    requestAnimationFrame(() => {
      const el = noteRef.current
      if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length) }
    })
  }

  const shown = spotlightNote(state)
  const currentIdx = state.finished ? -1 : state.open - 1
  const current = currentIdx >= 0 ? stages[currentIdx] : undefined
  const past = stages.map((s, i) => ({ s, i })).filter(({ i }) => i < state.open && i !== currentIdx)
  const locked = Math.max(0, stages.length - state.open)
  const progress = state.finished ? 'Case closed' : reading ? 'Read the case' : `Stage ${state.open} of ${stages.length}`

  const tabs: Array<{ id: Tab; label: string; icon: React.ReactNode; hot?: boolean }> = [
    ...(caseItem ? [{ id: 'case' as Tab, label: 'The case', icon: <Briefcase className="w-4 h-4" /> }] : []),
    ...(current ? [{ id: 'task' as Tab, label: `Task ${currentIdx + 1}`, icon: <ListChecks className="w-4 h-4" />, hot: true }] : []),
    ...(current?.phrases?.length ? [{ id: 'phrases' as Tab, label: 'Phrases', icon: <MessageSquareQuote className="w-4 h-4" /> }] : []),
    ...(past.length ? [{ id: 'earlier' as Tab, label: state.finished ? 'All stages' : 'Earlier', icon: <History className="w-4 h-4" /> }] : []),
    { id: 'help', label: '', icon: <HelpCircle className="w-4 h-4" /> },
  ]
  const active = tabs.some(t => t.id === tab) ? tab : tabs[0].id

  return (
    <div className="flex-1 flex flex-col overflow-y-auto p-4 gap-3 max-w-2xl w-full mx-auto">
      {/* Where we are */}
      <div className="flex items-center gap-2">
        <div className="flex gap-1 flex-1" aria-hidden>
          {stages.map((_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full ${
              state.finished || i < state.open - 1 ? 'bg-emerald-500' : i === state.open - 1 ? 'bg-violet-500' : 'bg-slate-700'}`} />
          ))}
        </div>
        <span className="text-xs font-bold uppercase tracking-wide text-slate-400 shrink-0">{progress}</span>
        <CaseTimerPill timerEndsAt={state.timerEndsAt} />
      </div>

      {shown && (
        <div className="bg-amber-400/15 border-2 border-amber-400/60 rounded-2xl p-4 space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wide text-amber-300 flex items-center gap-1.5">
            <Megaphone className="w-3.5 h-3.5" /> On screen · {shown.name} · stage {shown.stage + 1}
          </p>
          <p className="text-white text-base leading-relaxed whitespace-pre-wrap">{shown.text}</p>
        </div>
      )}

      {/* The role stays in view on every tab */}
      {caseItem?.role && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5">
          <UserRound className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
          <p className="text-[15px] font-semibold text-amber-100 leading-snug">{caseItem.role}</p>
        </div>
      )}

      {/* Tabs */}
      <div role="tablist" className="sticky top-0 z-10 -mx-1 px-1 py-1 bg-slate-900/90 backdrop-blur flex flex-wrap gap-1.5">
        {tabs.map(t => {
          const on = active === t.id
          return (
            <button key={t.id} type="button" role="tab" aria-selected={on} onClick={() => setTab(t.id)}
              aria-label={t.label || 'How it works'} title={t.label || 'How it works'}
              className={`shrink-0 inline-flex items-center gap-1.5 ${t.label ? 'px-3.5' : 'px-2.5'} py-2 rounded-full text-sm font-bold border transition-colors ${
                on ? 'bg-violet-600 text-white border-violet-600 shadow-sm'
                  : t.hot ? 'bg-violet-500/15 text-violet-100 border-violet-400/50 hover:bg-violet-500/25'
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:border-slate-500'}`}>
              {t.icon}{t.label}
            </button>
          )
        })}
      </div>

      {/* The chosen part */}
      <div className="rounded-2xl border border-slate-700 bg-slate-800 p-4 space-y-3 min-h-[8rem]">
        {active === 'case' && caseItem && (
          <>
            <p className="text-[10px] font-bold uppercase tracking-wide text-amber-300">The case</p>
            <p className="text-lg font-black text-white leading-tight">{caseItem.title}</p>
            <p className="text-slate-200 leading-relaxed whitespace-pre-wrap">{caseItem.situation}</p>
            {caseItem.facts && caseItem.facts.length > 0 && (
              <ul className="grid gap-1.5 sm:grid-cols-2">
                {caseItem.facts.map((f, i) => (
                  <li key={i} className="bg-slate-900/60 rounded-lg px-3 py-2 text-sm text-slate-200 border border-slate-700">{f}</li>
                ))}
              </ul>
            )}
          </>
        )}

        {active === 'task' && current && (
          <>
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-full bg-violet-500 text-white flex items-center justify-center text-sm font-black shrink-0">{currentIdx + 1}</span>
              <span className="flex-1 font-bold text-white">{current.title}</span>
            </div>
            <p className="text-white text-lg font-semibold leading-snug">{current.task}</p>
            {current.info && current.info.length > 0 && (
              <ul className="space-y-1.5">
                {current.info.map((f, k) => (
                  <li key={k} className="flex gap-2 bg-slate-900/60 rounded-lg px-3 py-2 text-sm text-slate-200 border border-slate-700">
                    <Info className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />{f}
                  </li>
                ))}
              </ul>
            )}
            {current.phrases && current.phrases.length > 0 && (
              <button type="button" onClick={() => setTab('phrases')} className="text-sm font-semibold text-violet-200 hover:text-white">
                Need words? Open «Phrases» →
              </button>
            )}
          </>
        )}

        {active === 'phrases' && current?.phrases && (
          <>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Useful phrases · tap one to add it to your notes</p>
            <div className="flex flex-wrap gap-1.5">
              {current.phrases.map((p, k) => (
                <button key={k} type="button" onClick={() => usePhrase(currentIdx, p)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-violet-500/15 border border-violet-400/30 text-violet-100 text-sm hover:bg-violet-500/30 transition-colors">
                  <Plus className="w-3 h-3 opacity-70" />{p}
                </button>
              ))}
            </div>
          </>
        )}

        {active === 'earlier' && (
          <div className="space-y-2">
            {past.map(({ s, i }) => {
              const opened = pastOpen === i
              const note = noteFor(i)
              return (
                <div key={i} className="rounded-xl border border-slate-700 bg-slate-900/40 overflow-hidden">
                  <button type="button" onClick={() => setPastOpen(opened ? null : i)} className="w-full flex items-center gap-3 px-3 py-2.5 text-left">
                    <span className="w-6 h-6 rounded-full bg-slate-700 text-slate-300 flex items-center justify-center text-xs font-black shrink-0">{i + 1}</span>
                    <span className="flex-1 font-semibold text-slate-200 text-sm">{s.title}</span>
                    {note.trim() && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                    <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${opened ? 'rotate-180' : ''}`} />
                  </button>
                  {opened && (
                    <div className="px-3 pb-3 space-y-2">
                      <p className="text-slate-200 text-sm leading-snug">{s.task}</p>
                      {s.info?.map((f, k) => <p key={k} className="text-xs text-slate-400">• {f}</p>)}
                      <textarea
                        value={note}
                        onChange={e => onType(i, e.target.value)}
                        onBlur={() => flush(i)}
                        readOnly={state.finished}
                        rows={2}
                        maxLength={CASE_LIMITS.note}
                        placeholder={state.finished ? '' : 'Your ideas…'}
                        className="w-full rounded-xl bg-slate-900 border border-slate-600 focus:border-violet-400 focus:outline-none text-white placeholder:text-slate-500 px-3 py-2 text-sm leading-relaxed resize-y"
                      />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {active === 'help' && (
          <ol className="space-y-1 text-sm text-slate-300 list-decimal pl-5">
            <li>Read the case and your role.</li>
            <li>Your teacher opens the stages one by one.</li>
            <li>Use the buttons above to switch between the case, your task and the phrases.</li>
            <li>Discuss the task with your group and write your ideas in the notes. Your teacher sees them and may show them to the class.</li>
          </ol>
        )}
      </div>

      {/* Notes for the open stage: always here, whatever tab is open */}
      {current && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Your notes · task {currentIdx + 1} · your teacher sees them</p>
          <textarea
            ref={noteRef}
            value={noteFor(currentIdx)}
            onChange={e => onType(currentIdx, e.target.value)}
            onBlur={() => flush(currentIdx)}
            rows={4}
            maxLength={CASE_LIMITS.note}
            placeholder="Your ideas…"
            className="w-full rounded-xl bg-slate-900 border border-slate-600 focus:border-violet-400 focus:outline-none text-white placeholder:text-slate-500 px-3 py-2 text-base leading-relaxed resize-y"
          />
        </div>
      )}

      {reading && (
        <div className="flex items-center gap-3 rounded-2xl border border-violet-500/40 bg-violet-500/10 px-4 py-3">
          <BookOpen className="w-5 h-5 text-violet-300 shrink-0" />
          <p className="text-sm text-violet-100">Read the case carefully. Your teacher will open task 1 when everyone is ready.</p>
        </div>
      )}

      {locked > 0 && !state.finished && (
        <div className="flex items-center gap-3 rounded-2xl border border-dashed border-slate-700 px-4 py-2.5 text-slate-500">
          <Lock className="w-4 h-4 shrink-0" />
          <span className="text-sm">
            {reading ? `${stages.length} tasks` : locked === 1 ? '1 more task' : `${locked} more tasks`} — your teacher opens them
          </span>
        </div>
      )}

      {state.finished && (
        <div className="bg-emerald-500/10 border border-emerald-500/40 rounded-2xl p-4 text-center">
          <p className="text-emerald-300 font-bold">Case closed — well done!</p>
          <p className="text-slate-400 text-sm">Waiting for the next activity…</p>
        </div>
      )}
    </div>
  )
}
