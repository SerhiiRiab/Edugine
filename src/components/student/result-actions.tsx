'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarCheck, Phone } from 'lucide-react'
import { respondToResult } from '@/lib/actions/trial-results'

// «Записатися» / «Хочу дзвінок» on the student's result page (stage 4б).
export function ResultActions({ resultId, initial }: { resultId: string; initial: 'enroll' | 'call' | null }) {
  const router = useRouter()
  const [answer, setAnswer] = useState(initial)
  const [error, setError] = useState('')
  const [pending, start] = useTransition()

  const send = (r: 'enroll' | 'call') => start(async () => {
    setError('')
    const res = await respondToResult(resultId, r)
    if (!res.ok) { setError(res.error ?? 'Не вдалося.'); return }
    setAnswer(r)
    router.refresh()
  })

  return (
    <div className="space-y-3">
      {answer && (
        <p className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
          {answer === 'enroll'
            ? 'Дякуємо! Ми отримали вашу заявку і найближчим часом напишемо, щоб домовитися про розклад.'
            : 'Дякуємо! Координатор школи зателефонує вам найближчим часом.'}
        </p>
      )}
      <div className="flex flex-col sm:flex-row gap-3">
        <button
          type="button"
          disabled={pending}
          onClick={() => send('enroll')}
          className={`flex-1 inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 font-semibold transition-colors disabled:opacity-50 ${
            answer === 'enroll' ? 'bg-emerald-600 text-white' : 'bg-violet-600 text-white hover:bg-violet-700'}`}
        >
          <CalendarCheck className="w-5 h-5" /> {answer === 'enroll' ? 'Ви записалися' : 'Записатися'}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => send('call')}
          className={`flex-1 inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 font-semibold border transition-colors disabled:opacity-50 ${
            answer === 'call' ? 'bg-emerald-50 border-emerald-400 text-emerald-800' : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'}`}
        >
          <Phone className="w-5 h-5" /> {answer === 'call' ? 'Чекайте на дзвінок' : 'Хочу дзвінок'}
        </button>
      </div>
      {error && <p className="text-sm text-rose-600">{error}</p>}
    </div>
  )
}
