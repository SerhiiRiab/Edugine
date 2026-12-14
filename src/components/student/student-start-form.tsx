'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { prepareEmailSignIn, registerStudent } from '@/lib/actions/students'

function siteUrl() {
  return process.env.NEXT_PUBLIC_SITE_URL || window.location.origin
}

/**
 * Name + email + consent → start immediately (goals are the next, optional step). No mailbox round-trip:
 * the browser signs in anonymously, the profile is filled in server-side,
 * then the email is attached to the auth user (Supabase sends a confirmation
 * link — that link is how the student gets back to the map from another
 * device). A failure to send that email never blocks the test.
 */
export function StudentStartForm({ next = '/student' }: { next?: string }) {
  const router = useRouter()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [linkSentTo, setLinkSentTo] = useState('')

  const canSubmit = fullName.trim().length >= 2 && email.trim().length > 3 && consent && !loading

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit) return
    setLoading(true)
    setError('')

    const supabase = createClient()
    const cleanEmail = email.trim().toLowerCase()

    // 0. Already registered with this email (another device, or a second
    //    try)? Don't make a new account: send a sign-in link to that one.
    const pre = await prepareEmailSignIn(cleanEmail)
    if (pre.existing) {
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: { shouldCreateUser: false, emailRedirectTo: `${siteUrl()}/api/auth/callback?next=${encodeURIComponent(next)}` },
      })
      if (otpError) {
        console.error('[start] signInWithOtp failed:', otpError.code, otpError.message)
        // 429: Supabase lets one sign-in mail go per address a minute (and caps
        // mails per hour) — usually a link was just sent.
        setError(otpError.status === 429
          ? 'Лист для входу на цю адресу щойно вже надсилали. Перевірте пошту (і папку «Спам») — посилання з нього відкриє вашу карту. Якщо листа немає, спробуйте ще раз за кілька хвилин.'
          : 'Цей email уже зареєстрований, але лист для входу не надіслався. Спробуйте ще раз за хвилину.')
      } else {
        setLinkSentTo(cleanEmail)
      }
      setLoading(false)
      return
    }

    // 1. Session: reuse an existing anonymous one (e.g. a retry), else create.
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) {
      const { error: anonError } = await supabase.auth.signInAnonymously()
      if (anonError) {
        console.error('[start] signInAnonymously failed:', anonError.code, anonError.message)
        // The code (e.g. anonymous_provider_disabled, captcha_failed,
        // over_request_rate_limit) tells the school what to fix in Supabase.
        setError(`Не вдалося почати. Спробуйте ще раз за хвилину. (${anonError.code ?? anonError.status ?? 'error'})`)
        setLoading(false)
        return
      }
    }

    // 2. Profile (server-side, validated there too).
    const result = await registerStudent({ fullName, email, consent })
    if (result.error) {
      setError(result.error)
      setLoading(false)
      return
    }

    // 3. Attach the email to the auth user → Supabase emails a confirmation
    //    link. Best-effort: the student goes on to the test either way.
    let notice: string | null = null
    const redirect = `${siteUrl()}/api/auth/callback?next=${encodeURIComponent('/student')}`
    const { error: emailError } = await supabase.auth.updateUser(
      { email: email.trim().toLowerCase() },
      { emailRedirectTo: redirect },
    )
    if (emailError) {
      if (emailError.code === 'email_exists') {
        // They already have an account (e.g. took the test on another
        // device). Send a sign-in link to it; this attempt goes on as is.
        await supabase.auth.signInWithOtp({
          email: email.trim().toLowerCase(),
          options: { shouldCreateUser: false, emailRedirectTo: `${siteUrl()}/api/auth/callback?next=/go` },
        })
        notice = 'existing'
      } else {
        console.error('[start] updateUser(email) failed:', emailError.code, emailError.message)
        notice = 'not_sent'
      }
    }

    // Next: the (optional) goals step, then wherever the student was going.
    const params = new URLSearchParams({ next })
    if (notice) params.set('email', notice)
    router.push(`/student/goals?${params}`)
    router.refresh()
  }

  if (linkSentTo) {
    return (
      <div className="space-y-3 text-sm text-slate-700 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-4">
        <p className="font-semibold text-slate-800">Ви вже зареєстровані</p>
        <p>
          Надіслали посилання для входу на <span className="font-medium">{linkSentTo}</span>. Відкрийте лист на
          цьому пристрої — і продовжите зі свого акаунта.
        </p>
        <button type="button" onClick={() => setLinkSentTo('')} className="text-violet-600 font-semibold hover:underline">
          Інший email
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="fullName" className="block text-sm font-medium text-slate-700">Ім’я</label>
        <input
          id="fullName"
          type="text"
          autoComplete="name"
          maxLength={100}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="w-full px-4 py-3 rounded-xl border border-slate-200 text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="email" className="block text-sm font-medium text-slate-700">Email</label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          maxLength={254}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full px-4 py-3 rounded-xl border border-slate-200 text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition"
        />
        <p className="text-xs text-slate-400">Надішлемо посилання, щоб ви могли повернутися до карти з будь-якого пристрою.</p>
      </div>


      <label className="flex items-start gap-3 text-sm text-slate-600 cursor-pointer">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
        />
        <span>
          Погоджуюсь на обробку моїх персональних даних (ім’я, email, відповіді тесту) школою, щоб скласти карту
          і зв’язатися щодо навчання.
        </span>
      </label>

      {error && <p className="text-sm text-red-500 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}

      <button
        type="submit"
        disabled={!canSubmit}
        className="w-full py-3.5 px-6 bg-violet-600 hover:bg-violet-700 active:bg-violet-800 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-colors text-base"
      >
        {loading ? 'Хвилинку…' : 'Почати тест →'}
      </button>
    </form>
  )
}
