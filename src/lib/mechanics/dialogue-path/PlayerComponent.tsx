'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Flag, Lightbulb, MapPin, MessageCircle, Check, X } from 'lucide-react'
import { playAnswer } from '@/lib/sound/feedback'
import { AudioPlayButton } from '@/components/play/audio-play-button'
import { isLessonAudioUrl } from '@/lib/lesson-audio'
import { claimAutoplay, releaseAutoplay, takeTurn } from '@/lib/sound/recording'
import { createClient } from '@/lib/supabase/client'
import { shuffled, type IndividualQuizPanelProps } from '@/lib/mechanics/individual-quiz'
import type { IndividualQuizResult } from '@/lib/mechanics/true-false/PlayerComponent'
import { bestChoice, endingForMood, isEnding, moodAfter, nextIndex, pathIntro, reactionPauseMs, START_MOOD, stepLabel, toneOfMood } from './core'
import type { DialogueEnding, DialoguePathItem, DialogueStep, ReplyQuality } from './types'

export interface DialogueLiveItem { id: string; dialogue: DialoguePathItem }

/** One answered step on the student's path. */
export interface PathEntry { index: number; choice: number; quality: ReplyQuality }

export const QUALITY_LABEL: Record<ReplyQuality, string> = { best: 'Great reply', ok: 'OK reply', poor: 'Not the best reply' }
export const MOOD_FACE = (mood: number) => (mood >= 70 ? '😊' : mood >= 40 ? '😐' : '😠')

function storedNickname(sessionId: string, fallback: string): string {
  try { return JSON.parse(localStorage.getItem(`participant_${sessionId}`) ?? '{}').nickname ?? fallback } catch { return fallback }
}

/** Live Dialogue Path: the other person speaks, the student picks a reply,
 *  sees the reaction, the mood moves; the route can branch; the mood (or a
 *  jump) picks the ending. Score = best replies. */
