'use client'

import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Check, ChevronLeft, MessageCircle } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import type { RealtimeChannel } from '@supabase/supabase-js'
import type { IndividualQuizResult } from '@/lib/mechanics/true-false/PlayerComponent'

interface Card { id: string; word: string; task: string }

export interface UseTheWordPlayerPanelProps {
  sessionId: string
  activityIndex: number
  participantId: string
  nickname: string
  items: Card[]
  channelRef: { current: RealtimeChannel | null }
  isLesson: boolean
  hostEnded: boolean
  accumulatedScore: number
  totalActivities: number
  onComplete: (result: IndividualQuizResult) => void
}

/** Live Use the Word: one card at a time — the word on top, the task under
 *  it; the student answers aloud and presses «Done». Nothing is scored. */
export function UseTheWordPlayerPanel({
  sessionId, activityIndex, participantId, nickname, items,
  channelRef, isLesson, hostEnded, accumulatedScore, totalActivities, onComplete,
}: UseTheWordPlayerPanelProps) {
  const [index, setIndex] = useState(0)
  const [done, setDone] = useState<Set<number>>(new Set())
  const [finished, setFinished] = useState(false)
  const completed = useRef(false)
  const doneRef = useRef(done)
  const onCompleteRef = useRef(onComplete)
  useEffect(() => { doneRef.current = done }, [done])
  useEffect(() => { onCompleteRef.current = onComplete }, [onComplete])
  useEffect(() => { setIndex(0); setDone(new Set()); setFinished(false); completed.current = false }, [activityIndex])

  // Where the student is, for the host (same event as Word Cards).
  useEffect(() => {
    if (!participantId) return
    channelRef.current?.send({ type: 'broadcast', event: 'word_cards_progress', payload: { participantId, cardIndex: index, flipped: false, activityIndex } })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, activityIndex])

  const nameOf = () => {
    try { return JSON.parse(localStorage.getItem(`participant_${sessionId}`) ?? '{}').nickname ?? nickname } catch { return nickname }
  }

  function finish() {
    if (completed.current) return
    completed.current = true
    const n = doneRef.current.size
    const result: IndividualQuizResult = { totalCards: items.length, correct: n, incorrect: 0, score: 0 }
    createClient().from('participant_progress').upsert({
      session_id: sessionId, participant_id: participantId, activity_index: activityIndex,
      score: 0, current_card_index: n, state: { correct: n, incorrect: 0, totalCards: items.length },
      updated_at: new Date().toISOString(),
    }, { onConflict: 'session_id,participant_id,activity_index' }).then(undefined, () => {})
    channelRef.current?.send({
      type: 'broadcast', event: 'game_complete',
      payload: { ...result, swipes: [], nickname: nameOf(), participantId, ...(isLesson && { activityIndex }) },
    })
    onCompleteRef.current(result)
  }
  const finishRef = useRef(finish)
  finishRef.current = finish
  useEffect(() => { if (hostEnded) finishRef.current() }, [hostEnded])

  function markDone() {
    if (finished) return
    if (!done.has(index)) {
      const next = new Set(done).add(index)
      setDone(next)
      channelRef.current?.send({
        type: 'broadcast', event: 'question_answer',
        payload: { participantId, nickname: nameOf(), questionIndex: index, correct: true, score: 0, activityIndex },
      })
      if (next.size >= items.length) { setFinished(true); return }
    }
    if (index < items.length - 1) setIndex(index + 1)
    else setFinished(true)
  }

  const card = items[index]
  return (
    <div className="flex-1 flex flex-col">
      <div className="px-4 pt-4 pb-2">
        {isLesson && (
          <div className="mb-3">
            <div className="flex justify-between text-xs text-slate-500 mb-1">
              <span>Activity {activityIndex + 1} of {totalActivities}</span>
              <span className="text-violet-400 font-semibold">{accumulatedScore} pts total</span>
            </div>
            <div className="flex gap-1">
              {Array.from({ length: totalActivities }, (_, i) => (
                <div key={i} className={`flex-1 h-1 rounded-full ${i < activityIndex ? 'bg-emerald-500' : i === activityIndex ? 'bg-sky-500' : 'bg-slate-700'}`} />
              ))}
            </div>
          </div>
        )}
        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-400">Card {Math.min(index + 1, items.length)} of {items.length}</span>
          <span className="text-sm font-semibold text-emerald-400">{done.size} done</span>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-4 py-3 gap-4">
        <AnimatePresence mode="wait">
          {!finished && card && (
            <motion.div key={index} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.2 }} className="w-full max-w-sm space-y-3">
              <div className={`rounded-3xl border bg-slate-800 px-6 py-6 text-center space-y-4 shadow-xl ${done.has(index) ? 'border-emerald-500' : 'border-slate-700'}`}>
                <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Use this</span>
                <p className="text-2xl font-black text-amber-300 leading-snug">{card.word}</p>
                <p className="text-base text-slate-100 leading-relaxed">{card.task}</p>
                <p className="flex items-center justify-center gap-1.5 text-xs text-slate-500"><MessageCircle className="w-3.5 h-3.5" />Answer aloud</p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setIndex(i => Math.max(0, i - 1))} disabled={index === 0}
                  className="flex items-center gap-1 px-3 py-3 rounded-2xl text-sm font-semibold text-slate-400 hover:text-slate-200 hover:bg-slate-800 disabled:opacity-30">
                  <ChevronLeft className="w-4 h-4" />Back
                </button>
                <button type="button" onClick={markDone}
                  className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-2xl font-bold text-sm bg-emerald-600 hover:bg-emerald-500 text-white active:scale-[0.98]">
                  <Check className="w-4 h-4" />{index < items.length - 1 ? 'Done → Next' : 'Done'}
                </button>
              </div>
            </motion.div>
          )}
          {finished && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              className="bg-slate-800/60 border border-slate-700 rounded-2xl px-6 py-5 flex items-center gap-3 text-sm"
              onAnimationComplete={() => setTimeout(() => finishRef.current(), 800)}>
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-slate-200">All cards done</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
