'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Sparkles } from 'lucide-react'
import { startTopicCheck } from '@/lib/actions/self-test'

/** «Перевірити тему новими завданнями» (125): tasks the student has never seen. */
export function TopicCheckButton({ code, name }: { code: string; name: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function go() {
    setBusy(true)
    setError('')
    const res = await startTopicCheck(code)
    if (res.status === 'ok') { router.push(`/play/${res.code}`); return }
    setBusy(false)
    setError(res.status === 'nothing_left' ? 'Нових завдань з цієї теми поки немає.' : 'Не вдалося почати. Спробуйте ще раз.')
  }
  return (
    <div>
      <button type="button" onClick={go} disabled={busy}
        className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 px-4 py-2 text-sm font-semibold text-amber-800 disabled:opacity-60">
        <Sparkles className="w-4 h-4" />{busy ? 'Відкриваємо…' : name}
      </button>
      {error && <p className="text-xs text-rose-600 mt-1">{error}</p>}
    </div>
  )
}