export function DialoguePathPlayerPanel(props: IndividualQuizPanelProps<DialogueLiveItem>) {
  const { sessionId, activityIndex, participantId, nickname, items, channelRef, isLesson, hostEnded, onComplete } = props
  const path = useMemo(() => items.map(i => i.dialogue), [items])
  const firstStep = path.findIndex(d => !isEnding(d))

  const [at, setAt] = useState(firstStep)
  const [mood, setMood] = useState(START_MOOD)
  const [history, setHistory] = useState<PathEntry[]>([])
  const [picked, setPicked] = useState<number | null>(null)
  const [ending, setEnding] = useState<DialogueEnding | null>(null)
  const [showReaction, setShowReaction] = useState(false)
  const [started, setStarted] = useState(false)
  const intro = useMemo(() => pathIntro(path), [path])
  const bottomRef = useRef<HTMLDivElement>(null)

  const done = useRef(false)
  const histRef = useRef<PathEntry[]>([])
  const onCompleteRef = useRef(onComplete)
  useEffect(() => { onCompleteRef.current = onComplete }, [onComplete])

  const step = at >= 0 && !isEnding(path[at]) ? (path[at] as DialogueStep) : null
  const order = useMemo(
    () => (step ? shuffled(step.choices.map((_, i) => i), `${participantId}:${items[at]?.id}`) : []),
    [step, participantId, items, at],
  )

  const finishRef = useRef<() => void>(() => {})
  finishRef.current = () => {
    if (done.current) return
    done.current = true
    const h = histRef.current
    const best = h.filter(e => e.quality === 'best').length
    const result: IndividualQuizResult = { totalCards: h.length, correct: best, incorrect: h.length - best, score: best }
    if (participantId) {
      createClient().from('participant_progress').upsert({
        session_id: sessionId, participant_id: participantId, activity_index: activityIndex,
        score: best, current_card_index: items.length,
        state: { correct: best, incorrect: h.length - best, totalCards: h.length },
        updated_at: new Date().toISOString(),
      }, { onConflict: 'session_id,participant_id,activity_index' }).then(undefined, () => {})
    }
    channelRef.current?.send({
      type: 'broadcast', event: 'game_complete',
      payload: { ...result, swipes: [], nickname: storedNickname(sessionId, nickname), participantId, ...(isLesson && { activityIndex }) },
    })
    onCompleteRef.current(result)
  }
  useEffect(() => { if (hostEnded) finishRef.current() }, [hostEnded])

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [history.length, showReaction, ending, at])

  // After a reply the reaction appears, then the conversation goes on by
  // itself: the next line and its replies (or the ending) follow — no
  // «Continue» click in between (owner, 2027-01-01). A recorded reaction
  // plays first and the next line comes when it ends (so the next line's
  // recording never cuts it off); otherwise after time to read it.
  // Keyed by the step, the reply and the URL, never by item objects: the
  // items are rebuilt on every render of the page.
  const reaction = picked !== null && step ? step.choices[picked] : undefined
  const reactionUrl = showReaction ? reaction?.audio_url : undefined
  const reactionText = reaction?.reaction
  const goOnRef = useRef<() => void>(() => {})
  goOnRef.current = goOn
  useEffect(() => {
    if (!showReaction || picked === null) return
    let went = false
    const timers: number[] = []
    const go = () => { if (!went) { went = true; goOnRef.current() } }
    const later = (ms: number) => { timers.push(window.setTimeout(go, ms)) }
    let a: HTMLAudioElement | null = null
    let claimedAt = 0
    let auto = false
    if (isLessonAudioUrl(reactionUrl)) {
      a = new Audio(reactionUrl)
      claimedAt = Date.now()
      auto = claimAutoplay(reactionUrl, claimedAt)
      if (auto) {
        takeTurn(a)
        a.onended = () => later(500)
        a.play().catch(() => later(reactionPauseMs(reactionText)))
        later(20000) // a recording that never ends doesn't stop the conversation
      } else later(reactionPauseMs(reactionText))
    } else later(reactionPauseMs(reactionText))
    return () => {
      timers.forEach(t => window.clearTimeout(t))
      if (a) { a.onended = null; a.pause(); if (auto) releaseAutoplay(reactionUrl!, claimedAt) }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showReaction, picked, at, reactionUrl])

  function choose(ci: number) {
    if (!step || picked !== null || done.current) return
    const choice = step.choices[ci]
    const q = choice.quality
    const nextMood = moodAfter(mood, q)
    const entry: PathEntry = { index: at, choice: ci, quality: q }
    histRef.current = [...histRef.current, entry]
    setHistory(histRef.current)
    setPicked(ci)
    setMood(nextMood)
    setShowReaction(false)
    setTimeout(() => setShowReaction(true), 700)
    playAnswer(q !== 'poor')
    const best = histRef.current.filter(e => e.quality === 'best').length
    channelRef.current?.send({
      type: 'broadcast', event: 'question_answer',
      payload: {
        participantId, nickname: storedNickname(sessionId, nickname), questionIndex: at, correct: q === 'best',
        score: best, activityIndex, quizAnswer: { choice: ci, quality: q, mood: nextMood },
      },
    })
    if (participantId) {
      createClient().from('session_events').insert({
        session_id: sessionId, participant_id: participantId, event_type: 'question_answer',
        payload: { item_id: items[at]?.id, question_index: at, activity_index: activityIndex, correct: q === 'best', choice: ci, quality: q },
      }).then(undefined, () => {})
    }
  }

  function goOn() {
    if (!step || picked === null) return
    const next = nextIndex(path, at, step.choices[picked])
    setPicked(null)
    setShowReaction(false)
    if (next !== null && !isEnding(path[next])) { setAt(next); return }
    const end = next !== null ? (path[next] as DialogueEnding) : endingForMood(path, mood)
    setAt(-1)
    setEnding(end ?? { ending: toneOfMood(mood), title: 'The end of the conversation', line: '' })
  }

  const bestCount = history.filter(e => e.quality === 'best').length
  const tone = ending?.ending
  const other = step?.speaker ?? intro?.speaker ?? 'They'

  return (
    <div className="flex-1 flex flex-col">
      <div className="px-4 pt-4 pb-2 space-y-3">
        {isLesson && (
          <div>
            <div className="flex justify-between text-xs text-slate-500 mb-1"><span>Activity {activityIndex + 1} of {props.totalActivities}</span></div>
            <div className="flex gap-1">
              {Array.from({ length: props.totalActivities }, (_, i) => (
                <div key={i} className={`flex-1 h-1 rounded-full ${i < activityIndex ? 'bg-emerald-500' : i === activityIndex ? 'bg-sky-500' : 'bg-slate-700'}`} />
              ))}
            </div>
          </div>
        )}
        {started && <div className="flex items-center gap-3">
          <span className="text-sm text-slate-400 shrink-0">{ending ? 'The end' : stepLabel(path, history.length + (picked !== null ? 0 : 1))}</span>
          <div className="flex-1 flex items-center gap-2" title="How the conversation is going">
            <span className="text-xs text-slate-400 shrink-0 max-w-[40%] truncate">{other}&apos;s mood</span>
            <span className="text-lg leading-none" aria-label={`${other}'s mood`}>{MOOD_FACE(mood)}</span>
            <div className="flex-1 h-2 rounded-full bg-slate-700 overflow-hidden">
              <motion.div className={`h-full rounded-full ${mood >= 70 ? 'bg-emerald-500' : mood >= 40 ? 'bg-amber-400' : 'bg-red-500'}`}
                animate={{ width: `${mood}%` }} transition={{ duration: 0.4 }} />
            </div>
          </div>
        </div>}
      </div>

      <div className="flex-1 flex flex-col px-4 py-3 gap-3 overflow-y-auto">
        {!started && firstStep >= 0 && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-slate-700 bg-slate-800 p-5 space-y-3">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-sky-300"><MessageCircle className="w-4 h-4" /> A conversation</p>
            {intro?.scene && (
              <p className="flex items-start gap-2 text-[15px] text-slate-100 leading-snug"><MapPin className="w-4 h-4 shrink-0 mt-1 text-sky-300" />{intro.scene}</p>
            )}
            <p className="text-lg font-bold text-white">You&apos;re talking to: {intro?.speaker}</p>
            <ul className="space-y-1.5 text-sm text-slate-300">
              <li>💬 They speak — you choose what to say.</li>
              <li>😊 Good replies make them happier; 😠 rude or unclear replies make them angry. Watch the mood bar.</li>
              <li>🏁 Your replies decide how the conversation ends.</li>
            </ul>
            <button type="button" autoFocus onClick={() => setStarted(true)}
              className="w-full py-3.5 rounded-2xl font-bold text-sm bg-sky-600 hover:bg-sky-500 text-white">
              Start the conversation →
            </button>
          </motion.div>
        )}
        {firstStep < 0 && !ending && (
          <button type="button" onClick={() => finishRef.current()}
            className="w-full py-3 rounded-2xl font-bold text-sm bg-violet-600 hover:bg-violet-500 text-white">Finish</button>
        )}

        {/* The conversation so far */}
        {started && history.map((e, n) => {
          const s = path[e.index] as DialogueStep
          const last = n === history.length - 1
          const current = last && picked !== null
          return (
            <div key={n} className="space-y-2">
              <StepHead step={s} />
              <Bubble mine quality={e.quality}>{s.choices[e.choice].text}</Bubble>
              {/* The verdict belongs to the student's reply, not between the other
                  person's lines (owner, 2027-01-01): right under it, at once. */}
              <Feedback step={s} picked={e.choice} full={last && !ending} />
              {(!current || showReaction) && s.choices[e.choice].reaction && (
                <Bubble name={s.speaker}>{s.choices[e.choice].reaction}</Bubble>
              )}
            </div>
          )
        })}

        {started && step && picked === null && (
          <motion.div key={at} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
            <StepHead step={step} />
            {isLessonAudioUrl(step.audio_url) && <AudioPlayButton key={at} url={step.audio_url!} autoPlay />}
            <div className="space-y-2 pt-1">
              {order.map(ci => (
                <button key={ci} type="button" onClick={() => choose(ci)}
                  className="w-full text-left px-4 py-3 rounded-2xl border border-slate-600 bg-slate-800 hover:border-violet-400 hover:bg-violet-900/30 text-[15px] text-slate-100 leading-snug transition-colors">
                  {step.choices[ci].text}
                </button>
              ))}
            </div>
          </motion.div>
        )}

        <AnimatePresence>
          {ending && (
            <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}
              className={`rounded-2xl border-2 p-5 space-y-2 ${
                tone === 'good' ? 'border-emerald-500 bg-emerald-900/30' : tone === 'ok' ? 'border-amber-400 bg-amber-900/20' : 'border-red-500 bg-red-900/20'
              }`}>
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-300"><Flag className="w-4 h-4" /> The ending</p>
              <p className="text-xl font-bold text-white">{ending.title}</p>
              {ending.line && <p className="text-[15px] text-slate-200 leading-snug">{ending.line}</p>}
              <p className="text-sm text-slate-300 pt-1">Great replies: <span className="font-bold text-white">{bestCount} of {history.length}</span></p>
              <Review path={path} history={history} />
              <button type="button" autoFocus onClick={() => finishRef.current()}
                className="mt-2 w-full py-3 rounded-2xl font-bold text-sm bg-violet-600 hover:bg-violet-500 text-white">
                Finish
              </button>
            </motion.div>
          )}
        </AnimatePresence>
        <div ref={bottomRef} />
      </div>
    </div>
  )
}

