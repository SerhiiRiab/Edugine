'use client'

import { useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Check, Languages, X } from 'lucide-react'
import { displayAnswer, isListenTypeCorrect, sentenceTiles } from '@/lib/self-test/grading'
import { QuizHeader, shuffled, useIndividualQuiz, type IndividualQuizPanelProps } from '@/lib/mechanics/individual-quiz'
import { Stats } from '@/lib/mechanics/sentence-builder/PlayerComponent'

export interface TranslateItLiveItem {
  id: string
  /** The sentence in the student's language (already picked: sourceText). */
  source: string
  text: string
  tiles?: boolean
  extras?: string[]
}

/** Live Translate It: the sentence in the student's language → build it in
 *  English from tiles (or type it), check. Grading as Listen & Type. */
export function TranslateItPlayerPanel(props: IndividualQuizPanelProps<TranslateItLiveItem>) {
  const { items, activityIndex } = props
  const quiz = useIndividualQuiz(props)
  const item = items[quiz.currentIndex]
  const tilesOn = item ? item.tiles !== false : true

  const tiles = useMemo(
    () => (item && tilesOn ? shuffled([...sentenceTiles(item.text), ...(item.extras ?? []).filter(Boolean)], `${props.participantId}:${item.id}`) : []),
    [item, tilesOn, props.participantId],
  )
  const [picked, setPicked] = useState<number[]>([])
  const [typed, setTyped] = useState('')
  useEffect(() => { setPicked([]); setTyped('') }, [quiz.currentIndex])

  const text = tilesOn ? picked.map(i => tiles[i]).join(' ') : typed
  const checked = quiz.lastResult !== null

  function check() {
    if (!item || !text.trim()) return
    quiz.answer(isListenTypeCorrect(text, item.text), { text })
  }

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
                {tilesOn ? 'Say it in English: build the sentence from the words. Some words are extra.' : 'Say it in English: type the sentence.'}
              </p>

              <div className="flex items-start gap-3 rounded-2xl border border-violet-700 bg-violet-900/30 px-4 py-4">
                <Languages className="w-5 h-5 shrink-0 text-violet-300 mt-0.5" />
                <p className="text-lg font-semibold text-white leading-snug">{item.source}</p>
              </div>

              {tilesOn ? (
                <>
                  <div className={`min-h-[64px] rounded-3xl border px-4 py-3 flex flex-wrap gap-2 items-center ${
                    checked ? (quiz.lastResult ? 'border-emerald-500 bg-emerald-900/20' : 'border-red-500 bg-red-900/20') : 'border-slate-700 bg-slate-800'
                  }`}>
                    {picked.length === 0 && <span className="text-slate-500 text-sm">Tap the words below…</span>}
                    {picked.map((ti, pos) => (
                      <button key={`${ti}-${pos}`} type="button" disabled={checked}
                        onClick={() => setPicked(p => p.filter((_, k) => k !== pos))}
                        className="px-3 py-1.5 rounded-xl bg-violet-600 text-white font-semibold text-base">
                        {tiles[ti]}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {tiles.map((t, i) => {
                      const used = picked.includes(i)
                      return (
                        <button key={i} type="button" disabled={used || checked}
                          onClick={() => setPicked(p => [...p, i])}
                          className={`px-3 py-1.5 rounded-xl border font-semibold text-base transition-all ${
                            used ? 'border-slate-800 text-slate-700 bg-slate-900' : 'border-slate-600 bg-slate-700/60 text-slate-100 hover:border-violet-500'
                          }`}>
                          {t}
                        </button>
                      )
                    })}
                  </div>
                </>
              ) : (
                <input
                  value={typed}
                  onChange={e => setTyped(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !checked) { e.preventDefault(); check() } }}
                  disabled={checked}
                  maxLength={300}
                  autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false}
                  placeholder="Type it in English…"
                  aria-label="The sentence in English"
                  className={`w-full rounded-2xl border px-4 py-3 text-base text-white bg-slate-800 focus:outline-none ${
                    checked ? (quiz.lastResult ? 'border-emerald-500' : 'border-red-500') : 'border-slate-700 focus:border-violet-500'
                  }`}
                />
              )}

              {!checked && (
                <button type="button" disabled={!text.trim()} onClick={check}
                  className="w-full py-3.5 rounded-2xl font-bold text-sm bg-violet-600 hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed text-white">
                  Check
                </button>
              )}

              {checked && (
                <div className="flex items-start gap-2 text-sm">
                  {quiz.lastResult
                    ? <><Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /><span className="text-emerald-300">Correct! <span className="font-semibold">{displayAnswer(item.text)}</span></span></>
                    : <><X className="w-4 h-4 text-red-400 shrink-0 mt-0.5" /><span className="text-red-300">Answer: <span className="font-semibold">{displayAnswer(item.text)}</span></span></>}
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
