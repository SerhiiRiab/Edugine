'use client'

import { useState, useEffect, useRef } from 'react'
import { useRafTimer } from '@/lib/hooks/useRafTimer'
import { motion } from 'framer-motion'
import { Play, Pause, RotateCcw, Plus, StopCircle, Dices, Timer, ChevronDown, ChevronUp, History } from 'lucide-react'
import type { MechanicHostProps } from '@/lib/mechanics/types'
import type { DramaEventState, EventType } from './types'
import { EVENT_TYPES, EVENT_CONFIG, computeTimeLeft, eventPool, availableEventTypes } from './types'
import { flapSequence, flapDurations } from './flap-plan'
import { bindAudioUnlock, playLand, playTick } from '@/lib/sound/spin-sounds'
import { SoundToggle } from '@/components/ui/sound-toggle'

export function DramaEventHostComponent(_props: MechanicHostProps<DramaEventState>) {
  return null
}

// ── EventWheel: split-flap event board ───────────────────────────────────────
// A "breaking event" board that flips through the 8 event types, slowing down
// until it stops on the one the server picked (spinTargetIndex). Keeps its old
// name and props. Before the first spin it shows a READY card.

function FlapText({ index, fontSize }: { index: number; fontSize: number }) {
  if (index < 0) {
    return <><span aria-hidden style={{ fontSize: fontSize * 1.25 }}>🎭</span><span>Ready</span></>
  }
  const cfg = EVENT_CONFIG[EVENT_TYPES[index]]
  return <><span aria-hidden style={{ fontSize: fontSize * 1.25 }}>{cfg.emoji}</span><span>{cfg.label}</span></>
}