/** After the ending: every reply the student chose, and the better one where it wasn't the best. */
function Review({ path, history }: { path: DialoguePathItem[]; history: PathEntry[] }) {
  if (!history.length) return null
  return (
    <details className="group rounded-xl border border-slate-600 bg-slate-900/40">
      <summary className="list-none cursor-pointer px-3 py-2 text-sm font-semibold text-slate-200 flex items-center justify-between">
        Review your replies <span className="text-slate-400 group-open:rotate-180 transition-transform">▾</span>
      </summary>
      <ol className="px-3 pb-3 space-y-2.5">
        {history.map((e, n) => {
          const s = path[e.index] as DialogueStep
          const best = bestChoice(s)
          const good = e.quality === 'best'
          return (
            <li key={n} className="text-sm space-y-0.5">
              <p className="text-slate-400"><span className="font-semibold">{s.speaker}:</span> {s.line}</p>
              <p className={`flex items-start gap-1.5 ${good ? 'text-emerald-300' : e.quality === 'ok' ? 'text-amber-200' : 'text-red-300'}`}>
                {good ? <Check className="w-4 h-4 shrink-0 mt-0.5" /> : <X className="w-4 h-4 shrink-0 mt-0.5" />}You: {s.choices[e.choice]?.text}
              </p>
              {!good && best && <p className="pl-5 text-slate-200">Better: <span className="font-semibold text-white">{best.text}</span></p>}
              {!good && s.tip && <p className="pl-5 text-xs text-slate-400">{s.tip}</p>}
            </li>
          )
        })}
      </ol>
    </details>
  )
}

