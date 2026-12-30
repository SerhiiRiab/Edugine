'use client'

import { useState } from 'react'
import { useTimerTicks } from '@/lib/sound/use-timer-ticks'
import { useRafTimer } from '@/lib/hooks/useRafTimer'
import { motion, AnimatePresence } from 'framer-motion'
import { PartyPopper, Headphones } from 'lucide-react'
import type { TalkTimeState } from './types'
import { computeTalkPrepLeft, computeTimeLeft } from './types'
import { avatarBg } from '@/lib/avatar-colors'

function CircleTimer({ timeLeft, total, running, isMyTurn, prep }: {
  timeLeft: number; total: number; running: boolean; isMyTurn: boolean; prep: number
}) {
  useTimerTicks(timeLeft, total, running && prep === 0)
  const r = 42
  const circumference = 2 * Math.PI * r
  const progress = total > 0 ? Math.max(0, timeLeft) / total : 0
  const offset = circumference * (1 - progress)
  const isLow = timeLeft <= Math.min(10, Math.floor(total * 0.2))
  const stroke = prep > 0 ? 'var(--color-amber-500)' : isLow && running ? 'var(--color-red-500)' : isMyTurn && running ? 'var(--color-violet-600)' : 'var(--color-slate-600)'

  return (
    <svg viewBox="0 0 100 100" className="w-full h-full">
      <circle cx="50" cy="50" r={r} fill="none" style={{ stroke: 'var(--color-slate-800)' }} strokeWidth="7" />
      <circle
        cx="50" cy="50" r={r} fill="none"
        
        strokeWidth="7"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform="rotate(-90 50 50)"
        style={{ stroke, transition: 'stroke-dashoffset 0.9s linear, stroke 0.3s' }}
      />
      <text x="50" y="47" textAnchor="middle" style={{ fill: stroke }} fontSize="24" fontWeight="bold" fontFamily="inherit">
        {prep > 0 ? prep : timeLeft}
      </text>
      <text x="50" y="63" textAnchor="middle" fill="#64748b" fontSize="10" fontFamily="inherit">
        {prep > 0 ? 'get ready' : 'sec'}
      </text>
    </svg>
  )
}

export interface TalkTimePlayerPanelProps {
  participantId: string
  nickname: string
  state: TalkTimeState
  participants: { id: string; nickname: string }[]
  instructions?: string | null
}

