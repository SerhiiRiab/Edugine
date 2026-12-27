'use client'

import { useState } from 'react'
import { useRafTimer } from '@/lib/hooks/useRafTimer'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Mic, Play, Pause, RotateCcw, ChevronRight, StopCircle, PartyPopper, Users, MessageCircle,
} from 'lucide-react'
import type { TalkTimeState } from './types'
import { computeTalkPrepLeft, computeTimeLeft } from './types'
import { avatarBg } from '@/lib/avatar-colors'
import { NextStepLabel } from '@/components/tutor/host-step-guide'

const DURATIONS = [30, 60, 90, 120]

function CircleTimer({ timeLeft, total, running, prep }: { timeLeft: number; total: number; running: boolean; prep: number }) {
  const r = 42
  const circumference = 2 * Math.PI * r
  const progress = total > 0 ? Math.max(0, timeLeft) / total : 0
  const offset = circumference * (1 - progress)
  const isLow = running && prep === 0 && timeLeft <= Math.min(10, Math.floor(total * 0.2))
  const stroke = prep > 0 ? '#f59e0b' : isLow ? '#ef4444' : running ? '#059669' : '#94a3b8'
  return (
    <svg viewBox="0 0 100 100" className="w-full h-full" aria-label={`${timeLeft} seconds`}>
      <circle cx="50" cy="50" r={r} fill="none" stroke="#e2e8f0" strokeWidth="7" />
      <circle
        cx="50" cy="50" r={r} fill="none" stroke={stroke} strokeWidth="7"
        strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round"
        transform="rotate(-90 50 50)"
        style={{ transition: 'stroke-dashoffset 0.9s linear, stroke 0.3s' }}
      />
      <text x="50" y="49" textAnchor="middle" fill={stroke} fontSize="26" fontWeight="bold" fontFamily="inherit">
        {prep > 0 ? prep : timeLeft}
      </text>
      <text x="50" y="65" textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="inherit">
        {prep > 0 ? 'get ready' : 'sec'}
      </text>
    </svg>
  )
}

export interface TalkTimeHostPanelProps {
  state: TalkTimeState
  participants: { id: string; nickname: string; online: boolean }[]
  isLastActivity: boolean
  isAdvancing: boolean
  isLesson?: boolean
  instructions?: string | null
  onNextActivity: () => void
  onEndLesson: () => void
  onTimerStart: () => Promise<void>
  onTimerPause: () => Promise<void>
  onTimerReset: () => Promise<void>
  onNextTurn: () => Promise<void>
  onNextPrompt: () => Promise<void>
  /** Kept for callers; the panel no longer shows it (it did what Next turn does). */
  onSkipTurn?: () => Promise<void>
  onAssignTurn: (participantId: string) => Promise<void>
  onSetDuration?: (seconds: number) => Promise<void>
  onFinish: () => Promise<void>
}

