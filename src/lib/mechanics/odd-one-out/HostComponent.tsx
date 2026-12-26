'use client'

import { shuffled } from '@/lib/mechanics/individual-quiz'
import { QuizIndividualHostPanel, type QuizHostParticipant } from '@/lib/mechanics/quiz-host-panel'
import type { OddOneOutLiveItem } from './PlayerComponent'

interface Props {
  participants: QuizHostParticipant[]
  items: OddOneOutLiveItem[]
  isLastActivity: boolean
  isAdvancing: boolean
  isLesson: boolean
  onNextActivity: () => void
  onEndLesson: () => void
  onEndGame: () => void
}

/** Live Odd One Out for the host: per student the words in their order,
 *  the word they tapped (green / red) and the odd one with why. */
export function OddOneOutHostPanel(props: Props) {
  return (
    <QuizIndividualHostPanel
      {...props}
      renderTask={(it, { participantId }) => (
        <div className="flex flex-wrap justify-center gap-1">
          {shuffled(it.options.map((_, i) => i), `${participantId}:${it.id}`).map(i => (
            <span key={i} className="px-2 py-0.5 rounded-lg border border-slate-600 bg-slate-800 text-slate-200 font-semibold">{it.options[i]}</span>
          ))}
        </div>
      )}
      renderCorrect={it => <>{it.options[it.correctIndex]}{it.explanation ? ` — ${it.explanation}` : ''}</>}
      renderAnswer={(_it, answer, correct, dark) => {
        const text = typeof answer.text === 'string' && answer.text.trim() ? answer.text : '—'
        return <span className={`font-semibold ${correct ? (dark ? 'text-emerald-300' : 'text-emerald-600') : (dark ? 'text-red-300' : 'text-red-500')}`}>{text}</span>
      }}
    />
  )
}
