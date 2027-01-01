'use client'

import { CheckCircle2, Flag, Users, MessageSquareWarning, ChevronDown } from 'lucide-react'
import { avatarBg } from '@/lib/avatar-colors'
import { Controls } from '@/lib/mechanics/fill-the-gap/HostComponent'
import type { QuizHostParticipant } from '@/lib/mechanics/quiz-host-panel'
import { endingForMood, isEnding, nextIndex, START_MOOD, stepStats, stepsToDiscuss } from './core'
import { MOOD_FACE, type DialogueLiveItem } from './PlayerComponent'
import type { DialogueEnding, DialogueStep, ReplyQuality } from './types'

type Participant = QuizHostParticipant & { gameResult?: unknown }

interface Props {
  participants: Participant[]
  items: DialogueLiveItem[]
  isLastActivity: boolean
  isAdvancing: boolean
  isLesson: boolean
  onNextActivity: () => void
  onEndLesson: () => void
  onEndGame: () => void
}

const Q_TEXT: Record<ReplyQuality, string> = { best: 'text-emerald-700', ok: 'text-amber-700', poor: 'text-red-600' }
const Q_DOT: Record<ReplyQuality, string> = { best: 'bg-emerald-500', ok: 'bg-amber-400', poor: 'bg-red-500' }
const TONE: Record<string, string> = { good: 'bg-emerald-50 border-emerald-300 text-emerald-800', ok: 'bg-amber-50 border-amber-300 text-amber-800', poor: 'bg-red-50 border-red-300 text-red-700' }

interface Walk { steps: Array<{ index: number; choice: number; quality: ReplyQuality }>; mood: number; current: number | null; ending: DialogueEnding | null }

/** A student's route from their answers (keyed by step index, forward only). */
function walkOf(p: Participant, items: DialogueLiveItem[]): Walk {
  const path = items.map(i => i.dialogue)
  const answers = Object.entries(p.quizAnswers ?? {})
    .map(([k, v]) => ({ index: Number(k), choice: Number(v.answer.choice), quality: v.answer.quality as ReplyQuality, mood: Number(v.answer.mood) }))
    .filter(a => path[a.index] && !isEnding(path[a.index]))
    .sort((a, b) => a.index - b.index)
  const mood = answers.length ? answers[answers.length - 1].mood : START_MOOD
  const last = answers[answers.length - 1]
  let current: number | null = path.findIndex(d => !isEnding(d))
  let ending: DialogueEnding | null = null
  if (last) {
    const next = nextIndex(path, last.index, (path[last.index] as DialogueStep).choices[last.choice])
    if (next !== null && !isEnding(path[next])) current = next
    else { current = null; ending = next !== null ? (path[next] as DialogueEnding) : endingForMood(path, mood) }
  }
  return { steps: answers, mood, current, ending }
}

/** Live Dialogue Path for the host: which replies the class chose at each
 *  step (to discuss), then per student their route, mood and ending. */
