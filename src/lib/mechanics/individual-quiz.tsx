'use client'

// Shared plumbing for self-paced individual quizzes in a live session
// (Sentence Builder, Find the Mistake): the same broadcasts and progress rows
// as Fill the Gap; the answer itself ({ text } / { word }) also goes to the
// host as `quizAnswer`, shown by QuizIndividualHostPanel.

import { useEffect, useRef, useState } from 'react'
import { playAnswer } from '@/lib/sound/feedback'
import { motion } from 'framer-motion'
import { createClient } from '@/lib/supabase/client'
import type { RealtimeChannel } from '@supabase/supabase-js'
import type { IndividualQuizResult } from '@/lib/mechanics/true-false/PlayerComponent'

export interface IndividualQuizPanelProps<Item> {
  sessionId: string
  activityIndex: number
  participantId: string
  nickname: string
  items: Item[]
  channelRef: { current: RealtimeChannel | null }
  isLesson: boolean
  hostEnded: boolean
  accumulatedScore: number
  totalActivities: number
  onComplete: (result: IndividualQuizResult) => void
}

function storedNickname(sessionId: string, fallback: string): string {
  try { return JSON.parse(localStorage.getItem(`participant_${sessionId}`) ?? '{}').nickname ?? fallback } catch { return fallback }
}

/** Question index, score and the answer/finish side effects. */
export function useIndividualQuiz<Item extends { id: string }>(
  props: IndividualQuizPanelProps<Item>,
  /** manualNext: after an answer the result stays until the student presses
   *  «Next» (`next()`), e.g. listening, where they need time to compare. */
  options: { manualNext?: boolean } = {},
) {
  const { sessionId, activityIndex, participantId, nickname, items, channelRef, isLesson, hostEnded, onComplete } = props
  const [currentIndex, setCurrentIndex] = useState(0)
  const [score, setScore] = useState(0)
  const [correctCount, setCorrectCount] = useState(0)
  const [lastResult, setLastResult] = useState<boolean | null>(null)

  const done = useRef(false)
  const scoreRef = useRef(0)
  const correctRef = useRef(0)
  const onCompleteRef = useRef(onComplete)
  useEffect(() => { onCompleteRef.current = onComplete }, [onComplete])

  const finishRef = useRef<() => void>(() => {})
  finishRef.current = () => {
    if (done.current) return
    done.current = true
    const result: IndividualQuizResult = {
      totalCards: items.length,
      correct: correctRef.current,
      incorrect: items.length - correctRef.current,
      score: scoreRef.current,
    }
    if (participantId) {
      createClient().from('participant_progress').upsert({
        session_id: sessionId,
        participant_id: participantId,
        activity_index: activityIndex,
        score: scoreRef.current,
        current_card_index: items.length,
        state: { correct: result.correct, incorrect: result.incorrect, totalCards: items.length },
        updated_at: new Date().toISOString(),
      }, { onConflict: 'session_id,participant_id,activity_index' }).then(undefined, () => {})
    }
    channelRef.current?.send({
      type: 'broadcast',
      event: 'game_complete',
      payload: {
        ...result,
        swipes: [],
        nickname: storedNickname(sessionId, nickname),
        participantId,
        ...(isLesson && { activityIndex }),
      },
    })
    onCompleteRef.current(result)
  }

  useEffect(() => { if (hostEnded) finishRef.current() }, [hostEnded])

  /** Records one answer, shows the result, then moves on. */
  function answer(correct: boolean, payload: Record<string, unknown>) {
    playAnswer(correct)
    if (done.current || lastResult !== null) return
    const item = items[currentIndex]
    if (!item) return
    if (correct) {
      scoreRef.current += 1
      correctRef.current += 1
      setScore(scoreRef.current)
      setCorrectCount(correctRef.current)
    }
    setLastResult(correct)

    channelRef.current?.send({
      type: 'broadcast',
      event: 'question_answer',
      payload: {
        participantId,
        nickname: storedNickname(sessionId, nickname),
        questionIndex: currentIndex,
        correct,
        score: scoreRef.current,
        activityIndex,
        quizAnswer: payload,
      },
    })
    if (participantId) {
      createClient().from('session_events').insert({
        session_id: sessionId,
        participant_id: participantId,
        event_type: 'question_answer',
        payload: { item_id: item.id, question_index: currentIndex, activity_index: activityIndex, correct, ...payload },
      }).then(undefined, () => {})
    }

    if (!options.manualNext) setTimeout(() => goNext(currentIndex), 2000)
  }

  function goNext(from: number) {
    const next = from + 1
    if (next >= items.length) setTimeout(() => finishRef.current(), 300)
    else { setLastResult(null); setCurrentIndex(next) }
  }

  /** Moves on after an answer (manualNext mode). */
  function next() {
    if (done.current || lastResult === null) return
    goNext(currentIndex)
  }

  const isLast = currentIndex >= items.length - 1
  return { currentIndex, score, correctCount, lastResult, answer, next, isLast }
}

/** «Next →» / «Finish» under the result, for manualNext quizzes; focused, so
 *  Enter moves on too. */
export function QuizNextButton({ onClick, isLast }: { onClick: () => void; isLast: boolean }) {
  return (
    <button type="button" autoFocus onClick={onClick}
      className="w-full py-3.5 rounded-2xl font-bold text-sm bg-sky-600 hover:bg-sky-500 text-white">
      {isLast ? 'Finish' : 'Next →'}
    </button>
  )
}

/** Activity strip, question counter and progress bar — as in Fill the Gap. */
export function QuizHeader({ isLesson, activityIndex, totalActivities, accumulatedScore, score, currentIndex, total }: {
  isLesson: boolean; activityIndex: number; totalActivities: number; accumulatedScore: number
  score: number; currentIndex: number; total: number
}) {
  return (
    <div className="px-4 pt-4 pb-2">
      {isLesson && (
        <div className="mb-3">
          <div className="flex justify-between text-xs text-slate-500 mb-1">
            <span>Activity {activityIndex + 1} of {totalActivities}</span>
          </div>
          <div className="flex gap-1">
            {Array.from({ length: totalActivities }, (_, i) => (
              <div key={i} className={`flex-1 h-1 rounded-full transition-colors ${
                i < activityIndex ? 'bg-emerald-500' : i === activityIndex ? 'bg-sky-500' : 'bg-slate-700'
              }`} />
            ))}
          </div>
        </div>
      )}
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm text-slate-400">Question {Math.min(currentIndex + 1, total)}/{total}</span>
      </div>
      <div className="h-1.5 rounded-full bg-slate-700 overflow-hidden">
        <motion.div className="h-full rounded-full bg-sky-500"
          animate={{ width: `${total ? (currentIndex / total) * 100 : 0}%` }} transition={{ duration: 0.3 }} />
      </div>
    </div>
  )
}

/** Deterministic shuffle (same seed → same order), so server and client
 *  render the same tiles; seed with participant + item. */
export function shuffled<T>(xs: T[], seed: string): T[] {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  const rand = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
