'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

/**
 * The button in a teacher's invitation (1c): verifyOtp with the token_hash
 * here in the browser (mail scanners that only fetch the page don't run it),
 * then into the cabinet. An old or used link → the ordinary sign-in page.
 */
export function StaffInviteSignIn({ tokenHash, email }: { tokenHash: string; email: string }) {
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
        <p>Signing you in…</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-800">Sign in</h1>
      <p className="text-sm text-slate-500">
        This link has expired or was already used. On the sign-in page choose «Send magic link instead»
        {email && <> and enter <span className="font-medium text-slate-700">{email}</span></>}: a sign-in code comes by email.
      </p>
      <Link href="/login" className="inline-block rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700">
        Go to sign in
      </Link>
    </div>
  )
}
