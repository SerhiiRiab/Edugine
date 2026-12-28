'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Radio, X } from 'lucide-react'
import { myOpenLessons } from '@/lib/actions/open-lessons'
import { endSession } from '@/lib/actions/sessions'
import type { OpenHostSession } from '@/lib/live/open-sessions'

/**
 * «Lesson in progress» across the staff cabinets (owner, 2026-12-28): a
 * teacher who left the host page gets back to the lesson, or ends it, from
 * any page. Hidden on the host page itself. Re-read on every page change.
 */
export function OpenLessonBar({ className = 'mb-4' }: { className?: string }) {
  const pathname = usePathname()
  const router = useRouter()
  const [open, setOpen] = useState<OpenHostSession[]>([])
  const [ending, setEnding] = useState<string | null>(null)
  const onHostPage = /^\/tutor\/sessions\/[^/]+\/host/.test(pathname ?? '')

  useEffect(() => {
    if (onHostPage) return
    let live = true
    myOpenLessons().then(list => { if (live) setOpen(list) }).catch(() => {})
    return () => { live = false }
  }, [pathname, onHostPage])

  if (onHostPage || open.length === 0) return null

  async function end(s: OpenHostSession) {
    if (!window.confirm(`End «${s.title}» for everyone?`)) return
    setEnding(s.id)
    try {
      await endSession(s.id)
      setOpen(list => list.filter(x => x.id !== s.id))
      router.refresh()
    } catch {
      window.alert('Could not end the lesson. Try again.')
    } finally {
      setEnding(null)
    }
  }

  const time = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' })
  return (
    <div className={`space-y-2 ${className}`}>
      {open.map(s => (
        <div key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3">
          <span className="relative flex w-2.5 h-2.5 shrink-0">
            <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" />
            <span className="relative inline-flex rounded-full w-2.5 h-2.5 bg-emerald-500" />
          </span>
          <p className="flex-1 min-w-[12rem] text-sm text-emerald-900">
            <span className="font-semibold">Lesson in progress:</span> {s.title}
            <span className="text-emerald-700"> · code {s.code} · opened {time(s.startedAt)}</span>
          </p>
          <div className="flex items-center gap-2">
            <Link href={`/tutor/sessions/${s.id}/host`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white">
              <Radio className="w-4 h-4" />Return to lesson
            </Link>
            <button type="button" onClick={() => void end(s)} disabled={ending === s.id}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 px-3 py-2 text-sm font-semibold text-emerald-800 disabled:opacity-50">
              <X className="w-4 h-4" />{ending === s.id ? 'Ending…' : 'End lesson'}
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
