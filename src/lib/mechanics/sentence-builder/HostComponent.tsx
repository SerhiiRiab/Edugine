'use client'

import { displayAnswer, sentenceTiles } from '@/lib/self-test/grading'
import { QuizIndividualHostPanel, type QuizHostParticipant } from '@/lib/mechanics/quiz-host-panel'

export interface SentenceBuilderHostItem { id: string; sentence: string; extras?: string[]; prompt?: string }

interface Props {
  participants: QuizHostParticipant[]
  items: SentenceBuilderHostItem[]
  isLastActivity: boolean
  isAdvancing: boolean
  isLesson: boolean
  onNextActivity: () => void
  onEndLesson: () => void
  onEndGame: () => void
}

/** Live Sentence Builder for the host: the tiles each student builds from, the
 *  sentence they built (green / red) and the correct one. */
export function SentenceBuilderHostPanel(props: Props) {
  return (
    <QuizIndividualHostPanel
      {...props}
      renderTask={it => {
        // Alphabetical, so the tiles don't give the order away on the host's screen.
        const tiles = [...sentenceTiles(it.sentence), ...(it.extras ?? []).filter(Boolean)].sort((a, b) => a.localeCompare(b))
        return (
          <div className="space-y-2">
            {it.prompt && <p className="text-slate-300 italic">{it.prompt}</p>}
            <div className="flex flex-wrap justify-center gap-1">
              {tiles.map((t, i) => (
                <span key={i} className="px-2 py-0.5 rounded-lg border border-slate-600 bg-slate-800 text-slate-200 font-semibold">{t}</span>
              ))}
            </div>
          </div>
        )
      }}
      renderCorrect={it => displayAnswer(it.sentence)}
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
