'use client'

import { useEffect, useRef, useState } from 'react'
import { Loader2, Pause, RotateCcw, Snail, Volume2 } from 'lucide-react'
import { claimAutoplay, handOff, releaseAutoplay, takeHandOff, takeTurn } from '@/lib/sound/recording'

const LABELS = {
  uk: {
    play: 'Слухати', again: 'Ще раз', pause: 'Пауза', resume: 'Слухати далі', restart: 'З початку',
    slow: 'Повільніше', normal: 'Звичайна швидкість', error: 'Не вдалося відтворити запис',
  },
  en: {
    play: 'Listen', again: 'Again', pause: 'Pause', resume: 'Resume', restart: 'From the start',
    slow: 'Slower', normal: 'Normal speed', error: 'The recording could not be played',
  },
} as const

export const SLOW_RATE = 0.75

/** A recording for a listening task: a big «Listen» button (Pause while it
 *  plays, Resume after a pause, Again at the end), «From the start» once it
 *  has started, and the speed — «Slower» (0.75×) / «Normal speed». The speed
 *  changes where the recording is, it never starts it again (owner,
 *  2027-01-01); pressing a speed while it is stopped plays on at that speed.
 *  Plays once by itself when `autoPlay` (a new item); one recording at a time
 *  on the page (`lib/sound/recording.ts`). */
export function AudioPlayButton({ url, lang = 'en', autoPlay = false, tone = 'dark' }: {
  url: string
  lang?: keyof typeof LABELS
  autoPlay?: boolean
  tone?: 'dark' | 'light'
}) {
  const t = LABELS[lang]
  const audio = useRef<HTMLAudioElement | null>(null)
  const [state, setState] = useState<'idle' | 'loading' | 'playing' | 'paused' | 'ended' | 'error'>('idle')
  const [rate, setRate] = useState(1)
  const rateRef = useRef(1)

  useEffect(() => {
    const a = new Audio(url)
    a.preload = 'auto'
    a.playbackRate = rateRef.current
    audio.current = a
    const onPlay = () => setState('playing')
    const onEnd = () => setState('ended')
    const onPause = () => setState(s => (a.ended ? 'ended' : s === 'error' ? s : 'paused'))
    const onErr = () => setState('error')
    a.addEventListener('playing', onPlay)
    a.addEventListener('ended', onEnd)
    a.addEventListener('pause', onPause)
    a.addEventListener('error', onErr)
    setState('idle')
    // Remounted mid-play (whatever the cause): go on from where it was.
    const resumeAt = takeHandOff(url)
    // Once per recording: a re-render or a quick remount doesn't start it again.
    const claimedAt = Date.now()
    const auto = resumeAt === null && autoPlay && claimAutoplay(url, claimedAt)
    if (resumeAt !== null) { a.currentTime = resumeAt; start(a) }
    else if (auto) start(a)
    return () => {
      if (!a.paused && !a.ended) handOff(url, a.currentTime)
      a.pause()
      if (auto) releaseAutoplay(url, claimedAt)
      a.removeEventListener('playing', onPlay)
      a.removeEventListener('ended', onEnd)
      a.removeEventListener('pause', onPause)
      a.removeEventListener('error', onErr)
      audio.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url])

  /** Plays from where it is; from the beginning when it has ended or `fromStart`. */
  function start(a = audio.current, fromStart = false) {
    if (!a) return
    if (fromStart || a.ended) a.currentTime = 0
    a.playbackRate = rateRef.current
    takeTurn(a)
    setState('loading')
    // Autoplay can be refused before the first tap: then the button waits.
    a.play().catch(() => setState('idle'))
  }

  function main() {
    const a = audio.current
    if (!a) return
    if (state === 'playing' || state === 'loading') { a.pause(); return }
    start(a)
  }

  function speed(r: number) {
    rateRef.current = r
    setRate(r)
    const a = audio.current
    if (!a) return
    a.playbackRate = r
    if (state !== 'playing' && state !== 'loading') start(a)
  }

  const dark = tone === 'dark'
  const busy = state === 'playing' || state === 'loading'
  const label = busy ? t.pause : state === 'paused' ? t.resume : state === 'ended' ? t.again : t.play
  const side = (active: boolean) => `inline-flex items-center justify-center gap-1 h-9 px-2.5 font-semibold text-xs ${
    active
      ? dark ? 'bg-sky-900/50 text-sky-300' : 'bg-sky-50 text-sky-700'
      : dark ? 'bg-slate-800 text-slate-300 hover:text-white' : 'bg-white text-slate-500 hover:text-slate-800'
  }`
  const frame = dark ? 'border-slate-600' : 'border-slate-200'
  // One compact row (owner, 2027-01-01: the controls were too big): the main
  // button, «From the start», and the speed as a small two-part switch.
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        <button type="button" onClick={main}
          className="flex-1 min-w-0 inline-flex items-center justify-center gap-2 h-10 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-sm">
          {state === 'loading' ? <Loader2 className="w-4 h-4 animate-spin" />
            : state === 'playing' ? <Pause className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          <span className="truncate">{label}</span>
        </button>
        {(state === 'paused' || busy) && (
          <button type="button" onClick={() => start(audio.current, true)} title={t.restart} aria-label={t.restart}
            className={`${side(false)} w-10 h-10 px-0 rounded-xl border ${frame}`}>
            <RotateCcw className="w-4 h-4" />
          </button>
        )}
        <div className={`inline-flex shrink-0 rounded-xl border overflow-hidden divide-x ${frame} ${dark ? 'divide-slate-600' : 'divide-slate-200'}`} role="group" aria-label="Speed">
          <button type="button" onClick={() => speed(SLOW_RATE)} aria-pressed={rate === SLOW_RATE} title={t.slow} aria-label={t.slow} className={side(rate === SLOW_RATE)}>
            <Snail className="w-3.5 h-3.5" /> 0.75×
          </button>
          <button type="button" onClick={() => speed(1)} aria-pressed={rate === 1} title={t.normal} aria-label={t.normal} className={side(rate === 1)}>
            1×
          </button>
        </div>
      </div>
      {state === 'error' && <p className={`text-xs ${dark ? 'text-red-300' : 'text-red-500'}`}>{t.error}</p>}
    </div>
  )
}
