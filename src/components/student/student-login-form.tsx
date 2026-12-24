'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { prepareEmailSignIn } from '@/lib/actions/students'
import { EmailCodeStep } from '@/components/student/email-code-step'
import { readLoginMethod, rememberLoginMethod } from '@/lib/auth/login-method'

const inputClass =
  'w-full px-4 py-3 rounded-xl border border-slate-200 text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition'
const buttonClass =
  'w-full py-3.5 px-6 bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white font-semibold rounded-xl transition-colors'

/**
 * Coming back to the map: a one-time code by email (default, works for
 * everyone) or a password, for students who set one in their cabinet.
 */
export function StudentLoginForm({ defaultEmail = '' }: { defaultEmail?: string }) {
  const router = useRouter()
  const [mode, setMode] = useState<'code' | 'password'>('code')
  const [email, setEmail] = useState(defaultEmail)
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [sentTo, setSentTo] = useState('')
  const [error, setError] = useState('')

  // Open on the way this device signed in last time (after hydration). An
  // invitation link (email filled in) always opens on the code: there is no
  // password yet.
  useEffect(() => {
    if (!defaultEmail && readLoginMethod() === 'password') setMode('password')
  }, [defaultEmail])

  async function sendCode(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    const clean = email.trim().toLowerCase()
    const base = process.env.NEXT_PUBLIC_SITE_URL || window.location.origin
    // Accounts from /start whose email isn't confirmed yet get it set first,
    // or the letter wouldn't reach them. The answer isn't shown (see below).
    await prepareEmailSignIn(clean).catch(() => undefined)
    const { error } = await createClient().auth.signInWithOtp({
      email: clean,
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
    setSentTo(clean)
  }

  async function signInWithPassword(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    const { error } = await createClient().auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    })
    if (error) {
      setLoading(false)
      setError(
        error.status === 429
          ? 'Забагато спроб. Зачекайте кілька хвилин.'
          : 'Email або пароль не підходять. Якщо пароль ще не встановлювали або забули, увійдіть кодом із листа.',
      )
      return
    }
    rememberLoginMethod('password')
    router.push('/go')
    router.refresh()
  }

  if (sentTo) {
    return <EmailCodeStep email={sentTo} next="/go" onBack={() => setSentTo('')} />
  }

  const switchTo = (m: 'code' | 'password') => {
    setMode(m)
    setError('')
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl text-sm font-semibold">
        {(['code', 'password'] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => switchTo(m)}
            className={`py-2 rounded-lg transition-colors ${mode === m ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            {m === 'code' ? 'Код на email' : 'Пароль'}
          </button>
        ))}
      </div>

      <form onSubmit={mode === 'code' ? sendCode : signInWithPassword} className="space-y-4">
        <input
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
        />
        {mode === 'password' && (
          <input
            type="password"
            required
            autoComplete="current-password"
            placeholder="Пароль"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
          />
        )}
        {error && <p className="text-sm text-red-500 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
        <button
          type="submit"
          disabled={loading || !email.trim() || (mode === 'password' && !password)}
          className={buttonClass}
        >
          {mode === 'code'
            ? (loading ? 'Надсилаємо…' : 'Надіслати код')
            : (loading ? 'Входимо…' : 'Увійти')}
        </button>
        {mode === 'password' && (
          <p className="text-xs text-slate-400">
            Пароль можна встановити в кабінеті після входу кодом. Забули пароль — оберіть «Код на email».
          </p>
        )}
      </form>
    </div>
  )
}