export function TalkTimePlayerPanel({
  participantId,
  state,
  participants,
  instructions,
}: TalkTimePlayerPanelProps) {
  const displayTime = useRafTimer(
    () => computeTimeLeft(state),
    state.timerRunning,
    [state.timerRunning, state.timerStartedAt, state.timeLeftAtStart],
  )

  const prep = useRafTimer(
    () => computeTalkPrepLeft(state),
    computeTalkPrepLeft(state) > 0,
    [state.timerRunning, state.timerStartedAt],
  )
  const noTimer = state.timerDuration === 0
  const speaking = noTimer || (state.timerRunning && prep === 0)
  const timeUp = !noTimer && !state.timerRunning && displayTime === 0

  const myPosition = state.turnOrder.indexOf(participantId)
  const isMyTurn = state.currentTurnIndex === myPosition && myPosition >= 0
  const currentPlayerId = state.turnOrder[state.currentTurnIndex] ?? null
  const currentPlayerName = participants.find(p => p.id === currentPlayerId)?.nickname
    ?? (currentPlayerId === participantId ? 'You' : 'Someone')
  const currentPrompt = state.prompts[state.currentPromptIndex] ?? ''
  const pIdx = participants.findIndex(p => p.id === currentPlayerId)
  const n = state.turnOrder.length
  const amNext = n > 1 && myPosition >= 0 && !isMyTurn && myPosition === (state.currentTurnIndex + 1) % n

  // ── Finish screen ────────────────────────────────────────────────────────────
  if (state.status === 'finished') {
    return (
      <div className="flex-1 overflow-y-auto bg-slate-900 flex flex-col items-center justify-center p-6">
        <motion.div
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', duration: 0.6 }}
          className="mb-3 text-emerald-400"
        >
          <PartyPopper className="w-12 h-12 inline" />
        </motion.div>
        <motion.h2
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.4 }}
          className="text-2xl font-bold text-white mb-1"
        >
          Talk Time Complete!
        </motion.h2>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="text-slate-400 text-sm mb-6"
        >
          Your teacher will continue the lesson
        </motion.p>

      </div>
    )
  }

  // ── Active screen ────────────────────────────────────────────────────────────
  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-slate-900">

      {/* Progress bar */}
      <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-end">
        <span className="text-xs text-slate-400 font-medium">
          Question {state.currentPromptIndex + 1}/{state.prompts.length}
        </span>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-4 gap-6">

        {/* Timer (none when the teacher runs it without one) */}
        {!noTimer && <div className="w-36 h-36">
          <CircleTimer
            timeLeft={displayTime}
            total={state.timerDuration}
            running={state.timerRunning}
            isMyTurn={isMyTurn}
            prep={prep}
          />
        </div>}

        {/* Turn indicator */}
        <AnimatePresence mode="wait">
          {isMyTurn ? (
            <motion.div
              key="my-turn"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="flex items-center gap-2 bg-emerald-900/50 border border-emerald-700/50
                rounded-full px-4 py-2"
            >
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-emerald-300 font-bold text-sm">
                {speaking ? 'Your turn — speak now!' : prep > 0 ? `Your turn — start in ${prep}` : timeUp ? "Time's up – well done!" : 'Your turn — get ready'}
              </span>
            </motion.div>
          ) : (
            <motion.div
              key="their-turn"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="flex items-center gap-2 bg-slate-800 border border-slate-700
                rounded-full px-4 py-2"
            >
              <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold
                text-white shrink-0 ${avatarBg(pIdx >= 0 ? pIdx : 0)}`}>
                {currentPlayerName[0]?.toUpperCase() ?? '?'}
              </div>
              <Headphones className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-slate-300 text-sm font-medium">
                {prep > 0 ? `${currentPlayerName} starts in ${prep}` : timeUp ? `${currentPlayerName} has finished` : `Listening to ${currentPlayerId === participantId ? 'you' : currentPlayerName}...`}
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* What to do now, in one line */}
        <p className="text-center text-sm text-slate-400 max-w-sm -mt-2">
          {isMyTurn
            ? speaking
              ? noTimer ? 'Answer the question below. Say as much as you can.' : 'Answer the question below and keep talking until the timer ends.'
              : prep > 0
                ? 'Read the question and think. Your time starts in a moment.'
                : timeUp
                  ? 'Your teacher will pass the turn to the next student.'
                  : 'Read the question below. Start speaking when your teacher starts the timer.'
            : amNext
              ? "Listen – you're next. Think about your own answer too."
              : 'Listen. Then you can ask a follow-up question or say if you agree.'}
        </p>

        {/* Instructions (above the prompt card) */}
        {instructions && (
          <div className="w-full max-w-sm bg-slate-800/50 border border-slate-600/40 rounded-xl px-4 py-2.5 text-center">
            <p className="text-xs font-semibold text-violet-400 uppercase tracking-wide mb-0.5">Task</p>
            <p className="text-sm text-slate-200 leading-snug">{instructions}</p>
          </div>
        )}

        {/* Prompt */}
        <AnimatePresence mode="wait">
          <motion.div
            key={state.currentPromptIndex}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.3 }}
            className={`w-full max-w-sm rounded-2xl border px-5 py-5 text-center ${
              isMyTurn
                ? 'bg-gradient-to-br from-emerald-900/40 to-teal-900/40 border-emerald-700/50'
                : 'bg-slate-800/60 border-slate-700'
            }`}
          >
            <p className={`text-lg font-semibold leading-relaxed ${
              isMyTurn ? 'text-white' : 'text-slate-300'
            }`}>
              {currentPrompt || <span className="text-slate-500 italic">Waiting for prompt...</span>}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}
