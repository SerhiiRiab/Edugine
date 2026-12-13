'use client'

import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export function SignOutButton({ className, label = 'Вийти', redirectTo = '/start' }: { className?: string; label?: string; redirectTo?: string }) {
  const router = useRouter()
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        await createClient().auth.signOut()
        router.push(redirectTo)
        router.refresh()
      }}
    >
      {label}
    </button>
  )
}
