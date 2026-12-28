'use client'

import { useEffect, useMemo, useState } from 'react'
import { matchPool } from './core'
import { motion, AnimatePresence } from 'framer-motion'
import { Check, Ear, X } from 'lucide-react'
import { isLessonAudioUrl } from '@/lib/lesson-audio'
import { AudioPlayButton } from '@/components/play/audio-play-button'
import { QuizHeader, QuizNextButton, shuffled, useIndividualQuiz, type IndividualQuizPanelProps } from '@/lib/mechanics/individual-quiz'
import { Stats } from '@/lib/mechanics/sentence-builder/PlayerComponent'

export interface ListenMatchLiveItem { id: string; target: string; audio_url?: string }

/** Live Listen & Match: recordings one by one; for each pick its word among
 *  those whose recording hasn't come yet (the pool shrinks as on a matching
 *  sheet), topped up with earlier ones so there is always a real choice. */
export function ListenMatchPlayerPanel(props: IndividualQuizPanelProps<ListenMatchLiveItem>) {
  const { items, activityIndex } = props
  const quiz = useIndividualQuiz(props, { manualNext: true })
  const item = items[quiz.currentIndex]
  const targets = useMemo(() => shuffled(items.map((it, i) => ({ i, text: it.target })), `${props.participantId}:${items[0]?.id ?? ''}`), [items, props.participantId])
  const [picked, setPicked] = useState<number | null>(null)
  useEffect(() => { setPicked(null) }, [quiz.currentIndex])

  const audio = item && isLessonAudioUrl(item.audio_url) ? item.audio_url : null
  const checked = quiz.lastResult !== null
  const pool = useMemo(() => {
    const keep = new Set(matchPool(items.length, quiz.currentIndex, `${props.participantId}:${quiz.currentIndex}`))
    return targets.filter(t => keep.has(t.i))
  }, [targets, items.length, quiz.currentIndex, props.participantId])

  function choose(i: number) {
    if (!item || checked) return
    setPicked(i)
    quiz.answer(items[i].target === item.target, { choice: i })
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
              <p className="text-sm text-slate-400">Recording {quiz.currentIndex + 1} of {items.length}: which one is it?</p>
              {audio ? (
                <AudioPlayButton url={audio} lang="en" autoPlay />
              ) : (
                <div className="flex items-center gap-2 rounded-2xl border border-sky-700 bg-sky-900/30 px-4 py-4 text-sky-200 text-sm font-semibold">
                  <Ear className="w-5 h-5 shrink-0" /> Listen to your teacher.
                </div>
              )}
              <div className="grid gap-2 sm:grid-cols-2">
                {pool.map(t => {
                  const right = checked && items[t.i].target === item.target
                  const wrong = checked && t.i === picked && !right
                  return (
                    <button key={t.i} type="button" disabled={checked} onClick={() => choose(t.i)}
                      className={`text-left px-4 py-3 rounded-2xl border font-semibold text-base transition-all ${
                        right ? 'border-emerald-500 bg-emerald-900/30 text-emerald-200'
                          : wrong ? 'border-red-500 bg-red-900/30 text-red-200'
                          : 'border-slate-600 bg-slate-800 text-slate-100 hover:border-sky-500'
                      }`}>
                      {t.text}
                    </button>
                  )
                })}
              </div>
              {checked && (
                <div className="flex items-center gap-2 text-sm">
                  {quiz.lastResult
                    ? <><Check className="w-4 h-4 text-emerald-400" /><span className="text-emerald-300">Correct!</span></>
                    : <><X className="w-4 h-4 text-red-400" /><span className="text-red-300">Answer: <span className="font-semibold">{item.target}</span></span></>}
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
