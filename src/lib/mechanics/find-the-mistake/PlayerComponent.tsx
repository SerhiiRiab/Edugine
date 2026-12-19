'use client'

import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Check, X } from 'lucide-react'
import { displayAnswer, findTheMistakeWords, mistakeWordIndexes } from '@/lib/self-test/grading'
import { QuizHeader, useIndividualQuiz, type IndividualQuizPanelProps } from '@/lib/mechanics/individual-quiz'
import { Stats } from '@/lib/mechanics/sentence-builder/PlayerComponent'

export interface FindTheMistakeLiveItem {
  id: string
  incorrect: string
  correct: string
}

/** Live-session Find the Mistake: tap the wrong word, check, see the fix. */
export function FindTheMistakePlayerPanel(props: IndividualQuizPanelProps<FindTheMistakeLiveItem>) {
  const { items, activityIndex } = props
  const quiz = useIndividualQuiz(props)
  const item = items[quiz.currentIndex]
  const words = item ? findTheMistakeWords(item.incorrect) : []
  const wrong = item ? mistakeWordIndexes(item.incorrect, item.correct) : []

  const [selected, setSelected] = useState<number | null>(null)
  useEffect(() => { setSelected(null) }, [quiz.currentIndex])
  const checked = quiz.lastResult !== null

  return (
    <div className="flex-1 flex flex-col">
      <QuizHeader {...props} score={quiz.score} currentIndex={quiz.currentIndex} total={items.length} />

      <div className="flex-1 flex flex-col px-4 py-4 gap-5 overflow-y-auto">
        <AnimatePresence mode="wait">
          {item && (
            <motion.div key={`${activityIndex}-${quiz.currentIndex}`}
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }} className="space-y-4">
              <p className="text-sm text-slate-400">
                Tap the word with the mistake. If the mistake is two words (e.g. <i>am taking</i>), tap either one.
              </p>

              <div className="bg-slate-800 rounded-3xl border border-slate-700 px-5 py-5 flex flex-wrap gap-2">
                {words.map((w, i) => {
                  let cls = 'border-transparent text-slate-100 hover:border-sky-500'
                  if (checked && wrong.includes(i)) cls = 'border-emerald-500 bg-emerald-900/30 text-emerald-200'
                  else if (checked && i === selected) cls = 'border-red-500 bg-red-900/30 text-red-200'
                  else if (i === selected) cls = 'border-sky-500 bg-sky-900/30 text-sky-200'
                  return (
                    <button key={i} type="button" disabled={checked} onClick={() => setSelected(i)}
                      className={`px-2 py-1 rounded-xl border-2 text-lg font-semibold transition-all ${cls}`}>
                      {w}
                    </button>
                  )
                })}
              </div>

              {!checked && (
                <button type="button" disabled={selected === null}
                  onClick={() => quiz.answer(selected !== null && wrong.includes(selected), { word: selected })}
                  className="w-full py-3.5 rounded-2xl font-bold text-sm bg-sky-600 hover:bg-sky-500 disabled:opacity-40 disabled:cursor-not-allowed text-white">
                  Check
                </button>
              )}

              {checked && (
                <div className="flex items-start gap-2 text-sm">
                  {quiz.lastResult
                    ? <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    : <X className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />}
                  <span className={quiz.lastResult ? 'text-emerald-300' : 'text-red-300'}>
                    Correct sentence: <span className="font-semibold">{displayAnswer(item.correct)}</span>
                  </span>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <Stats correct={quiz.correctCount} score={quiz.score} left={Math.max(0, items.length - quiz.currentIndex - (checked ? 1 : 0))} />
      </div>
    </div>
  )
}
