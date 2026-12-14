'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { rememberLoginMethod } from '@/lib/auth/login-method'

const MIN = 8

/**
 * Optional password for quicker sign-in on /start/login. The code by email
 * keeps working; a forgotten password is never a dead end.
 * user_metadata.has_password only switches the wording ("set" / "change").
 */
export function SetPasswordCard({ hasPassword }: { hasPassword: boolean }) {
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState(hasPassword)
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (password.length < MIN) return setError(`Пароль має бути щонайменше ${MIN} символів.`)
    if (password !== repeat) return setError('Паролі не збігаються.')
    setLoading(true)
    const { error } = await createClient().auth.updateUser({ password, data: { has_password: true } })
    setLoading(false)
    if (error) {
      console.error('[set-password] updateUser failed:', error.code, error.message)
      setError(
        error.code === 'weak_password'
          ? 'Пароль занадто простий. Додайте цифри або інші символи.'
          : error.code === 'same_password'
            ? 'Це той самий пароль, що й був.'
            : error.code === 'reauthentication_needed'
              ? 'Щоб змінити пароль, вийдіть і увійдіть кодом із листа, потім спробуйте ще раз.'
              : 'Не вдалося зберегти пароль. Спробуйте ще раз.',
      )
      return
    }
    rememberLoginMethod('password')
    setDone(true)
    setSaved(true)
    setOpen(false)
    setPassword('')
    setRepeat('')
  }

  const input =
    'w-full px-4 py-2.5 rounded-xl border border-slate-200 text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition'

  return (
    <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex-1">
          <h2 className="text-lg font-semibold text-slate-800">Пароль для входу</h2>
          <p className="text-slate-500 text-sm mt-1">
            {done
              ? 'Пароль встановлено. Входьте з email і паролем; код із листа теж працює.'
              : 'За бажанням: щоб повертатися до карти з email і паролем, без листа.'}
          </p>
        </div>
        {!open && (
          <button
            type="button"
            onClick={() => { setOpen(true); setSaved(false) }}
            className="shrink-0 py-2.5 px-5 border border-violet-200 text-violet-700 hover:bg-violet-50 font-semibold rounded-xl transition-colors"
          >
            {done ? 'Змінити пароль' : 'Встановити пароль'}
          </button>
        )}
      </div>
      {saved && <p className="text-sm text-emerald-700 bg-emerald-50 px-3 py-2 rounded-lg">Пароль збережено.</p>}
      {open && (
        <form onSubmit={handleSubmit} className="space-y-3 max-w-sm">
          <input type="password" autoComplete="new-password" placeholder={`Новий пароль (від ${MIN} символів)`}
            value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
          <input type="password" autoComplete="new-password" placeholder="Повторіть пароль"
            value={repeat} onChange={(e) => setRepeat(e.target.value)} className={input} />
          {error && <p className="text-sm text-red-500 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
          <div className="flex gap-3">
            <button type="submit" disabled={loading || !password || !repeat}
              className="py-2.5 px-5 bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white font-semibold rounded-xl transition-colors">
              {loading ? 'Зберігаємо…' : 'Зберегти'}
            </button>
            <button type="button" onClick={() => { setOpen(false); setError('') }}
              className="py-2.5 px-4 text-slate-500 hover:text-slate-700 font-semibold">
              Скасувати
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
