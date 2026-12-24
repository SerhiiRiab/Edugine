'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { startHomework } from '@/lib/actions/homework'

export function StartHomeworkButton({ id, started }: { id: string; started: boolean }) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [pending, start] = useTransition()
  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => {
          setError('')
          const r = await startHomework(id)
          if (r.status === 'ok') router.push(`/play/${r.code}`)
          else if (r.status === 'done') router.refresh()
          else setError(r.message)
        })}
        className="w-full sm:w-auto py-3 px-8 bg-violet-600 hover:bg-violet-700 text-white font-semibold rounded-xl transition-colors disabled:opacity-60"
      >
        {pending ? 'Відкриваємо…' : started ? 'Продовжити' : 'Почати'}
      </button>
      {error && <p className="text-sm text-rose-600">{error}</p>}
    </div>
  )
}
