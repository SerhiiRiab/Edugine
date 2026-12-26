'use client'

import { displayAnswer } from '@/lib/self-test/grading'
import { QuizIndividualHostPanel, type QuizHostParticipant } from '@/lib/mechanics/quiz-host-panel'

export interface TranslateItHostItem { id: string; source: string; text: string; tiles?: boolean }

interface Props {
  participants: QuizHostParticipant[]
  items: TranslateItHostItem[]
  isLastActivity: boolean
  isAdvancing: boolean
  isLesson: boolean
  onNextActivity: () => void
  onEndLesson: () => void
  onEndGame: () => void
}

/** Live Translate It for the host: per student the sentence they are on,
 *  what they built (green / red) and the correct English. */
export function TranslateItHostPanel(props: Props) {
  return (
    <QuizIndividualHostPanel
      {...props}
      renderTask={it => (
        <div className="space-y-1 text-left">
          <p className="text-base font-semibold text-white">{it.source}</p>
          <p className="text-xs text-slate-400">{it.tiles === false ? 'Types it in English' : 'Builds it in English from tiles'}</p>
        </div>
      )}
      renderCorrect={it => displayAnswer(it.text)}
      renderAnswer={(_it, answer, correct, dark) => {
        const text = typeof answer.text === 'string' && answer.text.trim() ? answer.text : '—'
        return (
          <span className={`font-semibold ${correct ? (dark ? 'text-emerald-300' : 'text-emerald-600') : (dark ? 'text-red-300' : 'text-red-500')}`}>
            {text}
          </span>
        )
      }}
    />
  )
}