function StepHead({ step }: { step: DialogueStep }) {
  return (
    <>
      {step.scene && (
        <p className="flex items-start gap-2 text-sm italic text-slate-300 bg-slate-800/60 border border-slate-700 rounded-xl px-3 py-2">
          <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-sky-300" />{step.scene}
        </p>
      )}
      <Bubble name={step.speaker}>{step.line}</Bubble>
    </>
  )
}

export function Bubble({ children, name, mine, quality, dark = true }: {
  children: React.ReactNode; name?: string; mine?: boolean; quality?: ReplyQuality; dark?: boolean
}) {
  const ring = quality === 'best' ? 'ring-2 ring-emerald-400' : quality === 'ok' ? 'ring-2 ring-amber-400' : quality === 'poor' ? 'ring-2 ring-red-400' : ''
  return (
    <div className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
      {name && <span className={`text-[11px] font-semibold mb-0.5 ml-2 ${dark ? 'text-slate-400' : 'text-slate-500'}`}>{name}</span>}
      <p className={`max-w-[85%] px-3 py-2 text-[15px] leading-snug rounded-2xl ${ring} ${
        mine
          ? `${dark ? 'bg-violet-600 text-white' : 'bg-violet-100 text-violet-900'} rounded-br-md`
          : `${dark ? 'bg-slate-700 text-slate-100' : 'bg-slate-100 text-slate-800'} rounded-bl-md`
      }`}>{children}</p>
    </div>
  )
}

/** Under the student's own reply: a small verdict chip; on the latest reply
 *  also the better reply and the tip. */
function Feedback({ step, picked, full }: { step: DialogueStep; picked: number; full: boolean }) {
  const q = step.choices[picked].quality
  const best = bestChoice(step)
  const tone = q === 'best' ? 'text-emerald-300' : q === 'ok' ? 'text-amber-200' : 'text-red-300'
  return (
    <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-end gap-1 -mt-1">
      <p className={`inline-flex items-center gap-1 text-xs font-bold ${tone}`}>
        {q === 'best' ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}{QUALITY_LABEL[q]}
      </p>
      {full && (q !== 'best' && best || step.tip) && (
        <div className="max-w-[85%] rounded-xl bg-slate-800/70 border border-slate-700 px-3 py-1.5 space-y-0.5 text-xs text-slate-300 text-right">
          {q !== 'best' && best && <p>Better: <span className="font-semibold text-white">{best.text}</span></p>}
          {step.tip && <p className="inline-flex items-start gap-1"><Lightbulb className="w-3.5 h-3.5 shrink-0 mt-px text-amber-300" />{step.tip}</p>}
        </div>
      )}
    </motion.div>
  )
}