export function TalkTimeHostPanel({
  state, participants, isLastActivity, isAdvancing, isLesson = true, instructions,
  onNextActivity, onEndLesson, onTimerStart, onTimerPause, onTimerReset,
  onNextTurn, onNextPrompt, onAssignTurn, onSetDuration, onFinish,
}: TalkTimeHostPanelProps) {
  const [isBusy, setIsBusy] = useState(false)
  const displayTime = useRafTimer(
    () => computeTimeLeft(state),
    state.timerRunning,
    [state.timerRunning, state.timerStartedAt, state.timeLeftAtStart],
    () => busy(onTimerPause),
  )
  const prep = useRafTimer(
    () => computeTalkPrepLeft(state),
    computeTalkPrepLeft(state) > 0,
    [state.timerRunning, state.timerStartedAt],
  )

  async function busy(fn: () => Promise<void>) {
    if (isBusy) return
    setIsBusy(true)
    try { await fn() } finally { setIsBusy(false) }
  }

  const n = state.turnOrder.length
  const currentPlayerId = state.turnOrder[state.currentTurnIndex] ?? null
  const currentPlayer = participants.find(p => p.id === currentPlayerId)
  const currentIdx = participants.findIndex(p => p.id === currentPlayerId)
  const nextPlayerId = n > 1 ? state.turnOrder[(state.currentTurnIndex + 1) % n] : null
  const nextPlayer = participants.find(p => p.id === nextPlayerId)
  const currentPrompt = state.prompts[state.currentPromptIndex] ?? ''
  const hasMorePrompts = state.currentPromptIndex < state.prompts.length - 1
  const fresh = !state.timerRunning && displayTime >= state.timerDuration
  const timeUp = !state.timerRunning && displayTime === 0
  const speaking = state.timerRunning && prep === 0

  // ── Finish screen ────────────────────────────────────────────────────────────
  if (state.status === 'finished') {
    return (
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="bg-gradient-to-r from-emerald-50 to-teal-50 rounded-2xl border border-emerald-200 px-6 py-5 text-center">
          <div className="mb-2 text-emerald-500"><PartyPopper className="w-10 h-10 inline" /></div>
          <h2 className="text-xl font-bold text-slate-800">Talk Time Complete!</h2>
          <p className="text-slate-500 text-sm mt-1">
            {state.currentPromptIndex + 1} of {state.prompts.length} prompt{state.prompts.length !== 1 ? 's' : ''} covered
          </p>
        </div>
        <div className="flex gap-3">
          <button onClick={onEndLesson} disabled={isAdvancing}
            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-slate-400 text-sm font-semibold disabled:opacity-50 transition-colors">
            <StopCircle className="w-4 h-4" />{isLesson ? 'End lesson' : 'End activity'}
          </button>
          <button onClick={onNextActivity} disabled={isAdvancing}
            className="flex-1 flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white font-bold px-6 py-3 rounded-xl text-sm transition-colors shadow-sm">
            {isAdvancing ? 'Loading...' : isLastActivity ? (isLesson ? 'Finish lesson!' : 'Finish') : <>Next activity <ChevronRight className="w-4 h-4" /></>}
          </button>
        </div>
      </div>
    )
  }

  const status = prep > 0
    ? `${currentPlayer?.nickname ?? 'The student'} is getting ready`
    : speaking ? `${currentPlayer?.nickname ?? 'The student'} is speaking`
      : timeUp ? "Time's up"
        : fresh ? `${currentPlayer?.nickname ?? 'Someone'}'s turn` : 'Paused'

  // ── Active screen ────────────────────────────────────────────────────────────
  return (
    <div className="max-w-3xl mx-auto space-y-4">

      {/* Stage: who, the question, the clock and the one main button */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-2.5 bg-slate-50 border-b border-slate-100">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <MessageCircle className="w-3.5 h-3.5" />Question {state.currentPromptIndex + 1} of {state.prompts.length}
          </span>
          <button type="button" onClick={() => busy(onNextPrompt)} disabled={isBusy || !hasMorePrompts}
            className="flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 disabled:text-slate-300 transition-colors">
            Next question<ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="px-5 py-5 flex items-start gap-5">
          <div className="w-28 h-28 shrink-0">
            <CircleTimer timeLeft={displayTime} total={state.timerDuration} running={state.timerRunning} prep={prep} />
          </div>
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex items-center gap-2">
              {currentPlayer && (
                <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 ${avatarBg(currentIdx >= 0 ? currentIdx : 0)}`}>
                  {currentPlayer.nickname[0]?.toUpperCase()}
                </span>
              )}
              <span className={`text-sm font-bold ${speaking ? 'text-emerald-700' : prep > 0 ? 'text-amber-600' : timeUp ? 'text-red-500' : 'text-slate-700'}`}>
                {status}
              </span>
              {speaking && <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />}
            </div>
            <AnimatePresence mode="wait">
              <motion.p
                key={state.currentPromptIndex}
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="text-slate-900 font-semibold text-lg leading-snug [text-wrap:balance]"
              >
                {currentPrompt || <span className="text-slate-400 italic">No prompts in this set</span>}
              </motion.p>
            </AnimatePresence>
            {instructions && (
              <p className="text-xs text-slate-500"><span className="font-semibold text-slate-600">Task:</span> {instructions}</p>
            )}
          </div>
        </div>

        {/* Main controls */}
        <div className="px-5 pb-5 space-y-3">
          <div className="flex items-stretch gap-2">
            <button type="button"
              onClick={() => busy(state.timerRunning ? onTimerPause : onTimerStart)}
              disabled={isBusy || (timeUp && !state.timerRunning) || !currentPlayer}
              className={`flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold transition-colors disabled:opacity-40 ${
                state.timerRunning
                  ? 'border border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100'
                  : fresh ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                    : 'border border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              }`}
            >
              {state.timerRunning ? <><Pause className="w-4 h-4" />Pause</> : <><Play className="w-4 h-4" />{fresh ? 'Start' : 'Resume'}</>}
            </button>
            <button type="button" onClick={() => busy(onTimerReset)} disabled={isBusy || fresh} title="Back to the full time"
              className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-500 text-sm font-semibold hover:bg-slate-50 disabled:opacity-40 transition-colors">
              <RotateCcw className="w-3.5 h-3.5" />Reset
            </button>
            {n > 1 && (
              <div className="flex-1 flex flex-col">
                <button type="button" onClick={() => busy(onNextTurn)} disabled={isBusy}
                  className={`flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold transition-colors disabled:opacity-50 ${
                    fresh ? 'border border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100' : 'bg-violet-600 hover:bg-violet-700 text-white shadow-sm'
                  }`}
                >
                  Next turn{nextPlayer ? `: ${nextPlayer.nickname}` : ''}<ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
          {timeUp && n > 1 && <NextStepLabel text={`Next: ${nextPlayer?.nickname ?? 'the next student'}`} />}
          <p className="text-xs text-slate-400">
            {n > 1
              ? `"Next turn" gives the next student ${state.timerDuration}s; their timer starts by itself after a 5-second get ready.`
              : 'One student: "Start" gives them the time; "Next question" for a new one.'}
          </p>
        </div>
      </div>

      {/* Students: who speaks, who is next; a click gives the turn */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm px-5 py-4">
        <div className="flex items-center justify-between gap-3 mb-3">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Turn order</p>
          <p className="text-xs text-slate-400">Click a student to give them the turn</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {state.turnOrder.map((pid, i) => {
            const p = participants.find(x => x.id === pid)
            const isCurrent = i === state.currentTurnIndex
            const isNext = pid === nextPlayerId && !isCurrent
            const pIdx = participants.findIndex(x => x.id === pid)
            return (
              <button key={pid} type="button" disabled={isCurrent || isBusy}
                onClick={() => busy(() => onAssignTurn(pid))}
                title={isCurrent ? undefined : `Give the turn to ${p?.nickname ?? '???'}`}
                className={`flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full border-2 transition-all ${
                  isCurrent ? 'border-emerald-400 bg-emerald-50 cursor-default'
                    : 'border-slate-100 bg-white hover:border-violet-300 hover:bg-violet-50 active:scale-95 disabled:opacity-50'
                }`}
              >
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0 ${avatarBg(pIdx >= 0 ? pIdx : i)}`}>
                  {(p?.nickname ?? '?')[0].toUpperCase()}
                </span>
                <span className={`text-sm font-semibold ${isCurrent ? 'text-emerald-700' : 'text-slate-600'}`}>{p?.nickname ?? '???'}</span>
                {isCurrent && <Mic className="w-3.5 h-3.5 text-emerald-600" />}
                {isNext && <span className="text-[10px] font-bold uppercase tracking-wide text-violet-500">next</span>}
              </button>
            )
          })}
          {n === 0 && (
            <div className="flex items-center gap-2 text-slate-400"><Users className="w-4 h-4" /><span className="text-sm">No participants</span></div>
          )}
        </div>
        {onSetDuration && (
          <div className="flex items-center gap-2 mt-4 pt-3 border-t border-slate-100">
            <span className="text-xs text-slate-400">Time per turn</span>
            <div className="flex rounded-lg border border-slate-200 overflow-hidden text-xs font-semibold">
              {DURATIONS.map(s => (
                <button key={s} type="button" disabled={isBusy} onClick={() => busy(() => onSetDuration(s))}
                  className={`px-3 py-1.5 transition-colors ${state.timerDuration === s ? 'bg-violet-100 text-violet-700' : 'text-slate-400 hover:bg-slate-50'}`}>
                  {s < 60 ? `${s}s` : s % 60 ? `${s / 60}m` : `${s / 60} min`}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Finish */}
      <div className="flex gap-3">
        <button onClick={onEndLesson} disabled={isAdvancing || isBusy}
          className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-slate-400 text-sm font-semibold disabled:opacity-50 transition-colors">
          <StopCircle className="w-4 h-4" />{isLesson ? 'End lesson' : 'End activity'}
        </button>
        <button onClick={() => busy(onFinish)} disabled={isAdvancing || isBusy}
          className="flex-1 flex items-center justify-center gap-2 border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 text-emerald-700 font-bold px-6 py-3 rounded-xl text-sm transition-colors">
          Finish Talk Time
        </button>
      </div>
    </div>
  )
}
