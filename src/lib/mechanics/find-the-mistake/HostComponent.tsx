'use client'

import { displayAnswer, findTheMistakeWords, mistakeWordIndexes } from '@/lib/self-test/grading'
import { QuizIndividualHostPanel, type QuizHostParticipant } from '@/lib/mechanics/quiz-host-panel'

export interface FindTheMistakeHostItem { id: string; incorrect: string; correct: string }

interface Props {
  participants: QuizHostParticipant[]
  items: FindTheMistakeHostItem[]
  isLastActivity: boolean
  isAdvancing: boolean
  isLesson: boolean
  onNextActivity: () => void
  onEndLesson: () => void
  onEndGame: () => void
}

/** Live Find the Mistake for the host: the sentence, the word each student
 *  tapped (green if it's the mistake, red if not) and the corrected sentence. */
export function FindTheMistakeHostPanel(props: Props) {
  return (
    <QuizIndividualHostPanel
      {...props}
      renderTask={it => <span>{it.incorrect}</span>}
      renderCorrect={it => {
        const words = findTheMistakeWords(it.incorrect)
        const wrong = mistakeWordIndexes(it.incorrect, it.correct).map(i => words[i]).filter(Boolean)
        return <>{wrong.length > 0 && <>mistake «{wrong.join(' ')}» → </>}{displayAnswer(it.correct)}</>
      }}
      renderAnswer={(it, answer, correct, dark) => {
        const words = findTheMistakeWords(it.incorrect)
        const picked = typeof answer.word === 'number' ? answer.word : null
        return (
          <span>
            {words.map((w, i) => (
              <span key={i}>
                {i > 0 && ' '}
                {i === picked
                  ? <span className={`font-semibold underline underline-offset-2 ${correct ? (dark ? 'text-emerald-300' : 'text-emerald-600') : (dark ? 'text-red-300' : 'text-red-500')}`}>{w}</span>
                  : w}
              </span>
            ))}
            {picked === null && <span className={dark ? 'text-slate-400' : 'text-slate-400'}> (no word picked)</span>}
          </span>
        )
      }}
    />
  )
}
