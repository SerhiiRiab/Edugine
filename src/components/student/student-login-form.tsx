'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { prepareEmailSignIn } from '@/lib/actions/students'

export function StudentLoginForm() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    const base = process.env.NEXT_PUBLIC_SITE_URL || window.location.origin
    // Accounts from /start whose email isn't confirmed yet get it set first,
    // or the link wouldn't reach them. The answer isn't shown (see below).
    await prepareEmailSignIn(email).catch(() => undefined)
    const { error } = await createClient().auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      // Only existing accounts — this page never creates one.
      options: { shouldCreateUser: false, emailRedirectTo: `${base}/api/auth/callback?next=/go` },
    })
    setLoading(false)
    // Same answer whether or not the address is known, so the form can't be
    // used to check who is registered.
    if (error?.status === 429) {
      setError('Лист для входу щойно вже надсилали. Перевірте пошту (і папку «Спам»). Якщо листа немає, спробуйте ще раз за кілька хвилин.')
      return
    }
    setSent(true)
  }

  if (sent) {
    return (
      <p className="text-sm text-slate-700 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
        Якщо цей email є в нас, на нього вже йде лист з посиланням. Відкрийте його на цьому пристрої.
      </p>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <input
        type="email"
        required
        autoComplete="email"
        placeholder="you@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="w-full px-4 py-3 rounded-xl border border-slate-200 text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition"
      />
      {error && <p className="text-sm text-red-500 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
      <button
        type="submit"
        disabled={loading || !email.trim()}
        className="w-full py-3.5 px-6 bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white font-semibold rounded-xl transition-colors"
      >
        {loading ? 'Надсилаємо…' : 'Надіслати посилання'}
      </button>
    </form>
  )
}
