'use client'

import { displayAnswer } from '@/lib/self-test/grading'
import { QuizIndividualHostPanel, type QuizHostParticipant } from '@/lib/mechanics/quiz-host-panel'
import { gapText } from './gap-sentence'
import type { GapLiveItem } from './PlayerComponent'

interface Props {
  participants: QuizHostParticipant[]
  items: GapLiveItem[]
  isLastActivity: boolean
  isAdvancing: boolean
  isLesson: boolean
  onNextActivity: () => void
  onEndLesson: () => void
  onEndGame: () => void
}

function GapHostPanel({ kind, ...props }: Props & { kind: 'word_formation' | 'rephrase' }) {
  return (
    <QuizIndividualHostPanel
      {...props}
      renderTask={it => (
        <div className="space-y-2">
          {kind === 'rephrase' && it.original && <p className="text-slate-300">{it.original}</p>}
          <span className="inline-block rounded-md bg-amber-400 px-2 py-0.5 text-[11px] font-black tracking-wider text-slate-900">
            {kind === 'word_formation' ? it.base : it.keyword}
          </span>
          <p className="text-sm font-semibold text-white">{gapText(it.sentence)}</p>
        </div>
      )}
      renderCorrect={it => displayAnswer(it.answer)}
      renderAnswer={(_it, answer, correct, dark) => {
        const text = typeof answer.text === 'string' && answer.text.trim() ? answer.text : '—'
        return <span className={`font-semibold ${correct ? (dark ? 'text-emerald-300' : 'text-emerald-600') : (dark ? 'text-red-300' : 'text-red-500')}`}>{text}</span>
      }}
    />
  )
}

export function WordFormationHostPanel(props: Props) { return <GapHostPanel {...props} kind="word_formation" /> }
export function RephraseHostPanel(props: Props) { return <GapHostPanel {...props} kind="rephrase" /> }
