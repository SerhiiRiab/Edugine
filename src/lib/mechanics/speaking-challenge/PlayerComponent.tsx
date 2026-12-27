'use client'

import { useRafTimer } from '@/lib/hooks/useRafTimer'
import { motion, AnimatePresence } from 'framer-motion'
import { PartyPopper, Mic, Ear, Timer } from 'lucide-react'
import type { SpeakingChallengeState } from './types'
import { computePrepLeft, computeTurnTimeLeft, computeWordTimeLeft } from './types'
import { CARD_COPY, cardKind, cardText, mainCardKind } from './card-kind'
import { avatarBg } from '@/lib/avatar-colors'

export interface SpeakingChallengePlayerPanelProps {
  participantId: string
  state: SpeakingChallengeState
  participants: { id: string; nickname: string }[]
}

// The game's rule, before it starts: three short steps, the middle one
// worded for the kind of cards this set has.
function HowItWorks({ words }: { words: string[] }) {
  const kind = mainCardKind(words)
  const first = {
    word: 'A word appears on the screen.',
    starter: 'The start of a sentence appears on the screen.',
    phrase: 'A phrase appears on the screen.',
    topic: 'A topic appears on the screen.',
  }[kind]
  const steps = [first, CARD_COPY[kind].step, 'A new card comes? Keep talking – use that one too.']
  return (
    <ol className="space-y-2 text-left">
      {steps.map((s, i) => (
        <li key={i} className="flex items-start gap-3">
          <span className="w-6 h-6 shrink-0 rounded-full bg-violet-500/20 border border-violet-400/40 text-violet-300 text-xs font-bold flex items-center justify-center">
            {i + 1}
          </span>
          <span className="text-slate-200 text-sm leading-snug pt-0.5">{s}</span>
        </li>
      ))}
    </ol>
  )
}

function TopicBox({ text }: { text: string }) {
  return (
    <div className="w-full max-w-md mx-auto rounded-xl bg-slate-800/50 border border-slate-700/50 px-4 py-2.5">
      <p className="text-[10px] text-violet-400 font-semibold uppercase tracking-wider mb-0.5">Task</p>
      <p className="text-sm text-slate-300 leading-snug">{text}</p>
    </div>
  )
}

