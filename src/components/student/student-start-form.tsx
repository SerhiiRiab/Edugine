'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { registerStudent } from '@/lib/actions/students'
import { GOALS, GOAL_LABELS, GOAL_NOTE_MAX, type Goal } from '@/lib/auth/roles'

function siteUrl() {
  return process.env.NEXT_PUBLIC_SITE_URL || window.location.origin
}

/**
 * Name + email + goal + consent → start immediately. No mailbox round-trip:
 * the browser signs in anonymously, the profile is filled in server-side,
 * then the email is attached to the auth user (Supabase sends a confirmation
 * link — that link is how the student gets back to the map from another
 * device). A failure to send that email never blocks the test.
 */
export function StudentStartForm({ next = '/student' }: { next?: string }) {
  const router = useRouter()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [goals, setGoals] = useState<Goal[]>([])
  const [goalNote, setGoalNote] = useState('')
  const [consent, setConsent] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const canSubmit = fullName.trim().length >= 2 && email.trim().length > 3 && consent && !loading

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit) return
    setLoading(true)
    setError('')

    const supabase = createClient()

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
    const result = await registerStudent({ fullName, email, goals, goalNote, consent })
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

    router.push(notice ? `${next}?email=${notice}` : next)
    router.refresh()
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

      <fieldset className="space-y-1.5">
        <legend className="block text-sm font-medium text-slate-700">
          Навіщо вам англійська? <span className="font-normal text-slate-400">— можна кілька або пропустити</span>
        </legend>
        <div className="flex flex-wrap gap-2 pt-1.5">
          {GOALS.map((g) => {
            const on = goals.includes(g)
            return (
              <button
                key={g}
                type="button"
                onClick={() => setGoals((prev) => (on ? prev.filter((x) => x !== g) : [...prev, g]))}
                aria-pressed={on}
                className={`py-2 px-3 rounded-full border text-sm font-medium transition-colors ${
                  on
                    ? 'border-violet-600 bg-violet-50 text-violet-700'
                    : 'border-slate-200 text-slate-600 hover:border-violet-300'
                }`}
              >
                {GOAL_LABELS[g]}
              </button>
            )
          })}
        </div>
        {goals.includes('other') && (
          <input
            type="text"
            maxLength={GOAL_NOTE_MAX}
            autoFocus
            value={goalNote}
            onChange={(e) => setGoalNote(e.target.value)}
            placeholder="Ваш варіант"
            aria-label="Ваш варіант"
            className="mt-2 w-full px-4 py-2.5 rounded-xl border border-slate-200 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition"
          />
        )}
      </fieldset>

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
