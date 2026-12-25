'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight } from 'lucide-react'

// A signed-in student at the end of a live lesson (owner, 2026-12-25): go to
// their cabinet by themselves after a few seconds (homework and «Мої уроки»
// are there), or right away with the button; «Залишитися тут» stops it.
export const BACK_TO_CABINET_SECONDS = 10

export function BackToCabinet() {
  const router = useRouter()
  const [left, setLeft] = useState(BACK_TO_CABINET_SECONDS)
  const [stopped, setStopped] = useState(false)
  useEffect(() => {
    if (stopped) return
    if (left <= 0) { router.push('/student'); return }
    const t = setTimeout(() => setLeft(n => n - 1), 1000)
    return () => clearTimeout(t)
  }, [left, stopped, router])
  return (
    <div className="space-y-2.5 text-center">
      <button
        type="button"
        onClick={() => router.push('/student')}
        className="group relative w-full overflow-hidden rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-4 font-semibold text-white shadow-lg shadow-violet-900/40 hover:from-violet-500 hover:to-fuchsia-500 transition-colors"
      >
        {!stopped && (
          <span
            aria-hidden
            className="absolute inset-y-0 left-0 bg-white/15 transition-[width] duration-1000 ease-linear"
            style={{ width: `${((BACK_TO_CABINET_SECONDS - left) / BACK_TO_CABINET_SECONDS) * 100}%` }}
          />
        )}
        <span className="relative inline-flex items-center gap-2">
          До мого кабінету <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </button>
      {stopped
        ? <p className="text-xs text-slate-500">Там чекають домашнє до уроку та матеріали.</p>
        : (
          <p className="text-xs text-slate-500">
            Перехід через {left} с ·{' '}
            <button type="button" onClick={() => setStopped(true)} className="text-slate-300 underline-offset-2 hover:underline">залишитися тут</button>
          </p>
        )}
    </div>
  )
}
