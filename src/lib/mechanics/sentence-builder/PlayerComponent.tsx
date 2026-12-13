'use client'

import { useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Check, X } from 'lucide-react'
import { displayAnswer, isSentenceBuilderCorrect, sentenceTiles } from '@/lib/self-test/grading'
import { QuizHeader, shuffled, useIndividualQuiz, type IndividualQuizPanelProps } from '@/lib/mechanics/individual-quiz'

export interface SentenceBuilderLiveItem {
  id: string
  sentence: string
  extras: string[]
  prompt?: string
}

/** Live-session Sentence Builder: tap tiles into order, check, see the answer. */
export function SentenceBuilderPlayerPanel(props: IndividualQuizPanelProps<SentenceBuilderLiveItem>) {
  const { items, activityIndex } = props
  const quiz = useIndividualQuiz(props)
  const item = items[quiz.currentIndex]

  const tiles = useMemo(
    () => (item ? shuffled([...sentenceTiles(item.sentence), ...item.extras.filter(Boolean)], `${props.participantId}:${item.id}`) : []),
    [item, props.participantId],
  )
  const [picked, setPicked] = useState<number[]>([])
  useEffect(() => { setPicked([]) }, [quiz.currentIndex])

  const text = picked.map(i => tiles[i]).join(' ')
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
              <p className="text-sm text-slate-400">Build the sentence. Some words are extra.</p>
              {item.prompt && (
                <div className="bg-slate-800/60 border border-slate-700 rounded-2xl px-4 py-3 text-slate-200 text-sm">{item.prompt}</div>
              )}

              {/* Answer row */}
              <div className={`min-h-[64px] rounded-3xl border px-4 py-3 flex flex-wrap gap-2 items-center ${
                checked ? (quiz.lastResult ? 'border-emerald-500 bg-emerald-900/20' : 'border-red-500 bg-red-900/20') : 'border-slate-700 bg-slate-800'
              }`}>
                {picked.length === 0 && <span className="text-slate-500 text-sm">Tap the words below…</span>}
                {picked.map((ti, pos) => (
                  <button key={`${ti}-${pos}`} type="button" disabled={checked}
                    onClick={() => setPicked(p => p.filter((_, k) => k !== pos))}
                    className="px-3 py-1.5 rounded-xl bg-sky-600 text-white font-semibold text-base">
                    {tiles[ti]}
                  </button>
                ))}
              </div>

              {/* Tile bank */}
              <div className="flex flex-wrap gap-2">
                {tiles.map((t, i) => {
                  const used = picked.includes(i)
                  return (
                    <button key={i} type="button" disabled={used || checked}
                      onClick={() => setPicked(p => [...p, i])}
                      className={`px-3 py-1.5 rounded-xl border font-semibold text-base transition-all ${
                        used ? 'border-slate-800 text-slate-700 bg-slate-900' : 'border-slate-600 bg-slate-700/60 text-slate-100 hover:border-sky-500'
                      }`}>
                      {t}
                    </button>
                  )
                })}
              </div>

              {!checked && (
                <button type="button" disabled={picked.length === 0}
                  onClick={() => quiz.answer(isSentenceBuilderCorrect(text, item.sentence), { text })}
                  className="w-full py-3.5 rounded-2xl font-bold text-sm bg-sky-600 hover:bg-sky-500 disabled:opacity-40 disabled:cursor-not-allowed text-white">
                  Check
                </button>
              )}

              {checked && (
                <div className="flex items-start gap-2 text-sm">
                  {quiz.lastResult
                    ? <><Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /><span className="text-emerald-300">Correct!</span></>
                    : <><X className="w-4 h-4 text-red-400 shrink-0 mt-0.5" /><span className="text-red-300">Answer: <span className="font-semibold">{displayAnswer(item.sentence)}</span></span></>}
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

export function Stats({ correct, score, left }: { correct: number; score: number; left: number }) {
  return (
    <div className="flex justify-around text-center pt-1">
      <div><div className="text-xl font-black text-emerald-400">{correct}</div><div className="text-xs text-slate-500 mt-0.5">Correct</div></div>
      <div><div className="text-xl font-black text-sky-400">{score}</div><div className="text-xs text-slate-500 mt-0.5">Points</div></div>
      <div><div className="text-xl font-black text-slate-300">{left}</div><div className="text-xs text-slate-500 mt-0.5">Left</div></div>
    </div>
  )
}
