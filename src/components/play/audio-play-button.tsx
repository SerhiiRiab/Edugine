'use client'

import { useEffect, useRef, useState } from 'react'
import { Loader2, Pause, RotateCcw, Snail, Volume2 } from 'lucide-react'
import { claimAutoplay, releaseAutoplay, takeTurn } from '@/lib/sound/recording'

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
    // Once per recording: a re-render or a quick remount doesn't start it again.
    const claimedAt = Date.now()
    const auto = autoPlay && claimAutoplay(url, claimedAt)
    if (auto) start(a)
    return () => {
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
  const side = (active: boolean) => `inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border font-semibold text-sm ${
    active
      ? dark ? 'border-sky-500 bg-sky-900/40 text-sky-300' : 'border-sky-400 bg-sky-50 text-sky-700'
      : dark ? 'border-slate-600 bg-slate-800 text-slate-200 hover:border-sky-500' : 'border-slate-200 bg-white text-slate-600 hover:border-sky-400'
  }`
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <button type="button" onClick={main}
          className="flex-1 inline-flex items-center justify-center gap-2 py-4 rounded-2xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-base">
          {state === 'loading' ? <Loader2 className="w-5 h-5 animate-spin" />
            : state === 'playing' ? <Pause className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          {label}
        </button>
        {(state === 'paused' || busy) && (
          <button type="button" onClick={() => start(audio.current, true)} title={t.restart} aria-label={t.restart}
            className={`${side(false)} py-4 px-4 rounded-2xl`}>
            <RotateCcw className="w-4 h-4" />
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Speed">
        <button type="button" onClick={() => speed(SLOW_RATE)} aria-pressed={rate === SLOW_RATE} className={side(rate === SLOW_RATE)}>
          <Snail className="w-4 h-4" /> {t.slow}
        </button>
        <button type="button" onClick={() => speed(1)} aria-pressed={rate === 1} className={side(rate === 1)}>
          {t.normal}
        </button>
      </div>
      {state === 'error' && <p className={`text-xs ${dark ? 'text-red-300' : 'text-red-500'}`}>{t.error}</p>}
    </div>
  )
}
