'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { RotateCcw, Target } from 'lucide-react'
import { retakeHomework } from '@/lib/actions/homework'

/** «Пройти ще раз» (156): the whole homework or only the activities with mistakes. */
export function HomeworkRetake({ id, mistakes, openAttempt }: { id: string; mistakes: number; openAttempt: number | null }) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [pending, start] = useTransition()
  const go = (onlyMistakes: boolean) => start(async () => {
    setError('')
    const r = await retakeHomework(id, onlyMistakes)
    if (r.status === 'ok') router.push(`/play/${r.code}`)
    else if (r.status === 'done') router.refresh()
    else setError(r.message)
  })
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {openAttempt ? (
          <button type="button" disabled={pending} onClick={() => go(false)}
            className="inline-flex items-center gap-2 py-2.5 px-5 rounded-xl bg-white text-violet-700 font-semibold hover:bg-violet-50 disabled:opacity-60">
            <RotateCcw className="w-4 h-4" />{pending ? 'Відкриваємо…' : `Продовжити спробу ${openAttempt}`}
          </button>
        ) : (
          <>
            {mistakes > 0 && (
              <button type="button" disabled={pending} onClick={() => go(true)}
                className="inline-flex items-center gap-2 py-2.5 px-5 rounded-xl bg-white text-violet-700 font-semibold hover:bg-violet-50 disabled:opacity-60">
                <Target className="w-4 h-4" />Лише вправи з помилками ({mistakes})
              </button>
            )}
            <button type="button" disabled={pending} onClick={() => go(false)}
              className="inline-flex items-center gap-2 py-2.5 px-5 rounded-xl border border-white/50 text-white font-semibold hover:bg-white/10 disabled:opacity-60">
              <RotateCcw className="w-4 h-4" />Пройти все ще раз
            </button>
          </>
        )}
      </div>
      {error && <p className="text-sm text-rose-100">{error}</p>}
    </div>
  )
}
