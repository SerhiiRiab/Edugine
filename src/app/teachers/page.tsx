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

  // `onDark`: the closing block is dark grey; the hero is light.
  const ctas = (onDark: boolean) => user ? (
    <Link href="/go"
      className="inline-flex items-center gap-2 px-7 py-4 bg-brand-600 text-white font-bold text-lg rounded-2xl hover:bg-brand-700 transition-colors shadow-lg shadow-brand-600/25">
      Go to my dashboard <ArrowRight className="w-5 h-5" />
    </Link>
  ) : (
    <div className="flex flex-wrap gap-3">
      <Link href="/signup"
        className="inline-flex items-center gap-2 px-7 py-4 bg-brand-600 text-white font-bold text-lg rounded-2xl hover:bg-brand-700 transition-colors shadow-lg shadow-brand-600/25">
        {SIGNUP_CTA} <ArrowRight className="w-5 h-5" />
      </Link>
      <Link href="/login"
        className={`px-7 py-4 border font-bold text-lg rounded-2xl transition-colors ${onDark ? 'border-white/30 text-white hover:bg-white/10' : 'border-slate-300 bg-white text-ink hover:border-brand-300 hover:text-brand-700'}`}>
        Sign in
      </Link>
    </div>
  )

  return (
    <main className="min-h-screen bg-surface">

      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <div className="relative overflow-hidden bg-surface">
        <div aria-hidden className="pointer-events-none absolute top-24 -right-32 w-[36rem] h-[36rem] rounded-full bg-brand-100/70 blur-3xl" />
        <SiteHeader user={user} active="teachers" />

        <section className="relative max-w-6xl mx-auto px-6 pt-10 pb-24 grid lg:grid-cols-[1fr_1.2fr] gap-12 items-center">
          <div>
            <p className="text-sm font-bold uppercase tracking-wide text-brand-600">For teachers</p>
            <h1 className="mt-3 text-4xl md:text-6xl font-extrabold text-ink tracking-tight leading-[1.05]">
              See what every student is doing — live
            </h1>
            <p className="mt-5 text-ink-soft text-lg md:text-xl leading-relaxed max-w-xl">
              Launch a lesson, students join with a code, and every activity runs on their screens while you see
              each answer as it happens.
            </p>
            <div className="mt-10">{ctas(false)}</div>
          </div>
          <div className="relative">
            <div aria-hidden className="absolute -inset-4 rounded-[2rem] bg-brand-200/40 blur-3xl" />
            <Image src="/landing/live-lesson.webp" alt="The teacher's screen in a live lesson: what each student sees and does" width={1400} height={1145} priority
              className="relative w-full h-auto rounded-2xl shadow-2xl shadow-slate-900/20 ring-1 ring-slate-900/10" />
            <LandingPhoto slot="teacher" alt="A teacher running an online lesson" sizes="12rem"
              className="hidden sm:block absolute -bottom-8 -left-6 w-44 aspect-square rounded-2xl ring-4 ring-white shadow-xl" />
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
              <span className="w-11 h-11 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center"><f.Icon className="w-5 h-5" /></span>
              <p className="mt-4 font-extrabold text-ink text-lg">{f.title}</p>
              <p className="mt-2 text-sm text-ink-soft leading-relaxed">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Why students like it ─────────────────────────────────────── */}
      <section className="bg-gradient-to-b from-white to-lilac-50 border-y border-slate-200/70">
        <div className="max-w-6xl mx-auto px-6 py-24">
          <div className="max-w-2xl">
            <p className="text-sm font-bold uppercase tracking-wide text-brand-600">Why it works</p>
            <h2 className="mt-2 text-3xl md:text-4xl font-extrabold text-ink tracking-tight">
              Lessons where students don&apos;t just watch
            </h2>
          </div>
          <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {([
              { Icon: MousePointerClick, title: 'Interactive', text: 'Every task runs on the students’ screens — they answer, argue and play, you see it all.', tone: 'bg-brand-50 text-brand-700' },
              { Icon: SlidersHorizontal, title: 'Adaptive', text: 'An adaptive test builds each student’s map, so you know what to teach before the first lesson.', tone: 'bg-lilac-100 text-lilac-700' },
              { Icon: Drama, title: 'Simulations', text: 'A cyber attack, a crime to solve, a pitch to investors: each student gets a role, and English is the only way out.', tone: 'bg-amber-100 text-amber-700' },
              { Icon: Mic, title: 'More speaking', text: 'Roles, pairs, timers and debates: students talk, not the teacher.', tone: 'bg-emerald-100 text-emerald-700' },
            ] as const).map(f => (
              <div key={f.title} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                <span className={`w-11 h-11 rounded-xl flex items-center justify-center ${f.tone}`}><f.Icon className="w-5 h-5" /></span>
                <p className="mt-4 font-extrabold text-ink text-lg">{f.title}</p>
                <p className="mt-2 text-sm text-ink-soft leading-relaxed">{f.text}</p>
              </div>
            ))}
          </div>
          <SimulationGrid heading="Role-play and simulation lessons" more="Browse public lessons" />
        </div>
      </section>

      {/* ── Closing ──────────────────────────────────────────────────── */}
      <section className="max-w-6xl mx-auto px-6 py-20">
        <div className="rounded-[2rem] bg-ink px-6 py-12 md:px-12 text-center shadow-xl shadow-slate-900/15">
          <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">Run your next lesson on Edugine</h2>
          <div className="mt-8 flex justify-center">{ctas(true)}</div>
          <p className="mt-8 text-sm text-slate-400">
            Вчите англійську? <Link href="/" className="font-semibold text-brand-300 hover:text-white">Для учнів →</Link>
          </p>
        </div>
      </section>
    </main>
  )
}