export function DialoguePathHostPanel({ participants, items, isLastActivity, isAdvancing, isLesson, onNextActivity, onEndLesson, onEndGame }: Props) {
  const walks = participants.map(p => walkOf(p, items))
  const steps = items.map((it, index) => ({ it, index })).filter(x => !isEnding(x.it.dialogue))
  const stats = stepStats(items.map(i => i.dialogue), walks.map(w => w.steps))
  const discuss = new Set(stepsToDiscuss(stats))
  const finished = participants.filter((p, i) => !!p.gameResult || !!walks[i].ending).length
  const answered = walks.reduce((a, w) => a + w.steps.length, 0)
  const best = walks.reduce((a, w) => a + w.steps.filter(e => e.quality === 'best').length, 0)
  const hardest = stats.filter(s => s.reached >= 2 && s.bestShare !== null).sort((a, b) => (a.bestShare! - b.bestShare!))[0]
  const stepNo = (index: number) => steps.findIndex(x => x.index === index) + 1

  return (
    <div className="space-y-4">
      {/* The class at a glance */}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-white rounded-2xl border border-slate-200 px-3 py-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Finished</p>
          <p className="text-xl font-black text-slate-800 tabular-nums">{finished}<span className="text-sm text-slate-400 font-semibold"> / {participants.length}</span></p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 px-3 py-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Great replies</p>
          <p className="text-xl font-black text-emerald-600 tabular-nums">{answered ? Math.round(best / answered * 100) : 0}%</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 px-3 py-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Hardest step</p>
          <p className="text-xl font-black text-red-600 tabular-nums">{hardest && hardest.bestShare! < 1 ? `Step ${stepNo(hardest.index)}` : '—'}</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">What the class chose</p>
          {discuss.size > 0 && <p className="text-xs text-amber-700 font-semibold">{discuss.size} to discuss</p>}
        </div>
        {steps.map(({ it, index }, n) => {
          const s = it.dialogue as DialogueStep
          const counts = s.choices.map((_, ci) => walks.filter(w => w.steps.some(e => e.index === index && e.choice === ci)).length)
          const reached = counts.reduce((a, b) => a + b, 0)
          const flag = discuss.has(index)
          return (
            <div key={it.id} className={`space-y-1.5 rounded-xl p-2.5 -mx-1 ${flag ? 'bg-amber-50 ring-1 ring-amber-200' : ''}`}>
              <div className="flex items-start gap-2">
                <span className="text-[11px] font-black text-slate-400 w-10 shrink-0 pt-0.5">Step {n + 1}</span>
                <p className="flex-1 text-sm text-slate-700"><span className="font-semibold">{s.speaker}:</span> {s.line}</p>
                {flag && <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-bold text-amber-700"><MessageSquareWarning className="w-3.5 h-3.5" />Discuss</span>}
              </div>
              <ul className="space-y-1 pl-12">
                {s.choices.map((c, ci) => {
                  const pct = reached ? Math.round(counts[ci] / reached * 100) : 0
                  return (
                    <li key={ci} className="text-xs">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${Q_DOT[c.quality]}`} />
                        <span className={`flex-1 ${Q_TEXT[c.quality]}`}>{c.text}{c.go ? <span className="text-slate-400"> → {c.go}</span> : null}</span>
                        <span className="tabular-nums font-bold text-slate-600 w-14 text-right">{counts[ci] ? `${counts[ci]} · ${pct}%` : ''}</span>
                      </div>
                      {reached > 0 && (
                        <div className="ml-4 mt-0.5 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div className={`h-full rounded-full ${Q_DOT[c.quality]}`} style={{ width: `${pct}%` }} />
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
              {reached === 0 && <p className="text-[11px] text-slate-300 pl-12">No one here yet</p>}
              {flag && s.tip && <p className="text-[11px] text-amber-800 pl-12">Why the best reply works: {s.tip}</p>}
            </div>
          )
        })}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {participants.map((p, i) => {
          const w = walks[i]
          const best = w.steps.filter(e => e.quality === 'best').length
          const done = !!p.gameResult || !!w.ending
          const cur = w.current !== null ? (items[w.current]?.dialogue as DialogueStep | undefined) : undefined
          return (
            <div key={p.id} className={`bg-white rounded-2xl border p-4 space-y-3 ${done ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200'}`}>
              <div className="flex items-center gap-3">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm text-white shrink-0 ${avatarBg(i)}`}>{p.nickname[0]?.toUpperCase()}</div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-slate-800 truncate text-sm">{p.nickname}</p>
                  <p className="text-xs text-slate-400">
                    {p.gameResult ? <span className="text-emerald-600 font-semibold inline-flex items-center gap-1"><CheckCircle2 className="w-3 h-3" />Done</span> : `${w.steps.length} ${w.steps.length === 1 ? 'reply' : 'replies'}`}
                  </p>
                </div>
                <span className="text-xl" title={`Mood ${w.mood}`}>{MOOD_FACE(w.mood)}</span>
                <div className="text-right">
                  <p className="text-lg font-black text-violet-600 tabular-nums">{best}<span className="text-sm text-slate-400 font-semibold">/{w.steps.length}</span></p>
                  <p className="text-xs text-slate-400">great</p>
                </div>
              </div>
              {w.steps.length > 0 && (
                <details className="group">
                <summary className="list-none cursor-pointer flex items-center gap-1 text-xs font-semibold text-slate-500">
                  Route <ChevronDown className="w-3.5 h-3.5 group-open:rotate-180 transition-transform" />
                  <span className="flex gap-0.5 ml-1">{w.steps.map(e => <span key={e.index} className={`w-2 h-2 rounded-full ${Q_DOT[e.quality]}`} />)}</span>
                </summary>
                <ol className="space-y-1 mt-1.5">
                  {w.steps.map(e => {
                    const s = items[e.index].dialogue as DialogueStep
                    return (
                      <li key={e.index} className="flex items-start gap-2 text-xs">
                        <span className={`w-2 h-2 mt-1 rounded-full shrink-0 ${Q_DOT[e.quality]}`} />
                        <span className={Q_TEXT[e.quality]}>{s.choices[e.choice]?.text}</span>
                      </li>
                    )
                  })}
                </ol>
                </details>
              )}
              {cur && !done && (
                <p className="text-xs text-slate-500 bg-slate-50 rounded-lg px-2.5 py-1.5"><span className="font-semibold">Now:</span> {cur.speaker}: {cur.line}</p>
              )}
              {w.ending && (
                <p className={`text-xs border rounded-lg px-2.5 py-1.5 flex items-center gap-1.5 ${TONE[w.ending.ending]}`}>
                  <Flag className="w-3 h-3 shrink-0" /><span className="font-semibold">{w.ending.title}</span>
                </p>
              )}
              <div className="flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${p.online ? 'bg-emerald-400' : 'bg-slate-300'}`} />
                <span className="text-xs text-slate-400">{p.online ? 'Live' : ''}</span>
              </div>
            </div>
          )
        })}
        {participants.length === 0 && (
          <div className="sm:col-span-2 bg-white rounded-2xl border border-slate-200 p-8 flex flex-col items-center gap-3">
            <Users className="w-8 h-8 text-slate-300" />
            <p className="text-slate-400 text-sm">No participants yet</p>
          </div>
        )}
      </div>
      <Controls isLesson={isLesson} isLastActivity={isLastActivity} isAdvancing={isAdvancing}
        onNextActivity={onNextActivity} onEndLesson={onEndLesson} onEndGame={onEndGame} />
    </div>
  )
}
