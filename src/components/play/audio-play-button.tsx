'use client'

import { useEffect, useRef, useState } from 'react'
import { Loader2, Snail, Volume2 } from 'lucide-react'
import { claimAutoplay, releaseAutoplay, takeTurn } from '@/lib/sound/recording'

const LABELS = {
  uk: { play: 'Слухати', again: 'Ще раз', slow: 'Повільніше', error: 'Не вдалося відтворити запис' },
  en: { play: 'Listen', again: 'Again', slow: 'Slower', error: 'The recording could not be played' },
} as const

/** A recording for a listening task: a big «Listen» button and «Slower»
 *  (0.75×). Plays once by itself when `autoPlay` (a new item); one recording at a
 *  time on the page (`lib/sound/recording.ts`). */
export function AudioPlayButton({ url, lang = 'en', autoPlay = false, tone = 'dark' }: {
  url: string
  lang?: keyof typeof LABELS
  autoPlay?: boolean
  tone?: 'dark' | 'light'
}) {
  const t = LABELS[lang]
  const audio = useRef<HTMLAudioElement | null>(null)
  const [state, setState] = useState<'idle' | 'loading' | 'playing' | 'error'>('idle')
  const [played, setPlayed] = useState(false)

  useEffect(() => {
    const a = new Audio(url)
    a.preload = 'auto'
    audio.current = a
    const onPlay = () => setState('playing')
    const onEnd = () => setState('idle')
    const onErr = () => setState('error')
    a.addEventListener('playing', onPlay)
    a.addEventListener('ended', onEnd)
    a.addEventListener('pause', onEnd)
    a.addEventListener('error', onErr)
    setPlayed(false)
    setState('idle')
    // Once per recording: a re-render or a quick remount doesn't start it again.
    const claimedAt = Date.now()
    const auto = autoPlay && claimAutoplay(url, claimedAt)
    if (auto) play(1, a)
    return () => {
      a.pause()
      if (auto) releaseAutoplay(url, claimedAt)
      a.removeEventListener('playing', onPlay)
      a.removeEventListener('ended', onEnd)
      a.removeEventListener('pause', onEnd)
      a.removeEventListener('error', onErr)
      audio.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url])

  function play(rate: number, a = audio.current) {
    if (!a) return
    a.pause()
    a.currentTime = 0
    a.playbackRate = rate
    takeTurn(a)
    setState('loading')
    setPlayed(true)
    // Autoplay can be refused before the first tap: then the button waits.
    a.play().catch(() => setState('idle'))
  }

  const dark = tone === 'dark'
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => play(1)}
          className="flex-1 inline-flex items-center justify-center gap-2 py-4 rounded-2xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-base">
          {state === 'loading' ? <Loader2 className="w-5 h-5 animate-spin" /> : <Volume2 className={`w-5 h-5 ${state === 'playing' ? 'animate-pulse' : ''}`} />}
          {played ? t.again : t.play}
        </button>
        <button type="button" onClick={() => play(0.75)} title={t.slow}
          className={`inline-flex items-center gap-1.5 px-4 py-4 rounded-2xl border font-semibold text-sm ${
            dark ? 'border-slate-600 bg-slate-800 text-slate-200 hover:border-sky-500' : 'border-slate-200 bg-white text-slate-600 hover:border-sky-400'
          }`}>
          <Snail className="w-4 h-4" /> {t.slow}
        </button>
      </div>
      {state === 'error' && <p className={`text-xs ${dark ? 'text-red-300' : 'text-red-500'}`}>{t.error}</p>}
    </div>
  )
}
