'use client'

import { useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Check, Ear, X } from 'lucide-react'
import { displayAnswer, isListenTypeCorrect, sentenceTiles } from '@/lib/self-test/grading'
import { isLessonAudioUrl } from '@/lib/lesson-audio'
import { AudioPlayButton } from '@/components/play/audio-play-button'
import { QuizHeader, QuizNextButton, shuffled, useIndividualQuiz, type IndividualQuizPanelProps } from '@/lib/mechanics/individual-quiz'
import { Stats } from '@/lib/mechanics/sentence-builder/PlayerComponent'

export interface ListenTypeLiveItem {
  id: string
  text: string
  audio_url?: string
  tiles?: boolean
  extras?: string[]
}

/** Live Listen & Type: play the recording (or listen to the teacher when the
 *  item has none), type the phrase or build it from tiles, check. */
export function ListenTypePlayerPanel(props: IndividualQuizPanelProps<ListenTypeLiveItem>) {
  const { items, activityIndex } = props
  const quiz = useIndividualQuiz(props, { manualNext: true })
  const item = items[quiz.currentIndex]

  const tiles = useMemo(
    () => (item?.tiles ? shuffled([...sentenceTiles(item.text), ...(item.extras ?? []).filter(Boolean)], `${props.participantId}:${item.id}`) : []),
    [item, props.participantId],
  )
  const [picked, setPicked] = useState<number[]>([])
  const [typed, setTyped] = useState('')
  useEffect(() => { setPicked([]); setTyped('') }, [quiz.currentIndex])

  const text = item?.tiles ? picked.map(i => tiles[i]).join(' ') : typed
  const checked = quiz.lastResult !== null
  const audio = item && isLessonAudioUrl(item.audio_url) ? item.audio_url : null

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
                {item.tiles ? 'Listen and build what you hear. Some words are extra.' : 'Listen and type what you hear.'}
              </p>

              {audio ? (
                <AudioPlayButton url={audio} lang="en" autoPlay />
              ) : (
                <div className="flex items-center gap-2 rounded-2xl border border-sky-700 bg-sky-900/30 px-4 py-4 text-sky-200 text-sm font-semibold">
                  <Ear className="w-5 h-5 shrink-0" /> Listen to your teacher.
                </div>
              )}

              {item.tiles ? (
                <>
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
                </>
              ) : (
                <input
                  value={typed}
                  onChange={e => setTyped(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !checked) { e.preventDefault(); check() } }}
                  disabled={checked}
                  maxLength={300}
                  autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false}
                  placeholder="Type what you hear…"
                  aria-label="What you hear"
                  className={`w-full rounded-2xl border px-4 py-3 text-base text-white bg-slate-800 focus:outline-none ${
                    checked ? (quiz.lastResult ? 'border-emerald-500' : 'border-red-500') : 'border-slate-700 focus:border-sky-500'
                  }`}
                />
              )}

              {!checked && (
                <button type="button" disabled={!text.trim()} onClick={check}
                  className="w-full py-3.5 rounded-2xl font-bold text-sm bg-sky-600 hover:bg-sky-500 disabled:opacity-40 disabled:cursor-not-allowed text-white">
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
              {checked && <QuizNextButton onClick={quiz.next} isLast={quiz.isLast} />}
            </motion.div>
          )}
        </AnimatePresence>

        <Stats correct={quiz.correctCount} score={quiz.score} left={Math.max(0, items.length - quiz.currentIndex - (checked ? 1 : 0))} />
      </div>
    </div>
  )
}
