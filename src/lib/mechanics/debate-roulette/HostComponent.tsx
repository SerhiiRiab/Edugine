'use client'

import { useState, useEffect, useRef } from 'react'
import { useRafTimer } from '@/lib/hooks/useRafTimer'
import { motion } from 'framer-motion'
import { Play, Pause, RotateCcw, ChevronRight, StopCircle, Dices, Timer, Users, MessageSquare, ChevronDown, ChevronUp } from 'lucide-react'
import type { MechanicHostProps } from '@/lib/mechanics/types'
import type { DebateRouletteState } from './types'
import { computeTimeLeft } from './types'
import { avatarBg } from '@/lib/avatar-colors'

export function DebateRouletteHostComponent(_props: MechanicHostProps<DebateRouletteState>) {
  return null
}

// ── Wheel helpers ─────────────────────────────────────────────────────────────

// Jewel tones that sit well together; each slice is a soft radial gradient
// (lighter near the rim). Neighbours never share a colour.
const SEGMENT_COLORS: [string, string][] = [
  ['#7c3aed', '#5b21b6'], // violet
  ['#0284c7', '#075985'], // sky
  ['#059669', '#065f46'], // emerald
  ['#d97706', '#92400e'], // amber
  ['#db2777', '#9d174d'], // pink
  ['#0d9488', '#115e59'], // teal
  ['#4f46e5', '#3730a3'], // indigo
  ['#e11d48', '#9f1239'], // rose
]

function segmentColor(i: number, N: number): [string, string] {
  const L = SEGMENT_COLORS.length
  // Avoid the last slice matching the first when N wraps the palette
  if (i === N - 1 && N > 1 && i % L === 0) return SEGMENT_COLORS[(i + 3) % L]
  return SEGMENT_COLORS[i % L]
}

function polarToXY(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg - 90) * (Math.PI / 180)
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) }
}

function slicePath(cx: number, cy: number, r: number, start: number, end: number): string {
  const s = polarToXY(cx, cy, r, start)
  const e = polarToXY(cx, cy, r, end)
  const large = end - start > 180 ? 1 : 0
  return `M ${cx} ${cy} L ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${e.x.toFixed(2)} ${e.y.toFixed(2)} Z`
}

