'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Radio, Video } from 'lucide-react'
import { callLinkLabel } from '@/lib/call-links'
import type { LiveInvite } from '@/lib/session-invites/server'

// «Урок іде зараз»: live lessons a tutor invited this student to (107).
// The page re-reads every 15 s while visible, so a new invite shows up
// without a reload (the card is also there when there are none yet).
export function LiveLessons({ invites }: { invites: LiveInvite[] }) {
  const router = useRouter()
  useEffect(() => {
    const tick = () => { if (document.visibilityState === 'visible') router.refresh() }
    const id = window.setInterval(tick, 15000)
    document.addEventListener('visibilitychange', tick)
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', tick) }
  }, [router])

  if (invites.length === 0) return null
  return (
    <div className="space-y-3">
      {invites.map((inv) => (
        <section
          key={inv.code}
          className="bg-emerald-50 rounded-3xl border border-emerald-200 p-6 flex flex-col sm:flex-row sm:items-center gap-4"
        >
          <div className="flex-1">
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
              <span className="relative flex w-2.5 h-2.5">
                <span className="absolute inline-flex w-full h-full rounded-full bg-emerald-400 opacity-75 animate-ping" />
                <span className="relative inline-flex w-2.5 h-2.5 rounded-full bg-emerald-500" />
              </span>
              {inv.status === 'waiting' ? 'Урок скоро почнеться' : 'Урок іде зараз'}
            </p>
            <h2 className="text-lg font-semibold text-slate-800 mt-1">{inv.title}</h2>
            {inv.hostName && <p className="text-slate-500 text-sm mt-0.5">Викладач: {inv.hostName}</p>}
          </div>
          <div className="shrink-0 flex flex-col gap-2 sm:items-stretch">
            <Link
              href={`/play/${encodeURIComponent(inv.code)}`}
              className="inline-flex items-center justify-center gap-2 py-3 px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl transition-colors"
            >
              <Radio className="w-4 h-4" />
              Увійти на урок
            </Link>
            {inv.callLink && (
              <a
                href={inv.callLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 py-3 px-6 bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-800 font-semibold rounded-xl transition-colors"
              >
                <Video className="w-4 h-4" />
                Відкрити дзвінок ({callLinkLabel(inv.callLink)})
              </a>
            )}
          </div>
        </section>
      ))}
    </div>
  )
}
