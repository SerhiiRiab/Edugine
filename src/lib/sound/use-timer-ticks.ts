'use client'

import { useEffect, useRef } from 'react'
import { playTimerTick } from './feedback'

/**
 * A student's timer (owner, 2026-12-26): a quiet tick on each of the last 5
 * seconds and a «time's up» note at 0, once per second value, only while it
 * runs. Called from the timer displays of the student panels.
 */
export function useTimerTicks(timeLeft: number, total: number, running: boolean) {
  const last = useRef<number | null>(null)
  useEffect(() => {
    if (!running || total <= 0 || total <= 5) { last.current = timeLeft; return }
    const s = Math.max(0, Math.ceil(timeLeft))
    if (last.current !== null && s < last.current && s <= 5) playTimerTick(s)
    last.current = s
  }, [timeLeft, total, running])
}