export function EventWheel({
  spinState,
  spinTargetIndex,
  size = 280,
}: {
  spinState: 'idle' | 'spinning' | 'done'
  spinTargetIndex: number | null
  size?: number
}) {
  const N = EVENT_TYPES.length
  // What the board shows (-1 = READY) and the leaf that is falling, if any
  const [shown, setShown] = useState(spinState === 'done' && spinTargetIndex !== null ? spinTargetIndex : -1)
  const [leaf, setLeaf] = useState<{ from: number; to: number; ms: number; key: number } | null>(null)
  const shownRef = useRef(shown)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const startedFor = useRef<number | null>(null)

  useEffect(() => {
    const clear = () => { timers.current.forEach(clearTimeout); timers.current = [] }
    const show = (i: number) => { shownRef.current = i; setShown(i) }

    if (spinState === 'idle') {
      startedFor.current = null
      return
    }
    if (spinState === 'done') {
      // Landed (or the host picked a type by hand): show it at once
      clear()
      setLeaf(null)
      if (spinTargetIndex !== null) show(spinTargetIndex)
      return
    }
    if (spinTargetIndex === null || startedFor.current === spinTargetIndex) return
    startedFor.current = spinTargetIndex

    clear()
    const seq = flapSequence(shownRef.current, spinTargetIndex, N)
    const durs = flapDurations(seq.length)
    let t = 0
    seq.forEach((next, k) => {
      const ms = durs[k]
      timers.current.push(setTimeout(() => {
        setLeaf({ from: shownRef.current, to: next, ms, key: k })
        playTick('flap')
      }, t))
      t += ms
      timers.current.push(setTimeout(() => show(next), t))
    })
    timers.current.push(setTimeout(() => setLeaf(null), t))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinState, spinTargetIndex])

  useEffect(() => () => { timers.current.forEach(clearTimeout) }, [])

  // Sound: a quiet clack per flip (above), a soft chime when the event is
  // revealed (after a draw or a manual pick, not when joining mid-event)
  const lastSpinState = useRef(spinState)
  useEffect(() => { bindAudioUnlock() }, [])
  useEffect(() => {
    if (lastSpinState.current !== 'done' && spinState === 'done') playLand('flap')
    lastSpinState.current = spinState
  }, [spinState])

  const landed = spinState === 'done' && shown >= 0
  const accent = shown >= 0 ? EVENT_CONFIG[EVENT_TYPES[shown]].color : '#f59e0b'
  const flapH = Math.round(size * 0.34)
  const fontSize = Math.round(size * 0.074)
  const top = leaf ? leaf.to : shown       // upper half: the next card
  const bottom = leaf ? leaf.from : shown  // lower half: still the old one

  const half = (index: number, part: 'top' | 'bottom') => (
    <div
      className="absolute left-0 right-0 overflow-hidden"
      style={{
        height: flapH / 2,
        [part]: 0,
        background: 'linear-gradient(#232323, #1a1a1a)',
        borderRadius: part === 'top' ? '8px 8px 0 0' : '0 0 8px 8px',
      }}
    >
      <div
        className="absolute left-0 right-0 flex items-center justify-center gap-3 font-bold uppercase text-neutral-50"
        style={{
          height: flapH,
          [part]: 0,
          fontSize,
          letterSpacing: '0.12em',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        }}
      >
        <FlapText index={index} fontSize={fontSize} />
      </div>
    </div>
  )

  return (
    <div
      className="play-keep flex-shrink-0 rounded-2xl"
      style={{
        width: size,
        padding: Math.round(size * 0.05),
        background: '#0a0a0a',
        boxShadow: landed
          ? `inset 0 0 0 2px ${accent}, 0 0 28px -4px ${accent}, 0 12px 30px -12px rgba(0,0,0,0.7)`
          : 'inset 0 0 0 2px #262626, 0 12px 30px -12px rgba(0,0,0,0.7)',
        transition: 'box-shadow 0.4s',
      }}
    >
      <div className="flex items-center justify-between mb-2.5 text-[10px] font-semibold uppercase text-neutral-400"
        style={{ letterSpacing: '0.16em' }}>
        <span className="whitespace-nowrap">⚡ Breaking event</span>
        <span className="flex items-center gap-1.5">
          <span className={`inline-block w-1.5 h-1.5 rounded-full ${spinState === 'spinning' ? 'animate-pulse' : ''}`}
            style={{ background: spinState === 'spinning' ? '#ef4444' : landed ? accent : '#404040' }} />
          {spinState === 'spinning' ? 'Live' : landed ? 'On air' : 'Standby'}
          <SoundToggle className="ml-1 w-6 h-6 -my-1 text-neutral-500 hover:text-neutral-200" />
        </span>
      </div>

      {/* The flap */}
      <div className="relative" style={{ height: flapH, perspective: 600 }}>
        {half(top, 'top')}
        {half(bottom, 'bottom')}
        {leaf && (
          <motion.div
            key={leaf.key}
            className="absolute left-0 right-0 top-0 z-10"
            style={{ height: flapH / 2, transformOrigin: 'bottom' }}
            initial={{ rotateX: 0 }}
            animate={{ rotateX: -90 }}
            transition={{ duration: (leaf.ms * 0.9) / 1000, ease: 'easeIn' }}
          >
            <div className="relative w-full h-full">{half(leaf.from, 'top')}</div>
          </motion.div>
        )}
        {/* The seam between the two plates: a faint line with a light edge, and hinge pins */}
        <div className="absolute left-0 right-0 z-20 pointer-events-none" style={{
          top: '50%', height: 2, marginTop: -1,
          background: 'linear-gradient(rgba(0,0,0,0.45) 50%, rgba(255,255,255,0.05) 50%)',
        }} />
        {(['left', 'right'] as const).map(side => (
          <div key={side} className="absolute z-20 pointer-events-none rounded-sm" style={{
            [side]: -3, top: '50%', width: 6, height: 10, marginTop: -5,
            background: 'linear-gradient(#3a3a3a, #1a1a1a)', boxShadow: '0 0 0 1px #000',
          }} />
        ))}
      </div>

      {/* One light per event type */}
      <div className="flex justify-center gap-1.5 mt-3">
        {EVENT_TYPES.map((type, i) => (
          <span key={type} className="w-1.5 h-1.5 rounded-full transition-colors"
            style={{
              background: i === shown ? EVENT_CONFIG[type].color : '#333',
              boxShadow: i === shown ? `0 0 6px ${EVENT_CONFIG[type].color}` : 'none',
            }} />
        ))}
      </div>
    </div>
  )
}

