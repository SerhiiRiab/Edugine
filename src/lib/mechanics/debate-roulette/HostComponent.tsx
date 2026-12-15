'use client'

import { useState, useEffect, useRef } from 'react'
import { useRafTimer } from '@/lib/hooks/useRafTimer'
import { Play, Pause, RotateCcw, ChevronRight, StopCircle, Dices, Timer, Users, MessageSquare, ChevronDown, ChevronUp } from 'lucide-react'
import type { MechanicHostProps } from '@/lib/mechanics/types'
import type { DebateRouletteState } from './types'
import { computeTimeLeft } from './types'
import { avatarBg } from '@/lib/avatar-colors'
import { bindAudioUnlock, playLand, playTick } from '@/lib/sound/spin-sounds'
import { SoundToggle } from '@/components/ui/sound-toggle'

export function DebateRouletteHostComponent(_props: MechanicHostProps<DebateRouletteState>) {
  return null
}

// ── Topic reel ────────────────────────────────────────────────────────────────
// A slot-machine cylinder turned on its side: topics sit on the faces and the
// reel rolls vertically until the chosen one stops in the lit window. The
// export keeps its old name (RouletteWheel) and props.

const REEL_COLORS: [string, string][] = [
  ['#8b5cf6', '#5b21b6'], // violet
  ['#0ea5e9', '#075985'], // sky
  ['#10b981', '#065f46'], // emerald
  ['#f59e0b', '#92400e'], // amber
  ['#ec4899', '#9d174d'], // pink
  ['#14b8a6', '#115e59'], // teal
  ['#6366f1', '#3730a3'], // indigo
  ['#f43f5e', '#9f1239'], // rose
]

function reelColor(i: number, N: number): [string, string] {
  const L = REEL_COLORS.length
  // Keep the last topic from matching the first one when the reel wraps
  if (i === N - 1 && N > 1 && i % L === 0) return REEL_COLORS[(i + 3) % L]
  return REEL_COLORS[i % L]
}

/** Faces on the reel: at least 12 so the cylinder stays round, a whole number of rounds of topics. */
export function reelFaceCount(N: number): number {
  return Math.max(12, Math.ceil(12 / Math.max(N, 1)) * N)
}

/**
 * Rotation (deg) that brings topic `target` into the window, at least `turns`
 * full turns past `current`. Face j sits at rotateX(-j·step), so rotating the
 * reel by R shows the face with j·step ≡ R (mod 360); face `target` shows topic
 * `target`.
 */
export function reelRotationFor(current: number, target: number, N: number, turns = 4): number {
  const step = 360 / reelFaceCount(N)
  const cur = ((current % 360) + 360) % 360
  let delta = target * step - cur
  if (delta < 0.5) delta += 360 // same face again (or float noise): one more round
  return current + delta + turns * 360
}

// ── RouletteWheel ─────────────────────────────────────────────────────────────

