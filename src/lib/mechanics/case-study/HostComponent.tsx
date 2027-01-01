'use client'

// Case Study, the teacher's panel: while students read, the case and «Start
// stage 1 →»; then the stages (open / locked) with the teacher's tip and the
// stage's facts, a stage timer, every student's note for the chosen stage
// and who hasn't written yet, «Show to class», «Open next stage →»,
// «Finish case», then «Next activity →».

import { useEffect, useState } from 'react'
import { Briefcase, Lock, Megaphone, ChevronRight, StopCircle, Lightbulb, EyeOff, BookOpen, Timer, Info } from 'lucide-react'
import { NextStepLabel } from '@/components/tutor/host-step-guide'
import type { CaseStudyItem, CaseStudyState } from './types'
import { noteOf, readCaseStudy, silentOf, writersOf } from './core'
import { CaseTimerPill } from './Timer'

const TIMER_MINUTES = [3, 5, 7, 10]

export interface CaseStudyHostPanelProps {
  state: CaseStudyState
  items: CaseStudyItem[]
  participants: Array<{ id: string; nickname: string; online: boolean }>
  isLastActivity: boolean
  isAdvancing: boolean
  isLesson?: boolean
  onNextActivity: () => void
  onEndLesson: () => void
  onOpenNext: () => void
  onFinish: () => void
  onSpotlight: (participantId: string | null, stage: number) => void
  /** Start the stage timer for this many seconds, or stop it (null). */
  onTimer?: (seconds: number | null) => void
}

