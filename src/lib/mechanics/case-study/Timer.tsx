'use client'

// The stage timer both live panels show: a pill with mm:ss that turns red in
// the last 30 seconds and says «Time's up» at zero.

import { useEffect, useState } from 'react'
import { Timer } from 'lucide-react'
import { secondsLeft } from './core'

export function useSecondsLeft(timerEndsAt: number | null | undefined): number | null {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!timerEndsAt) return
    setNow(Date.now())
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [timerEndsAt])
  return secondsLeft({ timerEndsAt }, now)
}

export const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`

export function CaseTimerPill({ timerEndsAt, dark = true }: { timerEndsAt: number | null | undefined; dark?: boolean }) {
  const left = useSecondsLeft(timerEndsAt)
  if (left === null) return null
  const urgent = left <= 30
  const tone = left === 0
    ? 'bg-red-500 text-white border-red-500'
    : urgent
      ? (dark ? 'bg-red-500/15 text-red-300 border-red-400/50' : 'bg-red-50 text-red-700 border-red-200')
      : (dark ? 'bg-sky-500/15 text-sky-200 border-sky-400/40' : 'bg-sky-50 text-sky-700 border-sky-200')
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-sm font-bold tabular-nums ${tone}`} role="timer">
      <Timer className="w-4 h-4" />{left === 0 ? "Time's up" : mmss(left)}
    </span>
  )
}
