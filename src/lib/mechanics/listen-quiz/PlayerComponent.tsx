'use client'

import { useMemo, useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Check, Ear, X } from 'lucide-react'
import { isLessonAudioUrl } from '@/lib/lesson-audio'
import { isLessonImageUrl } from '@/lib/lesson-images'
import { AudioPlayButton } from '@/components/play/audio-play-button'
import { QuizHeader, QuizNextButton, shuffled, useIndividualQuiz, type IndividualQuizPanelProps } from '@/lib/mechanics/individual-quiz'
import { Stats } from '@/lib/mechanics/sentence-builder/PlayerComponent'

export interface ListenQuizLiveItem {
  id: string
  question: string
  options: string[]
  correctIndex: number
  audio_url?: string
  image_url?: string
  /** First question of a recording (Listen & Choose: every item). */
  clip_start?: boolean
}

/** Live Listening Quiz (and Listen & Choose, one recording per item, no question → «What did you hear?»): the clip stays on top while its questions change
 *  (it plays by itself once per clip); pick an option, see right / wrong. */
export function ListenQuizPlayerPanel(props: IndividualQuizPanelProps<ListenQuizLiveItem>) {
  const { items, activityIndex } = props
  const quiz = useIndividualQuiz(props, { manualNext: true })
  const item = items[quiz.currentIndex]
  const [picked, setPicked] = useState<number | null>(null)
  useEffect(() => { setPicked(null) }, [quiz.currentIndex])

  // Options in a fixed shuffled order per student (authors often put the right one first).
  const order = useMemo(
    () => (item ? shuffled(item.options.map((_, i) => i), `${props.participantId}:${item.id}`) : []),
    [item, props.participantId],
  )
  const audio = item && isLessonAudioUrl(item.audio_url) ? item.audio_url : null
  // The picture belongs to the recording: look back to its first question.
  const image = useMemo(() => {
    for (let i = quiz.currentIndex; i >= 0; i--) {
      if (isLessonImageUrl(items[i]?.image_url)) return items[i].image_url as string
      if (items[i]?.clip_start) return null
    }
    return null
  }, [items, quiz.currentIndex])
  const checked = quiz.lastResult !== null

  function choose(i: number) {
    if (!item || checked) return
    setPicked(i)
    quiz.answer(i === item.correctIndex, { choice: i })
  }

  return (
    <div className="flex-1 flex flex-col">
      <QuizHeader {...props} score={quiz.score} currentIndex={quiz.currentIndex} total={items.length} />

      <div className="flex-1 flex flex-col px-4 py-4 gap-5 overflow-y-auto">
        {item && image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" className="w-full max-h-56 object-cover rounded-2xl border border-slate-700" />
        )}
        {item && (audio ? (
          <AudioPlayButton key={audio} url={audio} lang="en" autoPlay />
        ) : (
          <div className="flex items-center gap-2 rounded-2xl border border-sky-700 bg-sky-900/30 px-4 py-4 text-sky-200 text-sm font-semibold">
            <Ear className="w-5 h-5 shrink-0" /> Listen to your teacher.
          </div>
        ))}

        <AnimatePresence mode="wait">
          {item && (
            <motion.div key={`${activityIndex}-${quiz.currentIndex}`}
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }} className="space-y-3">
              <p className="text-lg font-semibold text-white">{item.question || 'What did you hear?'}</p>
              <div className="grid gap-2">
                {order.map(i => {
                  const right = checked && i === item.correctIndex
                  const wrong = checked && i === picked && i !== item.correctIndex
                  return (
                    <button key={i} type="button" disabled={checked} onClick={() => choose(i)}
                      className={`w-full text-left px-4 py-3 rounded-2xl border font-semibold text-base transition-all ${
                        right ? 'border-emerald-500 bg-emerald-900/30 text-emerald-200'
                          : wrong ? 'border-red-500 bg-red-900/30 text-red-200'
                          : 'border-slate-600 bg-slate-800 text-slate-100 hover:border-sky-500'
                      }`}>
                      {item.options[i]}
                    </button>
                  )
                })}
              </div>
              {checked && (
                <div className="flex items-center gap-2 text-sm">
                  {quiz.lastResult
                    ? <><Check className="w-4 h-4 text-emerald-400" /><span className="text-emerald-300">Correct!</span></>
                    : <><X className="w-4 h-4 text-red-400" /><span className="text-red-300">Answer: <span className="font-semibold">{item.options[item.correctIndex]}</span></span></>}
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