export function SpeakingChallengePlayerPanel({
  participantId, state, participants,
}: SpeakingChallengePlayerPanelProps) {
  const turnTime = useRafTimer(
    () => computeTurnTimeLeft(state),
    state.status === 'active' && state.turnDuration !== 0,
    [state.status, state.turnDuration, state.turnStartedAt],
  )
  const wordTime = useRafTimer(
    () => computeWordTimeLeft(state),
    state.status === 'active' && state.wordInterval !== 0,
    [state.status, state.wordInterval, state.wordChangedAt],
  )
  const prepLeft = useRafTimer(
    () => computePrepLeft(state),
    computePrepLeft(state) > 0,
    [state.status, state.turnStartedAt],
  )

  // ── Finished ──────────────────────────────────────────────────────────────────
  if (state.status === 'finished') {
    return (
      <div className="flex-1 overflow-y-auto bg-slate-900 flex flex-col items-center justify-center p-6">
        <motion.div
          initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', duration: 0.6 }}
          className="mb-3 text-violet-400"
        >
          <PartyPopper className="w-12 h-12 inline" />
        </motion.div>
        <h2 className="text-2xl font-bold text-white mb-1">Well done!</h2>
        <p className="text-slate-400 text-sm">Everyone has spoken. Your teacher will continue the lesson.</p>
      </div>
    )
  }

  // ── Waiting to start ──────────────────────────────────────────────────────────
  if (state.status === 'setup') {
    return (
      <div className="flex-1 overflow-y-auto bg-slate-900 flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-sm flex flex-col items-center gap-5">
          <div className="w-16 h-16 rounded-full bg-violet-900/50 border border-violet-700/50 flex items-center justify-center">
            <Mic className="w-7 h-7 text-violet-300" />
          </div>
          <div className="text-center">
            <h2 className="text-xl font-bold text-white">Speaking Challenge</h2>
            <p className="text-slate-400 text-sm mt-1">Here is how it works</p>
          </div>
          <div className="w-full rounded-2xl bg-slate-800/60 border border-slate-700/60 px-5 py-4">
            <HowItWorks words={state.words} />
          </div>
          {state.instructions && <TopicBox text={state.instructions} />}
          <p className="text-slate-500 text-xs">Your teacher will start it in a moment.</p>
        </div>
      </div>
    )
  }

  // ── Running ───────────────────────────────────────────────────────────────────
  const currentSpeakerId = state.turnOrder[state.currentSpeakerIndex]
  const isMyTurn = currentSpeakerId === participantId
  const currentSpeaker = participants.find(p => p.id === currentSpeakerId)
  const myPlace = state.turnOrder.indexOf(participantId)
  const turnsUntilMine = myPlace - state.currentSpeakerIndex
  const kind = cardKind(state.currentWord ?? '')
  const copy = CARD_COPY[kind]
  const card = cardText(state.currentWord ?? '')
  const turnLow = state.turnDuration > 0 && turnTime <= Math.min(10, Math.floor(state.turnDuration * 0.2))
  const wordPct = state.wordInterval > 0 ? Math.max(0, wordTime / state.wordInterval) * 100 : 0

  const preparing = prepLeft > 0
  const waitLine = myPlace < 0 || turnsUntilMine < 0
    ? 'Listen and help with ideas.'
    : turnsUntilMine === 1 ? "You're next – get ready!" : `Your turn is coming (${turnsUntilMine} more before you).`

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-slate-900">

      {/* Whose turn, what to do, and the turn clock */}
      <AnimatePresence mode="wait">
        <motion.div
          key={isMyTurn ? 'me' : `other-${currentSpeakerId}`}
          initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
          className={`px-5 py-3.5 border-b flex items-center gap-3 ${
            isMyTurn ? 'bg-gradient-to-r from-emerald-900/80 to-emerald-800/40 border-emerald-700/40' : 'bg-slate-900 border-slate-800'
          }`}
        >
          <div className={`w-9 h-9 rounded-full shrink-0 flex items-center justify-center ${
            isMyTurn ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
          }`}>
            {isMyTurn ? <Mic className="w-5 h-5" /> : <Ear className="w-5 h-5" />}
          </div>
          <div className="flex-1 min-w-0">
            <p className={`font-black leading-tight ${isMyTurn ? 'text-emerald-200 text-lg' : 'text-slate-200 text-base'}`}>
              {preparing
                ? (isMyTurn ? 'Your turn – get ready!' : `${currentSpeaker?.nickname ?? 'Someone'} is getting ready`)
                : isMyTurn ? 'Your turn!' : `${currentSpeaker?.nickname ?? 'Someone'} is speaking`}
            </p>
            <p className={`text-sm leading-snug ${isMyTurn ? 'text-emerald-300/90' : 'text-slate-400'}`}>
              {preparing && isMyTurn ? 'Read your card and think. You start speaking in a moment.' : isMyTurn ? copy.yourTurn : waitLine}
            </p>
          </div>
          {!preparing && state.turnDuration > 0 && (
            <div className={`shrink-0 flex items-center gap-1 text-sm font-bold tabular-nums px-2.5 py-1 rounded-full border ${
              turnLow ? 'bg-red-900/40 border-red-600/50 text-red-300'
                : isMyTurn ? 'bg-emerald-900/40 border-emerald-600/50 text-emerald-200'
                  : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}>
              <Timer className="w-3.5 h-3.5" />{turnTime}s
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* The card */}
      <div className="flex-1 flex flex-col items-center justify-center px-5 py-5 gap-5 overflow-y-auto">
        {/* Get ready: a big countdown over the card */}
        <AnimatePresence>
          {preparing && (
            <motion.div
              initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9 }}
              className="flex flex-col items-center gap-1"
            >
              <span className={`text-[11px] font-bold uppercase tracking-[0.2em] ${isMyTurn ? 'text-emerald-300' : 'text-slate-400'}`}>
                {isMyTurn ? 'Start speaking in' : 'Starting in'}
              </span>
              <AnimatePresence mode="popLayout">
                <motion.span
                  key={prepLeft}
                  initial={{ opacity: 0, scale: 1.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }}
                  transition={{ duration: 0.3 }}
                  className={`text-6xl font-black tabular-nums leading-none ${isMyTurn ? 'text-emerald-300' : 'text-violet-300'}`}
                >
                  {prepLeft}
                </motion.span>
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          <motion.div
            key={state.wordChangedAt ?? state.currentWord}
            initial={{ opacity: 0, y: 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -24, scale: 0.94 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className={`w-full max-w-md rounded-3xl border px-6 pt-4 pb-6 text-center shadow-xl [container-type:inline-size] ${
              isMyTurn ? 'bg-gradient-to-br from-violet-600/30 to-indigo-700/20 border-violet-400/50 shadow-violet-900/40'
                : 'bg-slate-800/60 border-slate-700 shadow-black/20'
            }`}
          >
            <span className={`inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full mb-3 ${
              isMyTurn ? 'bg-violet-400/20 text-violet-200' : 'bg-slate-700/70 text-slate-400'
            }`}>
              {copy.label}
            </span>
            {/* Readable over heavy: bold (not black), normal letter spacing,
                roomy lines, and lighter weight as the text gets longer. */}
            <p
              className={`tracking-normal break-words [text-wrap:balance] ${
                card.length > 40 ? 'font-semibold leading-relaxed' : card.length > 18 ? 'font-bold leading-snug' : 'font-bold leading-tight'
              } ${isMyTurn ? 'text-white' : 'text-slate-200'}`}
              style={{
                // Sized to the card, not the window, so a word never breaks
                // in the middle (the host's phone preview is narrow on a wide screen).
                fontSize: card.length > 40 ? 'clamp(1.1rem, 5.5cqw, 1.55rem)'
                  : card.length > 18 ? 'clamp(1.3rem, 7.5cqw, 2.2rem)'
                    : card.length > 9 ? 'clamp(1.6rem, 10cqw, 3rem)'
                      : 'clamp(1.8rem, 14cqw, 3.75rem)',
              }}
            >
              {card || '—'}
            </p>
          </motion.div>
        </AnimatePresence>

        {/* Time to the next card */}
        {!preparing && state.wordInterval > 0 && (
          <div className="w-full max-w-md">
            <div className="flex justify-between text-[11px] text-slate-500 mb-1">
              <span>Next card</span><span className="tabular-nums">{wordTime}s</span>
            </div>
            <div className="h-1 rounded-full bg-slate-800 overflow-hidden">
              <div className="h-full bg-violet-500/70 transition-[width] duration-300" style={{ width: `${wordPct}%` }} />
            </div>
          </div>
        )}

        {state.instructions && <TopicBox text={state.instructions} />}

        {state.wordHistory.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <span className="text-[11px] text-slate-600">Earlier:</span>
            {state.wordHistory.map((w, i) => (
              <span key={i} className="text-xs text-slate-500 bg-slate-800/60 px-2 py-0.5 rounded-full max-w-[14rem] truncate">
                {cardText(w)}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Turn order */}
      {state.turnOrder.length > 1 && (
        <div className="px-4 pb-4 pt-2 border-t border-slate-800/60">
          <div className="flex flex-wrap justify-center gap-1.5">
            {state.turnOrder.map((pid, i) => {
              const p = participants.find(x => x.id === pid)
              const pIdx = participants.findIndex(x => x.id === pid)
              const isCurrent = i === state.currentSpeakerIndex
              const isDone = i < state.currentSpeakerIndex
              const isMe = pid === participantId
              return (
                <div key={pid} className={`flex items-center gap-1 text-xs px-2.5 py-1 rounded-xl border transition-colors ${
                  isCurrent && isMe ? 'border-emerald-600/70 bg-emerald-900/40 text-emerald-300 font-bold'
                    : isCurrent ? 'border-violet-600/60 bg-violet-900/30 text-violet-300 font-bold'
                      : isDone ? 'border-slate-800 text-slate-600'
                        : 'border-slate-700 bg-slate-800/50 text-slate-400'
                }`}>
                  <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[8px] font-bold text-white ${avatarBg(pIdx)}`}>
                    {(p?.nickname ?? '?')[0].toUpperCase()}
                  </div>
                  <span>{isMe ? 'You' : (p?.nickname ?? '???')}</span>
                  {isDone && <span className="text-[8px] ml-0.5">✓</span>}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