export function RouletteWheel({
  topics,
  spinState,
  spinTargetIndex,
  size = 280,
}: {
  topics: string[]
  spinState: 'idle' | 'spinning' | 'done'
  spinTargetIndex: number | null
  size?: number
}) {
  const N = topics.length
  const [rotation, setRotation] = useState(0)
  const prevTargetRef = useRef<number | null>(null)

  useEffect(() => {
    // Reset guard when turn resets so the same index can be reused next turn
    if (spinState === 'idle') {
      prevTargetRef.current = null
      return
    }
    if (spinState !== 'spinning' || spinTargetIndex === null) return
    if (spinTargetIndex === prevTargetRef.current) return
    prevTargetRef.current = spinTargetIndex
    setRotation(r => reelRotationFor(r, spinTargetIndex, N))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinState, spinTargetIndex])

  // Sound: a quiet tick each time a face passes the window, a chime on landing
  const reelRef = useRef<HTMLDivElement>(null)
  const lastSpinState = useRef(spinState)
  useEffect(() => { bindAudioUnlock() }, [])
  useEffect(() => {
    if (lastSpinState.current === 'spinning' && spinState === 'done') playLand('reel')
    lastSpinState.current = spinState
  }, [spinState])
  useEffect(() => {
    const el = reelRef.current
    if (spinState !== 'spinning' || !el || N === 0) return
    const step = 360 / reelFaceCount(N)
    const started = performance.now()
    let prevAngle: number | null = null
    let travelled = 0
    let lastFace: number | null = null
    let raf = 0
    const loop = () => {
      // rotateX(a) → matrix3d m22 = cos a, m23 = sin a
      const m = getComputedStyle(el).transform
      if (m.startsWith('matrix3d(')) {
        const v = m.slice(9, -1).split(',').map(Number)
        const a = (Math.atan2(v[6], v[5]) * 180) / Math.PI
        if (prevAngle !== null) travelled += ((a - prevAngle + 540) % 360) - 180
        prevAngle = a
        const face = Math.floor((travelled + step / 2) / step)
        if (lastFace !== null && face !== lastFace) playTick('reel')
        lastFace = face
      }
      if (performance.now() - started < 3700) raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [rotation, spinState, N])

  if (N === 0) {
    return (
      <div style={{ width: size, height: Math.round(size * 0.78) }}
        className="flex items-center justify-center rounded-2xl bg-indigo-950 border-2 border-violet-400/40">
        <p className="text-slate-300 text-sm text-center px-6">No topics yet — add some in the content editor</p>
      </div>
    )
  }

  const M = reelFaceCount(N)
  const step = 360 / M
  const faceH = Math.round(size * 0.165)
  const radius = faceH / (2 * Math.tan(Math.PI / M))
  const height = Math.round(size * 0.78)
  const isSpinning = spinState === 'spinning'
  const landed = spinState === 'done' && spinTargetIndex !== null
  const fontSize = size >= 270 ? 14 : 13

  return (
    <div
      className="relative flex-shrink-0 overflow-hidden rounded-2xl"
      style={{
        width: size,
        height,
        perspective: 900,
        background: 'linear-gradient(#1b1440, #2a1f5c 50%, #1b1440)',
        boxShadow: 'inset 0 0 0 2px #3b2f7a, inset 0 10px 30px rgba(0,0,0,0.55), 0 12px 30px -10px rgba(0,0,0,0.6)',
      }}
    >
      {/* The reel */}
      <div
        ref={reelRef}
        className="absolute"
        style={{
          left: 14, right: 14, top: '50%', height: 0,
          transformStyle: 'preserve-3d',
          transform: `translateZ(${-radius}px) rotateX(${rotation}deg)`,
          transition: isSpinning ? 'transform 3.5s cubic-bezier(0.22, 0.68, 0.12, 1)' : 'none',
        }}
      >
        {Array.from({ length: M }, (_, j) => {
          const i = j % N
          const [light, dark] = reelColor(i, N)
          return (
            <div
              key={j}
              className="absolute left-0 right-0 flex items-center justify-center text-center font-semibold text-white"
              style={{
                height: faceH,
                marginTop: -faceH / 2,
                padding: '0 16px',
                fontSize,
                lineHeight: 1.2,
                background: `linear-gradient(160deg, ${light}, ${dark})`,
                borderTop: '1px solid rgba(255,255,255,0.14)',
                borderBottom: '1px solid rgba(0,0,0,0.25)',
                backfaceVisibility: 'hidden',
                transform: `rotateX(${-j * step}deg) translateZ(${radius}px)`,
              }}
            >
              <span className="line-clamp-2">{topics[i]}</span>
            </div>
          )
        })}
      </div>

      {/* Fade the faces that turn away */}
      <div className="absolute inset-0 pointer-events-none" style={{
        background: 'linear-gradient(#0b1020 0%, rgba(11,16,32,0.8) 14%, transparent 38%, transparent 62%, rgba(11,16,32,0.8) 86%, #0b1020 100%)',
      }} />

      {/* Window with side arrows */}
      <div className="absolute pointer-events-none rounded-xl transition-shadow duration-500" style={{
        left: 6, right: 6, top: '50%', height: faceH + 6, marginTop: -(faceH + 6) / 2,
        border: `2px solid ${landed ? '#fde68a' : '#c4b5fd'}`,
        boxShadow: landed
          ? '0 0 22px rgba(253,230,138,0.7), inset 0 0 12px rgba(253,230,138,0.35)'
          : '0 0 18px rgba(167,139,250,0.55), inset 0 0 12px rgba(167,139,250,0.27)',
      }}>
        <span className="absolute" style={{ top: '50%', left: -2, marginTop: -9, border: '9px solid transparent', borderLeftColor: '#fde68a' }} />
        <span className="absolute" style={{ top: '50%', right: -2, marginTop: -9, border: '9px solid transparent', borderRightColor: '#fde68a' }} />
      </div>

      <SoundToggle className="absolute top-1.5 right-1.5 z-10 w-7 h-7 bg-black/25 text-violet-200/70 hover:text-white" />
    </div>
  )
}

// ── CircleTimer ───────────────────────────────────────────────────────────────

function CircleTimer({ timeLeft, total, running }: { timeLeft: number; total: number; running: boolean }) {
  const r = 42
  const circumference = 2 * Math.PI * r
  const progress = total > 0 ? Math.max(0, timeLeft) / total : 0
  const offset = circumference * (1 - progress)
  const isLow = timeLeft <= Math.min(10, Math.floor(total * 0.2))
  const stroke = isLow ? '#ef4444' : running ? '#7c3aed' : '#94a3b8'
  return (
    <svg viewBox="0 0 100 100" className="w-full h-full">
      <circle cx="50" cy="50" r={r} fill="none" stroke="#e2e8f0" strokeWidth="7" />
      <circle cx="50" cy="50" r={r} fill="none"
        stroke={stroke} strokeWidth="7"
        strokeDasharray={circumference} strokeDashoffset={offset}
        strokeLinecap="round" transform="rotate(-90 50 50)"
        style={{ transition: 'stroke-dashoffset 0.9s linear, stroke 0.3s' }} />
      <text x="50" y="47" textAnchor="middle" fill={stroke} fontSize="24" fontWeight="bold" fontFamily="inherit">
        {total === 0 ? '∞' : timeLeft}
      </text>
      <text x="50" y="63" textAnchor="middle" fill="#94a3b8" fontSize="11" fontFamily="inherit">
        {total === 0 ? 'manual' : 'sec'}
      </text>
    </svg>
  )
}

// ── Host Panel ─────────────────────────────────────────────────────────────────

const DURATION_OPTIONS = [
  { label: '30s', value: 30 },
  { label: '1 min', value: 60 },
  { label: '2 min', value: 120 },
  { label: 'Manual', value: 0 },
]

export interface DebateRouletteHostPanelProps {
  state: DebateRouletteState
  participants: { id: string; nickname: string; online: boolean }[]
  isLastActivity: boolean
  isAdvancing: boolean
  isLesson?: boolean
  onNextActivity: () => void
  onEndLesson: () => void
  onSpin: () => Promise<void>
  onTimerStart: () => Promise<void>
  onTimerPause: () => Promise<void>
  onTimerReset: () => Promise<void>
  onNextTurn: () => Promise<void>
  onSetDuration: (seconds: number) => Promise<void>
  onStart: () => Promise<void>
  onFinish: () => Promise<void>
  onEndGame: () => void
}

export function DebateRouletteHostPanel({
  state, participants, isLastActivity, isAdvancing, isLesson = true,
  onNextActivity, onEndLesson, onEndGame,
  onSpin, onTimerStart, onTimerPause, onTimerReset,
  onNextTurn, onSetDuration, onStart, onFinish,
}: DebateRouletteHostPanelProps) {
  const [isBusy, setIsBusy] = useState(false)
  const displayTime = useRafTimer(
    () => computeTimeLeft(state),
    state.timerRunning && state.turnDuration !== 0,
    [state.timerRunning, state.timerStartedAt, state.timeLeftAtStart, state.turnDuration],
    () => wrap(onNextTurn)(),
  )
  const [showPhrases, setShowPhrases] = useState(false)

  function wrap(fn: () => Promise<void>) {
    return async () => {
      if (isBusy) return
      setIsBusy(true)
      try { await fn() } finally { setIsBusy(false) }
    }
  }

  const currentSpeakerId = state.turnOrder[state.currentSpeakerIndex]
  const currentParticipant = participants.find(p => p.id === currentSpeakerId)
  const currentParticipantIndex = participants.findIndex(p => p.id === currentSpeakerId)

  // Derive current topic from topics array + spinTargetIndex
  const currentTopic =
    state.spinState !== 'idle' && state.spinTargetIndex !== null
      ? (state.topics[state.spinTargetIndex] ?? null)
      : null

  if (state.status === 'finished') {
    return (
      <div className="space-y-4 text-center py-6">
        <div className="text-5xl">🎉</div>
        <p className="font-bold text-slate-800 text-lg">Debate complete!</p>
        <div className="flex gap-3 justify-center">
          {isLesson ? (
            <>
              {!isLastActivity && (
                <button onClick={onNextActivity} disabled={isAdvancing}
                  className="flex items-center gap-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white font-bold py-3 px-5 rounded-xl text-sm transition-colors shadow-sm">
                  {isAdvancing ? 'Loading...' : 'Next activity →'}
                </button>
              )}
              <button onClick={onEndLesson} disabled={isAdvancing}
                className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white font-bold py-3 px-5 rounded-xl text-sm transition-colors shadow-sm">
                {isLastActivity ? 'Finish lesson!' : 'End lesson'}
              </button>
            </>
          ) : (
            <button onClick={onEndGame}
              className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-3 px-5 rounded-xl text-sm transition-colors">
              <StopCircle className="w-4 h-4" />End game
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">

      {/* Setup: duration + start */}
      {state.status === 'waiting' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Timer className="w-4 h-4 text-slate-400" />
            <p className="text-sm font-semibold text-slate-700">Turn duration</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            {DURATION_OPTIONS.map(opt => (
              <button key={opt.value} type="button" onClick={wrap(() => onSetDuration(opt.value))}
                className={`px-4 py-2 rounded-xl border-2 text-sm font-semibold transition-all ${
                  state.turnDuration === opt.value
                    ? 'border-violet-500 bg-violet-50 text-violet-700'
                    : 'border-slate-200 text-slate-500 hover:border-violet-300'
                }`}>
                {opt.label}
              </button>
            ))}
          </div>
          <button onClick={wrap(onStart)} disabled={state.turnOrder.length === 0 || isBusy}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl
              bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white font-bold text-sm transition-colors">
            <Dices className="w-4 h-4" />Start Debate Roulette
          </button>
          {state.turnOrder.length === 0 && (
            <p className="text-xs text-center text-amber-500 flex items-center justify-center gap-1">
              <Users className="w-3.5 h-3.5" />Waiting for students to join…
            </p>
          )}
        </div>
      )}

      {state.status === 'active' && (
        <>
          {/* Current speaker */}
          <div className="flex items-center gap-3 bg-white rounded-2xl border border-slate-200 px-4 py-3">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-white shrink-0 ${avatarBg(currentParticipantIndex)}`}>
              {(currentParticipant?.nickname ?? '?')[0].toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-slate-800 truncate">{currentParticipant?.nickname ?? 'Unknown'}</p>
              <p className="text-xs text-slate-400">Round {state.currentRound ?? 1} · Turn {state.currentSpeakerIndex + 1} of {state.turnOrder.length}</p>
            </div>
            {state.currentPosition && (
              <span className={`px-3 py-1 rounded-full text-sm font-bold border shrink-0 ${
                state.currentPosition === 'for'
                  ? 'bg-emerald-100 text-emerald-700 border-emerald-300'
                  : 'bg-rose-100 text-rose-700 border-rose-300'
              }`}>
                {state.currentPosition === 'for' ? '🟢 For' : '🔴 Against'}
              </span>
            )}
          </div>

          {/* Roulette wheel */}
          <div className="flex justify-center">
            <RouletteWheel
              topics={state.topics}
              spinState={state.spinState}
              spinTargetIndex={state.spinTargetIndex}
              size={280}
            />
          </div>

          {/* Full topic text shown prominently below wheel */}
          {state.spinState === 'done' && currentTopic && (
            <div className={`rounded-2xl border-2 px-5 py-4 space-y-2 ${
              state.currentPosition === 'for'
                ? 'bg-emerald-50 border-emerald-300'
                : state.currentPosition === 'against'
                ? 'bg-rose-50 border-rose-300'
                : 'bg-slate-50 border-slate-200'
            }`}>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Topic</p>
              <p className="text-base font-bold text-slate-800 leading-snug">{currentTopic}</p>
              {state.currentPosition && (
                <p className={`text-sm font-semibold ${state.currentPosition === 'for' ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {state.currentPosition === 'for' ? '🟢 Argue FOR this statement' : '🔴 Argue AGAINST this statement'}
                </p>
              )}
            </div>
          )}

          {state.spinState === 'spinning' && (
            <div className="rounded-2xl bg-slate-50 border border-slate-200 px-5 py-4 text-center">
              <p className="text-slate-400 text-sm font-medium animate-pulse">Spinning…</p>
            </div>
          )}

          {/* Controls */}
          <div className="space-y-2">
            {/* Spin */}
            <button
              onClick={wrap(onSpin)}
              disabled={isBusy || state.spinState === 'spinning' || state.spinState === 'done'}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl
                bg-violet-600 hover:bg-violet-700 disabled:opacity-40 disabled:cursor-not-allowed
                text-white font-bold text-sm transition-colors shadow-sm"
            >
              <Dices className="w-4 h-4" />
              {state.spinState === 'spinning' ? 'Spinning…' : state.spinState === 'done' ? 'Spun ✓' : 'Spin!'}
            </button>

            {/* Timer controls */}
            {state.spinState === 'done' && state.turnDuration > 0 && (
              <div className="flex gap-2">
                <button onClick={wrap(state.timerRunning ? onTimerPause : onTimerStart)} disabled={isBusy}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl border border-slate-200
                    hover:bg-slate-50 text-slate-700 font-semibold text-sm transition-colors">
                  {state.timerRunning ? <><Pause className="w-4 h-4" />Pause</> : <><Play className="w-4 h-4" />Resume</>}
                </button>
                <button onClick={wrap(onTimerReset)} disabled={isBusy}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl border border-slate-200
                    hover:bg-slate-50 text-slate-700 font-semibold text-sm transition-colors">
                  <RotateCcw className="w-4 h-4" />Reset
                </button>
              </div>
            )}

            {/* Next turn */}
            {state.spinState === 'done' && (
              <button onClick={wrap(onNextTurn)} disabled={isBusy}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl
                  bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white font-bold text-sm transition-colors">
                <ChevronRight className="w-4 h-4" />Next Student
              </button>
            )}
          </div>

          {/* Timer display */}
          {state.turnDuration > 0 && state.spinState === 'done' && (
            <div className="flex justify-center">
              <div className="w-24 h-24">
                <CircleTimer timeLeft={displayTime} total={state.turnDuration} running={state.timerRunning} />
              </div>
            </div>
          )}

          {/* Duration picker (compact, during active) */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-slate-400 font-medium">Duration:</span>
            {DURATION_OPTIONS.map(opt => (
              <button key={opt.value} type="button" onClick={wrap(() => onSetDuration(opt.value))}
                className={`px-2.5 py-1 rounded-lg border text-xs font-semibold transition-all ${
                  state.turnDuration === opt.value
                    ? 'border-violet-500 bg-violet-50 text-violet-700'
                    : 'border-slate-200 text-slate-400 hover:border-violet-300'
                }`}>
                {opt.label}
              </button>
            ))}
          </div>

          {/* Turn order */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Turn order</p>
            <div className="space-y-1.5">
              {state.turnOrder.map((pid, idx) => {
                const p = participants.find(x => x.id === pid)
                const isCurrent = idx === state.currentSpeakerIndex
                const pIdx = participants.findIndex(x => x.id === pid)
                return (
                  <div key={pid} className={`flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors ${
                    isCurrent ? 'bg-violet-50 border border-violet-200' : 'bg-slate-50'
                  }`}>
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0 ${avatarBg(pIdx)}`}>
                      {(p?.nickname ?? '?')[0].toUpperCase()}
                    </div>
                    <span className={`text-sm font-medium flex-1 truncate ${isCurrent ? 'text-violet-700 font-bold' : 'text-slate-600'}`}>
                      {p?.nickname ?? pid}
                    </span>
                    {isCurrent && <span className="text-xs text-violet-500 font-semibold shrink-0">Speaking</span>}
                    {!p?.online && <span className="w-2 h-2 rounded-full bg-slate-300 shrink-0" />}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Useful phrases — collapsible */}
          {(state.usefulPhrases ?? []).length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowPhrases(v => !v)}
                className="w-full flex items-center justify-between px-5 py-3 text-xs font-semibold
                  text-slate-500 uppercase tracking-wide hover:bg-slate-50 transition-colors"
              >
                <span className="flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5" />
                  Useful phrases ({state.usefulPhrases.length})
                </span>
                {showPhrases ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
              {showPhrases && (
                <div className="px-5 pb-4 space-y-1 border-t border-slate-100">
                  {state.usefulPhrases.map((phrase, i) => (
                    <div key={i} className="flex items-start gap-2 text-sm text-slate-600">
                      <span className="text-slate-300 shrink-0 mt-0.5">•</span>
                      <span>{phrase}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* End controls */}
          <button onClick={wrap(onFinish)} disabled={isBusy}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl
              border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-600
              text-slate-400 text-sm font-semibold transition-colors">
            <StopCircle className="w-4 h-4" />End Activity
          </button>
        </>
      )}
    </div>
  )
}