export function CaseStudyHostPanel({
  state, items, participants, isLastActivity, isAdvancing, isLesson = true,
  onNextActivity, onEndLesson, onOpenNext, onFinish, onSpotlight, onTimer,
}: CaseStudyHostPanelProps) {
  const { caseItem, stages } = readCaseStudy(items)
  const reading = state.open === 0 && !state.finished
  const [viewStage, setViewStage] = useState(Math.max(0, state.open - 1))
  useEffect(() => { setViewStage(Math.max(0, state.open - 1)) }, [state.open])

  const stage = stages[viewStage]
  const writers = writersOf(state, viewStage)
  const students = participants.length
  const nameOf = (pid: string) => participants.find(p => p.id === pid)?.nickname ?? state.names[pid] ?? 'Student'
  const isLastStage = state.open >= stages.length
  const online = participants.filter(p => p.online).map(p => p.id)
  const silent = reading ? [] : silentOf(state, viewStage, online)

  return (
    <div className="space-y-4">
      {/* Where the class is + the stage timer */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
          {state.finished ? 'Case closed' : reading ? 'Students are reading the case' : `Stage ${state.open} of ${stages.length}`}
        </span>
        <span className="flex-1" />
        {!state.finished && !reading && onTimer && (
          <span className="flex items-center gap-1">
            <Timer className="w-4 h-4 text-slate-400" />
            {state.timerEndsAt ? (
              <>
                <CaseTimerPill timerEndsAt={state.timerEndsAt} dark={false} />
                <button type="button" onClick={() => onTimer(null)}
                  className="px-2 py-1 rounded-lg text-xs font-semibold text-slate-500 border border-slate-200 hover:bg-slate-50">Stop timer</button>
              </>
            ) : TIMER_MINUTES.map(m => (
              <button key={m} type="button" onClick={() => onTimer(m * 60)}
                className="px-2 py-1 rounded-lg text-xs font-semibold text-slate-600 border border-slate-200 bg-white hover:border-violet-300">{m} min</button>
            ))}
          </span>
        )}
      </div>

      {caseItem && (
        <details open={state.open <= 1 || undefined} className="bg-amber-50 border border-amber-200 rounded-2xl overflow-hidden">
          <summary className="cursor-pointer list-none flex items-center gap-3 px-4 py-3">
            <Briefcase className="w-5 h-5 text-amber-600 shrink-0" />
            <span className="flex-1">
              <span className="block text-[10px] font-bold uppercase tracking-wide text-amber-600">The case</span>
              <span className="block font-black text-slate-900">{caseItem.title}</span>
            </span>
            <span className="text-xs text-amber-700">Show / hide</span>
          </summary>
          <div className="px-4 pb-4 space-y-2 text-sm text-slate-700">
            <p className="whitespace-pre-wrap leading-relaxed">{caseItem.situation}</p>
            {caseItem.facts && <ul className="list-disc pl-5 space-y-0.5">{caseItem.facts.map((f, i) => <li key={i}>{f}</li>)}</ul>}
            {caseItem.role && <p className="font-semibold text-amber-800">{caseItem.role}</p>}
          </div>
        </details>
      )}

      {reading && (
        <div className="bg-violet-50 border border-violet-200 rounded-2xl p-4 flex gap-3 items-start">
          <BookOpen className="w-5 h-5 text-violet-600 shrink-0 mt-0.5" />
          <div className="text-sm text-slate-700 space-y-1">
            <p className="font-bold text-slate-900">Students see only the case and their role now.</p>
            <p>Give them a minute to read. Check they understand the situation, then open stage 1.</p>
            <p className="text-slate-500">Stages: {stages.map((s, i) => `${i + 1}. ${s.title}`).join(' · ')}</p>
          </div>
        </div>
      )}

      {/* Stage tabs */}
      {!reading && (<>
      <div className="flex flex-wrap gap-1.5">
        {stages.map((s, i) => {
          const open = i < state.open
          return (
            <button key={i} type="button" disabled={!open} onClick={() => setViewStage(i)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                i === viewStage ? 'bg-violet-600 text-white border-violet-600'
                  : open ? 'bg-white text-slate-700 border-slate-200 hover:border-violet-300'
                    : 'bg-slate-50 text-slate-400 border-dashed border-slate-200 cursor-not-allowed'}`}>
              {!open && <Lock className="w-3 h-3" />}
              {i + 1}. {s.title}
            </button>
          )
        })}
      </div>

      {stage && (
        <div className="bg-white border-2 border-violet-200 rounded-2xl p-5 space-y-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-violet-500">Stage {viewStage + 1} of {stages.length}</p>
          <p className="text-xl font-black text-slate-900 leading-snug">{stage.task}</p>
          {stage.phrases && stage.phrases.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {stage.phrases.map((p, k) => <span key={k} className="px-2.5 py-1 rounded-full bg-violet-50 text-violet-700 text-sm border border-violet-100">{p}</span>)}
            </div>
          )}
          {stage.info && stage.info.length > 0 && (
            <ul className="space-y-1">
              {stage.info.map((f, k) => (
                <li key={k} className="flex gap-2 text-sm text-slate-700 bg-slate-50 rounded-lg px-3 py-1.5"><Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />{f}</li>
              ))}
            </ul>
          )}
          {stage.tip && (
            <p className="flex gap-2 text-sm text-amber-800 bg-amber-50 rounded-xl px-3 py-2">
              <Lightbulb className="w-4 h-4 shrink-0 mt-0.5" /><span><span className="font-bold">For you:</span> {stage.tip}</span>
            </p>
          )}
        </div>
      )}

      {/* Notes for the stage */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Students&apos; notes · stage {viewStage + 1}</p>
          <p className="text-xs text-slate-500">{writers.length} of {students} wrote</p>
        </div>
        {!state.finished && silent.length > 0 && writers.length > 0 && (
          <p className="px-4 py-2 text-xs text-slate-500 bg-slate-50 border-b border-slate-100">
            <span className="font-semibold">Not yet:</span> {silent.map(nameOf).join(', ')}
          </p>
        )}
        {writers.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-slate-400">Notes appear here as students type.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {writers.map(pid => {
              const lit = state.spotlight?.participantId === pid && state.spotlight.stage === viewStage
              return (
                <div key={pid} className={`px-4 py-3 flex gap-3 items-start ${lit ? 'bg-amber-50' : ''}`}>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-slate-500">{nameOf(pid)}</p>
                    <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">{noteOf(state, pid, viewStage)}</p>
                  </div>
                  {!state.finished && (
                    <button type="button" onClick={() => onSpotlight(lit ? null : pid, viewStage)}
                      className={`shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                        lit ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-slate-600 border-slate-200 hover:border-amber-300'}`}>
                      {lit ? <EyeOff className="w-3.5 h-3.5" /> : <Megaphone className="w-3.5 h-3.5" />}
                      {lit ? 'Hide from class' : 'Show to class'}
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      </>)}

      {/* Controls */}
      <div className="space-y-2">
        {!state.finished && !isLastStage && (
          <div>
            <NextStepLabel />
            <button type="button" onClick={onOpenNext}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold text-sm">
              {reading ? 'Start stage 1 →' : 'Open next stage →'} <span className="font-normal opacity-80">({stages[state.open]?.title})</span>
            </button>
          </div>
        )}
        {!state.finished && isLastStage && (
          <div>
            <NextStepLabel />
            <button type="button" onClick={onFinish}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm">
              Finish case
            </button>
          </div>
        )}
        {!state.finished && !isLastStage && !reading && (
          <button type="button" onClick={onFinish}
            className="w-full py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 text-xs font-semibold">
            Finish case now (skip the other stages)
          </button>
        )}
        {state.finished && (
          <div className="flex gap-2">
            <button onClick={onEndLesson} disabled={isAdvancing}
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-slate-400 text-sm font-semibold transition-colors disabled:opacity-40">
              <StopCircle className="w-4 h-4" />{isLesson ? 'End lesson' : 'End game'}
            </button>
            <button onClick={onNextActivity} disabled={isAdvancing}
              className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-white font-bold text-sm transition-colors disabled:opacity-40 ${isLesson && isLastActivity ? 'bg-emerald-500 hover:bg-emerald-600' : 'bg-violet-600 hover:bg-violet-700'}`}>
              <ChevronRight className="w-4 h-4" />
              {isAdvancing ? 'Loading…' : isLesson && isLastActivity ? 'Finish lesson!' : isLesson ? 'Next activity →' : 'Finish'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