// ── CircleTimer ───────────────────────────────────────────────────────────────

function CircleTimer({ timeLeft, total, running }: { timeLeft: number; total: number; running: boolean }) {
  const r = 42
  const circumference = 2 * Math.PI * r
  const progress = total > 0 ? Math.max(0, timeLeft) / total : 0
  const offset = circumference * (1 - progress)
  const isLow = total > 0 && timeLeft <= Math.min(15, Math.floor(total * 0.2))
  const stroke = isLow ? '#ef4444' : running ? '#0284c7' : '#94a3b8'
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

// ── Event Card ────────────────────────────────────────────────────────────────

export function EventCard({
  eventType,
  text,
  size = 'md',
}: {
  eventType: EventType
  text: string
  size?: 'sm' | 'md' | 'lg'
}) {
  const cfg = EVENT_CONFIG[eventType]
  const padClass = size === 'lg' ? 'px-6 py-5' : size === 'sm' ? 'px-3 py-2.5' : 'px-5 py-4'
  const textClass = size === 'lg' ? 'text-lg' : size === 'sm' ? 'text-sm' : 'text-base'
  return (
    <div className={`rounded-2xl border-2 ${padClass} space-y-2`} style={{ borderColor: cfg.color, backgroundColor: cfg.color + '18' }}>
      <div className="flex items-center gap-2">
        <span className="text-lg">{cfg.emoji}</span>
        <span className="text-xs font-bold uppercase tracking-wide" style={{ color: cfg.color }}>{cfg.label}</span>
      </div>
      <p className={`font-bold text-slate-800 leading-snug ${textClass}`}>{text}</p>
    </div>
  )
}

// ── Duration options ──────────────────────────────────────────────────────────

const DURATION_OPTIONS = [
  { label: '1 min', value: 60 },
  { label: '2 min', value: 120 },
  { label: '3 min', value: 180 },
  { label: '5 min', value: 300 },
  { label: 'Manual', value: 0 },
]

// ── Host Panel ─────────────────────────────────────────────────────────────────

export interface DramaEventHostPanelProps {
  state: DramaEventState
  isLastActivity: boolean
  isAdvancing: boolean
  isLesson?: boolean
  onNextActivity: () => void
  onEndLesson: () => void
  onEndGame: () => void
  onStart: () => Promise<void>
  onSpin: () => Promise<void>
  onSpinWithType: (type: EventType) => Promise<void>
  onTimerStart: () => Promise<void>
  onTimerPause: () => Promise<void>
  onTimerReset: () => Promise<void>
  onTimerExtend: () => Promise<void>
  onTimerExpired: () => Promise<void>
  onSetDuration: (seconds: number) => Promise<void>
  onNextEvent: (outcomeNote: string) => Promise<void>
  onEndScenario: () => Promise<void>
  onSetDebriefNote: (note: string) => Promise<void>
  onFinish: () => void
}

export function DramaEventHostPanel({
  state, isLastActivity, isAdvancing, isLesson = true,
  onNextActivity, onEndLesson, onEndGame,
  onStart, onSpin, onSpinWithType,
  onTimerStart, onTimerPause, onTimerReset, onTimerExtend, onTimerExpired,
  onSetDuration, onNextEvent, onEndScenario, onSetDebriefNote, onFinish,
}: DramaEventHostPanelProps) {
  const [isBusy, setIsBusy] = useState(false)
  const displayTime = useRafTimer(
    () => computeTimeLeft(state),
    state.timerRunning && state.timerDuration !== 0,
    [state.timerRunning, state.timerStartedAt, state.timeLeftAtStart, state.timerDuration],
    onTimerExpired,
  )
  const [outcomeNote, setOutcomeNote] = useState('')
  const [showHistory, setShowHistory] = useState(false)
  const [showManual, setShowManual] = useState(false)
  const [debriefNote, setDebriefNote] = useState(state.debriefNote ?? '')
  const hasAnyCards = availableEventTypes(state).length > 0

  function wrap(fn: () => Promise<void>) {
    return async () => {
      if (isBusy) return
      setIsBusy(true)
      try { await fn() } finally { setIsBusy(false) }
    }
  }

  async function handleNextEvent() {
    if (isBusy) return
    setIsBusy(true)
    try {
      await onNextEvent(outcomeNote.trim())
      setOutcomeNote('')
    } finally { setIsBusy(false) }
  }

  // ── Finished ──────────────────────────────────────────────────────────────
  if (state.status === 'finished') {
    return (
      <div className="space-y-4">
        <div className="text-center py-4 space-y-1">
          <div className="text-4xl">🎭</div>
          <p className="font-bold text-slate-800 text-lg">Scenario complete!</p>
          <p className="text-sm text-slate-400">{state.eventHistory.length} event{state.eventHistory.length !== 1 ? 's' : ''} played</p>
        </div>

        {/* Debrief note */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Debrief note (shown to all)</p>
          <textarea
            value={debriefNote}
            onChange={e => { setDebriefNote(e.target.value); onSetDebriefNote(e.target.value) }}
            placeholder="Share your thoughts on what happened…"
            rows={3}
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-700
              focus:outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20
              resize-none transition-colors placeholder:text-slate-300"
          />
        </div>

        {/* Event history */}
        {state.eventHistory.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" />Event history
              </p>
            </div>
            <div className="divide-y divide-slate-100">
              {state.eventHistory.map((entry, i) => {
                const cfg = EVENT_CONFIG[entry.eventType]
                return (
                  <div key={i} className="px-4 py-3 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm">{cfg.emoji}</span>
                      <span className="text-xs font-bold uppercase tracking-wide" style={{ color: cfg.color }}>{cfg.label}</span>
                    </div>
                    <p className="text-sm text-slate-700 leading-snug">{entry.text}</p>
                    {entry.outcomeNote && (
                      <p className="text-xs text-slate-400 italic">→ {entry.outcomeNote}</p>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        <div className="flex gap-3 justify-center flex-wrap pt-2">
          {isLesson ? (
            <>
              {!isLastActivity && (
                <button onClick={onNextActivity} disabled={isAdvancing}
                  className="flex items-center gap-2 bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-bold py-3 px-5 rounded-xl text-sm transition-colors">
                  {isAdvancing ? 'Loading...' : 'Next activity →'}
                </button>
              )}
              <button onClick={onEndLesson} disabled={isAdvancing}
                className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white font-bold py-3 px-5 rounded-xl text-sm transition-colors">
                {isLastActivity ? 'Finish lesson!' : 'End lesson'}
              </button>
            </>
          ) : (
            <button onClick={onFinish}
              className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-3 px-5 rounded-xl text-sm transition-colors">
              <StopCircle className="w-4 h-4" />End game
            </button>
          )}
        </div>
      </div>
    )
  }

  // ── Waiting (setup) ────────────────────────────────────────────────────────
  if (state.status === 'waiting') {
    return (
      <div className="space-y-4">
        {/* Scenario */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Scenario</p>
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
            {state.scenario || <span className="text-slate-300 italic">No scenario set — add one in the content editor.</span>}
          </p>
        </div>

        {/* Duration */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Timer className="w-4 h-4 text-slate-400" />
            <p className="text-sm font-semibold text-slate-700">Discussion timer</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            {DURATION_OPTIONS.map(opt => (
              <button key={opt.value} type="button" onClick={wrap(() => onSetDuration(opt.value))}
                className={`px-4 py-2 rounded-xl border-2 text-sm font-semibold transition-all ${
                  state.timerDuration === opt.value
                    ? 'border-sky-500 bg-sky-50 text-sky-700'
                    : 'border-slate-200 text-slate-500 hover:border-sky-300'
                }`}>
                {opt.label}
              </button>
            ))}
          </div>
          <button onClick={wrap(onStart)} disabled={isBusy}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl
              bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white font-bold text-sm transition-colors">
            <Dices className="w-4 h-4" />Start Scenario
          </button>
        </div>
      </div>
    )
  }

  // ── Active ─────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-4">

      {/* Scenario (compact) */}
      <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3">
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1">Scenario</p>
        <p className="text-sm text-slate-700 leading-snug line-clamp-3 whitespace-pre-line">{state.scenario}</p>
      </div>

      {/* Wheel */}
      <div className="flex justify-center">
        <EventWheel spinState={state.spinState} spinTargetIndex={state.spinTargetIndex} size={270} />
      </div>

      {/* Spinning state */}
      {state.spinState === 'spinning' && (
        <div className="rounded-2xl bg-slate-50 border border-slate-200 px-5 py-4 text-center">
          <p className="text-slate-400 text-sm font-medium animate-pulse">Spinning…</p>
        </div>
      )}

      {/* Event card */}
      {state.spinState === 'done' && state.currentEventType && state.currentEventText && (
        <EventCard eventType={state.currentEventType} text={state.currentEventText} size="md" />
      )}

      {/* Controls */}
      <div className="space-y-2">

        {state.spinState === 'idle' && (
          <>
            {/* Time's up banner */}
            {state.timerExpired && (
              <div className="rounded-xl bg-orange-50 border border-orange-200 px-4 py-3 text-center space-y-0.5">
                <p className="text-orange-700 font-bold text-sm">⏰ Time's up!</p>
                <p className="text-orange-600 text-xs">Discussion ended. Spin for the next event or end the scenario.</p>
              </div>
            )}

            {!hasAnyCards && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-center space-y-0.5">
                <p className="text-amber-700 font-bold text-sm">No unused event cards left</p>
                <p className="text-amber-600 text-xs">
                  {state.eventHistory.length > 0
                    ? 'Every available card has already come up this session.'
                    : 'Re-enable built-in cards or add custom ones in the content editor.'}
                </p>
              </div>
            )}

            <button
              onClick={wrap(onSpin)}
              disabled={isBusy || !hasAnyCards}
              className={`w-full flex items-center justify-center gap-2 py-3 rounded-xl
                font-bold text-sm transition-colors shadow-sm disabled:opacity-40 text-white ${
                state.timerExpired
                  ? 'bg-orange-500 hover:bg-orange-600'
                  : 'bg-sky-600 hover:bg-sky-700'
              }`}
            >
              <Dices className="w-4 h-4" />{state.timerExpired ? 'Next event ⚡' : 'Draw an event'}
            </button>

            {state.timerExpired && (
              <button onClick={wrap(onEndScenario)} disabled={isBusy}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-slate-200
                  hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-slate-400
                  font-semibold text-sm transition-colors disabled:opacity-40">
                <StopCircle className="w-4 h-4" />End Scenario
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowManual(v => !v)}
              className="w-full text-center text-xs text-slate-400 hover:text-slate-600 font-medium py-1 transition-colors"
            >
              {showManual ? 'Hide manual selection ▲' : 'Choose manually ▼'}
            </button>

            {showManual && (
              <div className="grid grid-cols-4 gap-2 pt-1">
                {EVENT_TYPES.map(type => {
                  const cfg = EVENT_CONFIG[type]
                  const noCards = eventPool(state, type).length === 0
                  return (
                    <button
                      key={type}
                      type="button"
                      disabled={isBusy || noCards}
                      title={noCards ? 'No unused cards left for this event type' : undefined}
                      onClick={async () => {
                        setShowManual(false)
                        await wrap(() => onSpinWithType(type))()
                      }}
                      className="flex flex-col items-center gap-1 px-2 py-2.5 rounded-xl border border-slate-200
                        hover:border-sky-300 hover:bg-sky-50 disabled:opacity-40 disabled:hover:border-slate-200
                        disabled:hover:bg-transparent transition-colors text-center"
                    >
                      <span className="text-xl">{cfg.emoji}</span>
                      <span className="text-[10px] font-semibold text-slate-600 leading-tight">{cfg.label}</span>
                    </button>
                  )
                })}
              </div>
            )}
          </>
        )}

        {state.spinState === 'done' && (
          <>
            {/* Timer controls */}
            {state.timerDuration > 0 && (
              <div className="flex gap-2">
                <button onClick={wrap(state.timerRunning ? onTimerPause : onTimerStart)} disabled={isBusy}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl border border-slate-200
                    hover:bg-slate-50 text-slate-700 font-semibold text-sm transition-colors">
                  {state.timerRunning ? <><Pause className="w-4 h-4" />Pause</> : <><Play className="w-4 h-4" />Resume</>}
                </button>
                <button onClick={wrap(onTimerReset)} disabled={isBusy}
                  className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200
                    hover:bg-slate-50 text-slate-700 font-semibold text-sm transition-colors">
                  <RotateCcw className="w-4 h-4" />Reset
                </button>
                <button onClick={wrap(onTimerExtend)} disabled={isBusy}
                  className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200
                    hover:bg-slate-50 text-slate-700 font-semibold text-sm transition-colors">
                  <Plus className="w-3.5 h-3.5" />1m
                </button>
              </div>
            )}

            {/* Timer display */}
            {state.timerDuration > 0 && (
              <div className="flex justify-center">
                <div className="w-20 h-20">
                  <CircleTimer timeLeft={displayTime} total={state.timerDuration} running={state.timerRunning} />
                </div>
              </div>
            )}

            {/* Outcome note */}
            <div className="space-y-1">
              <p className="text-xs text-slate-400 font-medium">Decision / outcome note (optional)</p>
              <textarea
                value={outcomeNote}
                onChange={e => setOutcomeNote(e.target.value)}
                placeholder="What did the group decide?"
                rows={2}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-700
                  focus:outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20
                  resize-none transition-colors placeholder:text-slate-300"
              />
            </div>

            <button onClick={handleNextEvent} disabled={isBusy}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl
                bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white font-bold text-sm transition-colors">
              <Dices className="w-4 h-4" />Next Event
            </button>
          </>
        )}
      </div>

      {/* Duration picker (compact, during active) */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs text-slate-400 font-medium">Timer:</span>
        {DURATION_OPTIONS.map(opt => (
          <button key={opt.value} type="button" onClick={wrap(() => onSetDuration(opt.value))}
            className={`px-2.5 py-1 rounded-lg border text-xs font-semibold transition-all ${
              state.timerDuration === opt.value
                ? 'border-sky-500 bg-sky-50 text-sky-700'
                : 'border-slate-200 text-slate-400 hover:border-sky-300'
            }`}>
            {opt.label}
          </button>
        ))}
      </div>

      {/* Event history (collapsible) */}
      {state.eventHistory.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowHistory(v => !v)}
            className="w-full flex items-center justify-between px-5 py-3 text-xs font-semibold
              text-slate-500 uppercase tracking-wide hover:bg-slate-50 transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <History className="w-3.5 h-3.5" />History ({state.eventHistory.length})
            </span>
            {showHistory ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          {showHistory && (
            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {[...state.eventHistory].reverse().map((entry, i) => {
                const cfg = EVENT_CONFIG[entry.eventType]
                return (
                  <div key={i} className="px-4 py-3 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm">{cfg.emoji}</span>
                      <span className="text-xs font-bold uppercase" style={{ color: cfg.color }}>{cfg.label}</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-snug">{entry.text}</p>
                    {entry.outcomeNote && <p className="text-xs text-slate-400 italic">→ {entry.outcomeNote}</p>}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* End scenario */}
      <button onClick={wrap(onEndScenario)} disabled={isBusy}
        className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl
          border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-600
          text-slate-400 text-sm font-semibold transition-colors">
        <StopCircle className="w-4 h-4" />End Scenario
      </button>
    </div>
  )
}
