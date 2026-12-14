'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { rememberLoginMethod } from '@/lib/auth/login-method'

/**
 * Second step of a sign-in by email: the letter carries a one-time code
 * (Supabase template: {{ .Token }}) and still the link. Typing the code works
 * on any device and in any browser, which the link alone does not.
 */
export function EmailCodeStep({
  email,
  next,
  title,
  onBack,
}: {
  email: string
  next: string
  title?: string
  onBack: () => void
}) {
  const router = useRouter()
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const clean = code.replace(/\D/g, '')
  const canSubmit = clean.length >= 6 && !loading

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit) return
    setLoading(true)
    setError('')
    const { error } = await createClient().auth.verifyOtp({ email, token: clean, type: 'email' })
    if (error) {
      console.error('[sign-in] verifyOtp failed:', error.code, error.message)
      setError(
        error.status === 429
          ? 'Забагато спроб. Зачекайте кілька хвилин і спробуйте ще раз.'
          : 'Код не підходить або вже застарів. Перевірте останній лист або попросіть новий код.',
      )
      setLoading(false)
      return
    }
    rememberLoginMethod('code')
    router.push(next)
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="text-sm text-slate-700 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 space-y-1">
        {title && <p className="font-semibold text-slate-800">{title}</p>}
        <p>
          Надіслали лист на <span className="font-medium">{email}</span>. Введіть код із листа
          або натисніть посилання в ньому. Якщо листа немає, перевірте папку «Спам».
        </p>
      </div>
      <div className="space-y-1.5">
        <label htmlFor="otp" className="block text-sm font-medium text-slate-700">Код із листа</label>
        <input
          id="otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          maxLength={10}
          placeholder="123456"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          className="w-full px-4 py-3 rounded-xl border border-slate-200 text-slate-800 text-center text-2xl tracking-[0.4em] font-semibold focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition"
        />
      </div>
      {error && <p className="text-sm text-red-500 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
      <button
        type="submit"
        disabled={!canSubmit}
        className="w-full py-3.5 px-6 bg-violet-600 hover:bg-violet-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-colors"
      >
        {loading ? 'Перевіряємо…' : 'Увійти'}
      </button>
      <button type="button" onClick={onBack} className="text-sm text-violet-600 font-semibold hover:underline">
        Інший email або новий код
      </button>
    </form>
  )
}
