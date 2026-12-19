import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowRight, Drama, Map as MapIcon, MessagesSquare, Mic, MonitorPlay, MousePointerClick,
  SlidersHorizontal, Zap,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { SiteHeader } from '@/components/marketing/site-header'
import { LandingPhoto } from '@/components/marketing/landing-photo'
import { SimulationGrid } from '@/components/marketing/landing-parts'
import { SIGNUP_CTA } from '@/lib/copy/positioning'

// The teacher landing (English; owner, 2026-12-19: separate landings for
// students and teachers). The student landing is `/` (Ukrainian).

export const metadata: Metadata = {
  title: 'Edugine for teachers — live interactive English lessons',
  description: 'Launch a lesson, students join with a code, every activity runs on their screens and you see each answer live. 25+ activities, a guide for every step.',
  alternates: { canonical: 'https://www.edugine.app/teachers' },
  openGraph: {
    type: 'website', url: 'https://www.edugine.app/teachers', siteName: 'Edugine',
    title: 'Edugine for teachers — see what every student is doing, live',
    description: 'Launch a lesson, students join with a code, every activity runs on their screens and you see each answer live.',
    images: [{ url: 'https://www.edugine.app/og-image.jpg', width: 1200, height: 630, alt: 'Edugine for teachers' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Edugine for teachers — see what every student is doing, live',
    description: 'Launch a lesson, students join with a code, every activity runs on their screens and you see each answer live.',
    images: ['https://www.edugine.app/og-image.jpg'],
  },
}

export default async function TeachersPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const ctas = user ? (
    <Link href="/go"
      className="inline-flex items-center gap-2 px-7 py-4 bg-white text-violet-700 font-bold text-lg rounded-2xl hover:bg-white/90 transition-colors shadow-xl shadow-violet-950/30">
      Go to my dashboard <ArrowRight className="w-5 h-5" />
    </Link>
  ) : (
    <div className="flex flex-wrap gap-3">
      <Link href="/signup"
        className="inline-flex items-center gap-2 px-7 py-4 bg-white text-violet-700 font-bold text-lg rounded-2xl hover:bg-white/90 transition-colors shadow-xl shadow-violet-950/30">
        {SIGNUP_CTA} <ArrowRight className="w-5 h-5" />
      </Link>
      <Link href="/login"
        className="px-7 py-4 border border-white/30 text-white font-bold text-lg rounded-2xl hover:bg-white/10 transition-colors">
        Sign in
      </Link>
    </div>
  )

  return (
    <main className="min-h-screen bg-slate-50">

      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-900">
        <div aria-hidden className="pointer-events-none absolute -top-32 -left-24 w-[32rem] h-[32rem] rounded-full bg-violet-500/25 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-40 right-0 w-[36rem] h-[36rem] rounded-full bg-indigo-500/25 blur-3xl" />
        <SiteHeader user={user} variant="dark" active="teachers" />

        <section className="relative max-w-6xl mx-auto px-6 pt-10 pb-24 grid lg:grid-cols-[1fr_1.2fr] gap-12 items-center">
          <div>
            <p className="text-sm font-bold uppercase tracking-wide text-violet-300">For teachers</p>
            <h1 className="mt-3 text-4xl md:text-6xl font-extrabold text-white tracking-tight leading-[1.05]">
              See what every student is doing — live
            </h1>
            <p className="mt-5 text-slate-300 text-lg md:text-xl leading-relaxed max-w-xl">
              Launch a lesson, students join with a code, and every activity runs on their screens while you see
              each answer as it happens.
            </p>
            <div className="mt-10">{ctas}</div>
          </div>
          <div className="relative">
            <div aria-hidden className="absolute -inset-4 rounded-[2rem] bg-violet-500/30 blur-3xl" />
            <Image src="/landing/live-lesson.webp" alt="The teacher's screen in a live lesson: what each student sees and does" width={1400} height={994} priority
              className="relative w-full h-auto rounded-2xl shadow-2xl ring-1 ring-white/10" />
            <LandingPhoto slot="teacher" alt="A teacher running an online lesson" sizes="12rem"
              className="hidden sm:block absolute -bottom-8 -left-6 w-44 aspect-square rounded-2xl ring-4 ring-slate-900 shadow-xl" />
          </div>
        </section>
      </div>

      {/* ── What you get ─────────────────────────────────────────────── */}
      <section className="max-w-6xl mx-auto px-6 py-24">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {([
            { Icon: Zap, title: '25+ activities', text: 'Word games, quizzes, debates, role-plays, reading, video and a shared board.' },
            { Icon: MonitorPlay, title: 'A guide for every step', text: 'Above every activity: what is happening now and which button to press next.' },
            { Icon: MessagesSquare, title: 'Built for small groups', text: '1-on-1, pairs or groups — everyone answers from their own phone or laptop.' },
            { Icon: MapIcon, title: 'Student maps', text: 'For school students: the map from their test, three next steps, and a short form after a lesson that updates it.' },
          ] as const).map(f => (
            <div key={f.title} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <span className="w-11 h-11 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center"><f.Icon className="w-5 h-5" /></span>
              <p className="mt-4 font-extrabold text-slate-900 text-lg">{f.title}</p>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Why students like it ─────────────────────────────────────── */}
      <section className="bg-gradient-to-b from-white to-violet-50/60 border-y border-slate-100">
        <div className="max-w-6xl mx-auto px-6 py-24">
          <div className="max-w-2xl">
            <p className="text-sm font-bold uppercase tracking-wide text-violet-600">Why it works</p>
            <h2 className="mt-2 text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight">
              Lessons where students don&apos;t just watch
            </h2>
          </div>
          <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {([
              { Icon: MousePointerClick, title: 'Interactive', text: 'Every task runs on the students’ screens — they answer, argue and play, you see it all.', tone: 'bg-violet-100 text-violet-700' },
              { Icon: SlidersHorizontal, title: 'Adaptive', text: 'An adaptive test builds each student’s map, so you know what to teach before the first lesson.', tone: 'bg-sky-100 text-sky-700' },
              { Icon: Drama, title: 'Simulations', text: 'A cyber attack, a crime to solve, a pitch to investors: each student gets a role, and English is the only way out.', tone: 'bg-amber-100 text-amber-700' },
              { Icon: Mic, title: 'More speaking', text: 'Roles, pairs, timers and debates: students talk, not the teacher.', tone: 'bg-emerald-100 text-emerald-700' },
            ] as const).map(f => (
              <div key={f.title} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                <span className={`w-11 h-11 rounded-xl flex items-center justify-center ${f.tone}`}><f.Icon className="w-5 h-5" /></span>
                <p className="mt-4 font-extrabold text-slate-900 text-lg">{f.title}</p>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{f.text}</p>
              </div>
            ))}
          </div>
          <SimulationGrid heading="Role-play and simulation lessons" more="Browse public lessons" />
        </div>
      </section>

      {/* ── Closing ──────────────────────────────────────────────────── */}
      <section className="max-w-6xl mx-auto px-6 py-20">
        <div className="rounded-[2rem] bg-gradient-to-br from-slate-900 to-violet-900 px-6 py-12 md:px-12 text-center shadow-xl">
          <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">Run your next lesson on Edugine</h2>
          <div className="mt-8 flex justify-center">{ctas}</div>
          <p className="mt-8 text-sm text-slate-400">
            Вчите англійську? <Link href="/" className="font-semibold text-violet-300 hover:text-white">Для учнів →</Link>
          </p>
        </div>
      </section>
    </main>
  )
}
