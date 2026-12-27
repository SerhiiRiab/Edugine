'use client'

// Host view for the self-paced quizzes that share useIndividualQuiz
// (Sentence Builder, Find the Mistake): per student the task they're on with
// its correct answer, a flash of their answer after «Check» (green / red),
// and once they're done every task with their answer. The answer arrives in
// `question_answer` as `quizAnswer` ({ text } / { word }).

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CheckCircle2, XCircle, Users } from 'lucide-react'
import { avatarBg } from '@/lib/avatar-colors'
import { Controls } from '@/lib/mechanics/fill-the-gap/HostComponent'

export interface QuizHostParticipant {
  id: string
  nickname: string
  online: boolean
  cardIndex: number
  score: number
  correctCount: number
  totalSwipes: number
  quizAnswers?: Record<number, { answer: Record<string, unknown>; correct: boolean }>
}

export interface QuizIndividualHostPanelProps<Item> {
  participants: QuizHostParticipant[]
  items: Item[]
  /** What the student is asked (dark card, as on their screen). */
  /** ctx: which task it is and whose card (for per-student option sets). */
  renderTask: (item: Item, ctx: { index: number; participantId: string }) => ReactNode
  /** The correct answer, one line. */
  renderCorrect: (item: Item) => ReactNode
  /** The student's answer to an item (dark = inside the dark card). */
  renderAnswer: (item: Item, answer: Record<string, unknown>, correct: boolean, dark: boolean) => ReactNode
  isLastActivity: boolean
  isAdvancing: boolean
  isLesson: boolean
  onNextActivity: () => void
  onEndLesson: () => void
  onEndGame: () => void
}

/** How long a checked answer stays on the card (the student's screen waits 2 s). */
const FLASH_MS = 2000

export function QuizIndividualHostPanel<Item>({
  participants, items, renderTask, renderCorrect, renderAnswer,
  isLastActivity, isAdvancing, isLesson, onNextActivity, onEndLesson, onEndGame,
}: QuizIndividualHostPanelProps<Item>) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {participants.map((p, i) => (
          <QuizParticipantCard key={p.id} p={p} index={i} items={items}
            renderTask={renderTask} renderCorrect={renderCorrect} renderAnswer={renderAnswer} />
        ))}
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

function QuizParticipantCard<Item>({ p, index, items, renderTask, renderCorrect, renderAnswer }: {
  p: QuizHostParticipant
  index: number
  items: Item[]
  renderTask: QuizIndividualHostPanelProps<Item>['renderTask']
  renderCorrect: QuizIndividualHostPanelProps<Item>['renderCorrect']
  renderAnswer: QuizIndividualHostPanelProps<Item>['renderAnswer']
}) {
  const total = items.length
  const answered = p.cardIndex
  const done = answered >= total
  const accuracy = p.totalSwipes > 0 ? Math.round((p.correctCount / p.totalSwipes) * 100) : null

  const [flashIndex, setFlashIndex] = useState<number | null>(null)
  const seen = useRef(answered)
  useEffect(() => {
    if (answered <= seen.current) { seen.current = answered; setFlashIndex(null); return }
    seen.current = answered
    const checked = answered - 1
    if (!p.quizAnswers?.[checked]) { setFlashIndex(null); return }
    setFlashIndex(checked)
    const t = setTimeout(() => setFlashIndex(null), FLASH_MS)
    return () => clearTimeout(t)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answered])

  const showIndex = flashIndex ?? (!done ? answered : null)
  const shown = showIndex !== null ? items[showIndex] : undefined
  const checked = flashIndex !== null ? p.quizAnswers?.[flashIndex] : undefined

  return (
    <div className={`bg-white rounded-2xl border p-4 space-y-3 transition-all ${done && !checked ? 'border-emerald-200 bg-emerald-50/50' : 'border-slate-200'}`}>
      <div className="flex items-center gap-3">
        <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm text-white shrink-0 ${avatarBg(index)}`}>
          {p.nickname[0]?.toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-slate-800 truncate text-sm">{p.nickname}</p>
          <p className="text-xs text-slate-400 mt-0.5">
            {done
              ? <span className="text-emerald-600 font-semibold flex items-center gap-1"><CheckCircle2 className="w-3 h-3" />Done</span>
              : `Q ${answered}/${total}`}
          </p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-lg font-black text-violet-600 tabular-nums">{p.correctCount}<span className="text-sm text-slate-400 font-semibold">/{p.totalSwipes}</span></p>
          <p className="text-xs text-slate-400">right</p>
        </div>
      </div>

      {shown !== undefined && (
        <div className="space-y-1.5">
          <div>
            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide mb-1">
              {checked ? `Checked · Q ${showIndex! + 1}` : 'Student sees'}
            </p>
            <div className={`rounded-xl border px-4 py-3 text-center transition-colors ${
              checked ? (checked.correct ? 'bg-emerald-950 border-emerald-500' : 'bg-red-950 border-red-500') : 'bg-slate-900 border-slate-700'
            }`}>
              <div className="text-xs text-slate-100 leading-relaxed">
                {checked ? renderAnswer(shown, checked.answer, checked.correct, true) : renderTask(shown, { index: showIndex!, participantId: p.id })}
              </div>
            </div>
          </div>
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5 flex items-start gap-1.5">
            <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0 mt-0.5" />
            <p className="text-[10px] font-semibold text-emerald-700 leading-snug">Correct: {renderCorrect(shown)}</p>
          </div>
        </div>
      )}

      {total > 0 && (
        <div className="space-y-1">
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
            <div className={`h-full rounded-full transition-all ${done ? 'bg-emerald-500' : 'bg-sky-500'}`}
              style={{ width: `${Math.min(100, (answered / total) * 100)}%` }} />
          </div>
          {accuracy !== null && (
            <div className="flex justify-between text-xs text-slate-400">
              <span className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3 text-emerald-500" />{p.correctCount} correct</span>
              <span className="flex items-center gap-1"><XCircle className="w-3 h-3 text-red-400" />{p.totalSwipes - p.correctCount} wrong</span>
              <span className="font-semibold text-slate-500">{accuracy}%</span>
            </div>
          )}
        </div>
      )}

      {/* Breakdown once done: every task with this student's answer */}
      {done && !checked && total > 0 && (
        <div className="space-y-1.5 pt-1 border-t border-slate-100">
          {items.map((it, qi) => {
            const a = p.quizAnswers?.[qi]
            return (
              <div key={qi} className="text-xs rounded-lg px-2.5 py-1.5 bg-slate-50 text-slate-600 leading-snug">
                {a ? renderAnswer(it, a.answer, a.correct, false) : <span className="text-slate-300">—</span>}
                {a && !a.correct && (
                  <span className="text-emerald-600 text-[10px] font-semibold"> (correct: {renderCorrect(it)})</span>
                )}
              </div>
            )
          })}
        </div>
      )}

      <div className="flex items-center gap-1.5">
        <span className={`w-2 h-2 rounded-full shrink-0 ${p.online ? 'bg-emerald-400' : 'bg-slate-300'}`} />
        <span className="text-xs text-slate-400">{p.online ? 'Live' : ''}</span>
      </div>
    </div>
  )
}
