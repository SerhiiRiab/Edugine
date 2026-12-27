'use client'

import { motion, AnimatePresence } from 'framer-motion'
import { useRafTimer } from '@/lib/hooks/useRafTimer'
import { getReadyLeft } from '@/lib/live/get-ready'

/**
 * The 5-second "get ready" before a turn's timer starts: a countdown strip
 * for students (dark) and the host (light). Renders nothing otherwise.
 */
export function GetReadyBanner({ timerRunning, timerStartedAt, name, isMe = false, tone = 'dark' }: {
  timerRunning: boolean
  timerStartedAt: string | null | undefined
  /** The student whose turn it is. */
  name?: string
  isMe?: boolean
  tone?: 'dark' | 'light'
}) {
  const left = useRafTimer(
    () => getReadyLeft(timerRunning, timerStartedAt),
    getReadyLeft(timerRunning, timerStartedAt) > 0,
    [timerRunning, timerStartedAt],
  )
  const text = isMe
    ? 'Your turn – get ready! Your time starts in'
    : `${name ?? 'The next student'} is getting ready – the time starts in`
  return (
    <AnimatePresence>
      {left > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }}
          className={`flex items-center gap-3 px-4 py-2.5 ${tone === 'dark'
            ? `border-b ${isMe ? 'bg-emerald-900/60 border-emerald-700/50 text-emerald-100' : 'bg-amber-900/40 border-amber-700/40 text-amber-100'}`
            : 'rounded-xl border bg-amber-50 border-amber-200 text-amber-800'}`}
        >
          <motion.span key={left} initial={{ scale: 1.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-lg font-black tabular-nums ${
              tone === 'dark' ? (isMe ? 'bg-emerald-500 text-white' : 'bg-amber-500 text-white') : 'bg-amber-400 text-white'}`}>
            {left}
          </motion.span>
          <p className="text-sm font-semibold leading-snug">{text} {left}s.</p>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
