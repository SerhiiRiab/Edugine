import Link from 'next/link'
import { ArrowRight, CalendarDays, History, Play, Plus, Users } from 'lucide-react'

// Top of the tutor dashboard (2026-12-25 redesign): the three things a
// teacher comes for — start a lesson, their students, the last lesson.

export interface NextLesson { start: string; end: string; target: string }
export interface LastLesson { sessionId: string; title: string; at: string; people: number; percent: number | null }

const fmt = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' })

const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' })
const fmtDay = (iso: string) => {
  const day = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Europe/Kyiv' })
  const t = new Date(iso)
  const today = new Date()
  if (day(t) === day(today)) return 'Today'
  if (day(t) === day(new Date(today.getTime() + 86400000))) return 'Tomorrow'
  return t.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Europe/Kyiv' })
}

export function DashboardToday({ greeting, name, students, last, next }: { greeting: string; name: string; students: number | null; last: LastLesson | null; next?: NextLesson | null }) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-violet-600">{greeting}</p>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight text-slate-900">{name}</h1>
        </div>
        <Link href="/tutor/lessons/new" className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 shadow-sm hover:ring-violet-300 hover:text-violet-700 transition">
          <Plus className="w-4 h-4" />New lesson
        </Link>
      </div>

      {next && (
        <Link href="/tutor/schedule" className="group flex flex-wrap items-center gap-4 rounded-3xl bg-white p-4 ring-1 ring-violet-200 shadow-sm hover:shadow-md transition-all">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-100 text-violet-700"><CalendarDays className="w-5 h-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Next lesson</p>
            <p className="font-semibold text-slate-900">{fmtDay(next.start)} · {fmtTime(next.start)}–{fmtTime(next.end)} · {next.target}</p>
          </div>
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-violet-700">Schedule <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" /></span>
        </Link>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <Link href="/tutor/lessons" className="group relative overflow-hidden rounded-3xl bg-gradient-to-br from-violet-600 via-indigo-600 to-fuchsia-600 p-5 text-white shadow-xl shadow-violet-300/40">
          <span aria-hidden className="pointer-events-none absolute -right-8 -top-12 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
          <span className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-white/15"><Play className="w-5 h-5" /></span>
          <p className="relative mt-4 text-lg font-bold">Start a live lesson</p>
          <p className="relative text-sm text-white/75">Pick a lesson and press Launch.</p>
          <p className="relative mt-4 inline-flex items-center gap-1 text-sm font-semibold">My lessons <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" /></p>
        </Link>

        {students !== null && (
          <Link href="/tutor/students" className="group rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm hover:shadow-md hover:ring-violet-200 transition-all">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700"><Users className="w-5 h-5" /></span>
            <p className="mt-4 text-4xl font-black tracking-tight text-slate-900 tabular-nums">{students}</p>
            <p className="text-sm text-slate-500">{students === 1 ? 'student' : 'students'}</p>
            <p className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-violet-700">My students <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" /></p>
          </Link>
        )}

        <Link href={last ? `/tutor/history/${last.sessionId}` : '/tutor/history'} className="group rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm hover:shadow-md hover:ring-violet-200 transition-all">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-100 text-sky-700"><History className="w-5 h-5" /></span>
          {last ? (
            <>
              <p className="mt-4 text-xs font-medium uppercase tracking-wider text-slate-400">Last lesson · {fmt(last.at)}</p>
              <p className="font-semibold text-slate-800 leading-snug line-clamp-2">{last.title || 'Lesson'}</p>
              <p className="text-sm text-slate-500 mt-0.5">{last.people} {last.people === 1 ? 'student' : 'students'}{last.percent !== null && ` · ${last.percent}% right`}</p>
              <p className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-violet-700">Results <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" /></p>
            </>
          ) : (
            <>
              <p className="mt-4 font-semibold text-slate-800">Lesson history</p>
              <p className="text-sm text-slate-500">Results appear here after your first live lesson.</p>
            </>
          )}
        </Link>
      </div>
    </div>
  )
}
