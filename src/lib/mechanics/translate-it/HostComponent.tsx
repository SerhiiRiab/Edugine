'use client'

import { displayAnswer, sentenceTiles } from '@/lib/self-test/grading'
import { shuffled } from '@/lib/mechanics/individual-quiz'
import { QuizIndividualHostPanel, type QuizHostParticipant } from '@/lib/mechanics/quiz-host-panel'

export interface TranslateItHostItem { id: string; source: string; text: string; tiles?: boolean; extras?: string[] }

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
      renderTask={(it, { participantId }) => {
        // The tiles in the student's own order (same seed as their screen).
        const tiles = it.tiles === false ? [] : shuffled([...sentenceTiles(it.text), ...(it.extras ?? []).filter(Boolean)], `${participantId}:${it.id}`)
        return (
          <div className="space-y-2">
            <p className="text-sm font-semibold text-white">{it.source}</p>
            {it.tiles === false
              ? <p className="text-slate-400 italic">Types it in English</p>
              : (
                <div className="flex flex-wrap justify-center gap-1">
                  {tiles.map((t, i) => (
                    <span key={i} className="px-2 py-0.5 rounded-lg border border-slate-600 bg-slate-800 text-slate-200 font-semibold">{t}</span>
                  ))}
                </div>
              )}
          </div>
        )
      }}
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