// Short label along the radius: whole words while they fit, else an ellipsis
function wheelLabel(topic: string, N: number): string {
  // Fits the ~100-unit radius at the font size RouletteWheel picks for N
  const maxChars = N <= 6 ? 15 : N <= 10 ? 16 : 17
  const full = topic.trim()
  if (full.length <= maxChars) return full
  const words = full.split(/\s+/)
  let out = ''
  for (const w of words) {
    const next = out ? `${out} ${w}` : w
    if (next.length > maxChars - 1) break
    out = next
  }
  if (!out) out = words[0].slice(0, maxChars - 1)
  return out + '…'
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
  // Stable per-instance ID prefix so path IDs don't clash when two wheels are on the same page
  const idPrefix = useRef(`rw${Math.random().toString(36).slice(2, 7)}`).current

  useEffect(() => {
    // Reset guard when turn resets so the same index can be reused next turn
    if (spinState === 'idle') {
      prevTargetRef.current = null
      return
    }
    if (spinState !== 'spinning' || spinTargetIndex === null) return
    if (spinTargetIndex === prevTargetRef.current) return
    prevTargetRef.current = spinTargetIndex

    const segAngle = 360 / Math.max(N, 1)
    // Centre angle of target segment (clockwise from top)
    const targetCentre = (spinTargetIndex + 0.5) * segAngle

    // CSS rotate(R) moves a point from θ to θ+R, so the segment AT the pointer
    // after rotation is the one originally at 360-R.  To land segment i:  R = 360 - centre
    const targetR = (360 - (targetCentre % 360)) % 360
    const currentMod = ((rotation % 360) + 360) % 360
    let delta = targetR - currentMod
    if (delta <= 0) delta += 360
    setRotation(r => r + delta + 5 * 360)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinState, spinTargetIndex])

  if (N === 0) {
    return (
      <div style={{ width: size, height: size }}
        className="flex items-center justify-center rounded-full bg-indigo-950 border-4 border-violet-300/60">
        <p className="text-slate-400 text-sm text-center px-6">No topics yet — add some in the content editor</p>
      </div>
    )
  }

  const cx = 150, cy = 150, r = 134
  const segAngle = 360 / N
  const isSpinning = spinState === 'spinning'
  const fontSize = N <= 6 ? 11 : N <= 10 ? 10 : 9
  const dots = Math.max(N * 2, 16)

  return (
    <div className="relative flex-shrink-0" style={{ position: 'relative', width: size, height: size }}>
      {/* Spinning part: slices, labels, rim lights */}
      <motion.div
        className="w-full h-full"
        style={{ width: '100%', height: '100%' }}
        animate={{ rotate: rotation }}
        transition={isSpinning
          ? { duration: 3.5, ease: [0.22, 0.68, 0.12, 1.0] }
          : { duration: 0 }}
      >
        <svg viewBox="0 0 300 300" className="w-full h-full" style={{ display: 'block', width: '100%', height: '100%' }}>
          <defs>
            {topics.map((_, i) => {
              const [light, dark] = segmentColor(i, N)
              return (
                <radialGradient key={`g${i}`} id={`${idPrefix}-g${i}`} cx="150" cy="150" r={r} gradientUnits="userSpaceOnUse">
                  <stop offset="0.15" stopColor={dark} />
                  <stop offset="1" stopColor={light} />
                </radialGradient>
              )
            })}
            {/* Radial text paths — from the hub out to the rim */}
            {topics.map((_, i) => {
              const midA = (i + 0.5) * segAngle
              const inner = polarToXY(cx, cy, 27, midA)
              const outer = polarToXY(cx, cy, 130, midA)
              return (
                <path
                  key={i}
                  id={`${idPrefix}-${i}`}
                  d={`M ${inner.x.toFixed(1)} ${inner.y.toFixed(1)} L ${outer.x.toFixed(1)} ${outer.y.toFixed(1)}`}
                />
              )
            })}
            <linearGradient id={`${idPrefix}-rim`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f5f3ff" />
              <stop offset="0.5" stopColor="#c4b5fd" />
              <stop offset="1" stopColor="#7c3aed" />
            </linearGradient>
          </defs>

          {/* Rim */}
          <circle cx={cx} cy={cy} r="149" fill="#1e1b4b" />
          <circle cx={cx} cy={cy} r="147" fill="none" stroke={`url(#${idPrefix}-rim)`} strokeWidth="2" opacity="0.9" />
          <circle cx={cx} cy={cy} r="141.5" fill="#1e1b4b" />

          {/* Rim lights */}
          {Array.from({ length: dots }, (_, i) => {
            const p = polarToXY(cx, cy, 141.5, (i * 360) / dots)
            return <circle key={`d${i}`} cx={p.x.toFixed(1)} cy={p.y.toFixed(1)} r="2.2"
              fill={i % 2 === 0 ? '#fef3c7' : '#c4b5fd'} opacity={i % 2 === 0 ? 0.95 : 0.6} />
          })}

          {topics.map((topic, i) => (
            <g key={i}>
              {N === 1
                ? <circle cx={cx} cy={cy} r={r} fill={`url(#${idPrefix}-g${i})`} />
                : <path d={slicePath(cx, cy, r, i * segAngle, (i + 1) * segAngle)} fill={`url(#${idPrefix}-g${i})`} />}
              <text
                fill="#ffffff"
                fontSize={fontSize}
                fontWeight="600"
                letterSpacing="0.2"
                fontFamily="ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif"
                style={{ userSelect: 'none', paintOrder: 'stroke', stroke: 'rgba(15,23,42,0.25)', strokeWidth: 2 }}
              >
                <textPath href={`#${idPrefix}-${i}`} startOffset="50%" textAnchor="middle" dominantBaseline="central">
                  {wheelLabel(topic, N)}
                </textPath>
              </text>
            </g>
          ))}

          {/* Thin light dividers */}
          {N > 1 && topics.map((_, i) => {
            const e = polarToXY(cx, cy, r, i * segAngle)
            return <line key={`l${i}`} x1={cx} y1={cy} x2={e.x.toFixed(1)} y2={e.y.toFixed(1)}
              stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
          })}
          <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="1" />
        </svg>
      </motion.div>

      {/* Static layer: soft gloss, hub and pointer (they don't spin) */}
      <svg viewBox="0 0 300 300" className="absolute inset-0 w-full h-full pointer-events-none"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }}>
        <defs>
          <radialGradient id={`${idPrefix}-gloss`} cx="0.35" cy="0.25" r="0.75">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.22" />
            <stop offset="0.55" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="1" stopColor="#000000" stopOpacity="0.18" />
          </radialGradient>
          <radialGradient id={`${idPrefix}-hub`} cx="0.4" cy="0.35" r="0.7">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#ddd6fe" />
          </radialGradient>
          <filter id={`${idPrefix}-sh`} x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#1e1b4b" floodOpacity="0.45" />
          </filter>
        </defs>
        {/* Soft ground shadow */}
        <ellipse cx={cx} cy="296" rx="110" ry="5" fill="#0f172a" opacity="0.12" />
        <circle cx={cx} cy={cy} r={r} fill={`url(#${idPrefix}-gloss)`} />

        {/* Hub */}
        <g filter={`url(#${idPrefix}-sh)`}>
          <circle cx={cx} cy={cy} r="22" fill={`url(#${idPrefix}-hub)`} />
        </g>
        <circle cx={cx} cy={cy} r="22" fill="none" stroke="#c4b5fd" strokeWidth="1.5" />
        <circle cx={cx} cy={cy} r="8" fill="#7c3aed" />
        <circle cx={cx - 2} cy={cy - 2} r="2.5" fill="#ffffff" opacity="0.7" />

        {/* Pointer: a pin that dips into the wheel at the top */}
        <g filter={`url(#${idPrefix}-sh)`}>
          <path d="M 150 30 C 146 22, 136 14, 136 4 A 14 14 0 1 1 164 4 C 164 14, 154 22, 150 30 Z"
            fill={`url(#${idPrefix}-hub)`} stroke="#7c3aed" strokeWidth="2" />
        </g>
        <circle cx={cx} cy="4" r="5" fill="#7c3aed" />
      </svg>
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
