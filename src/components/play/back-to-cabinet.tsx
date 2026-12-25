'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

// A signed-in student at the end of a live lesson (owner, 2026-12-25): go to
// their cabinet by themselves after a few seconds (homework and «Мої уроки»
// are there), or right away with the button; «Залишитися» stops it.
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
    <div className="bg-violet-600/15 border border-violet-500/30 rounded-2xl p-4 text-center space-y-3">
      <button
        type="button"
        onClick={() => router.push('/student')}
        className="w-full rounded-xl bg-violet-600 hover:bg-violet-500 px-4 py-3 font-semibold text-white"
      >
        До мого кабінету
      </button>
      {stopped
        ? <p className="text-xs text-slate-400">Там уже чекає домашнє до уроку та матеріали.</p>
        : (
          <p className="text-xs text-slate-400">
            Переходимо в кабінет через {left} с ·{' '}
            <button type="button" onClick={() => setStopped(true)} className="underline hover:text-slate-200">Залишитися тут</button>
          </p>
        )}
    </div>
  )
}
