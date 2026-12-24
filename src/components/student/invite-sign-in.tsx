'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { StudentLoginForm } from '@/components/student/student-login-form'

/**
 * One click from the invitation letter: verifyOtp with the token_hash right
 * here in the browser (mail scanners that only fetch the page don't run it),
 * then into the cabinet. An old or used link → the code form, email filled in.
 */
export function InviteSignIn({ tokenHash, email }: { tokenHash: string; email: string }) {
  const router = useRouter()
  const [failed, setFailed] = useState(!tokenHash)
  const started = useRef(false)

  useEffect(() => {
    if (!tokenHash || started.current) return
    started.current = true
    createClient()
      .auth.verifyOtp({ token_hash: tokenHash, type: 'email' })
      .then(({ error }) => {
        if (error) {
          console.error('[invite] verifyOtp failed:', error.code, error.message)
          setFailed(true)
          return
        }
        router.replace('/go')
        router.refresh()
      })
      .catch(() => setFailed(true))
  }, [tokenHash, router])

  if (!failed) {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-slate-600">
        <Loader2 className="h-8 w-8 animate-spin text-violet-600" />
        <p>Входимо у ваш кабінет…</p>
      </div>
    )
  }

  return (
    <>
      <h1 className="text-2xl font-bold text-slate-800 mb-1">Вхід у кабінет</h1>
      <p className="text-slate-500 text-sm mb-6">
        Посилання з листа вже застаріло або ним уже скористалися. Натисніть «Надіслати код»: на вашу пошту прийде код для входу.
      </p>
      <StudentLoginForm defaultEmail={email} />
    </>
  )
}
