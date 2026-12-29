import type { Metadata } from 'next'
import Link from 'next/link'
import { JoinLessonForm } from '@/components/play/join-lesson-form'
import { EdugineMark } from '@/components/brand/edugine-mark'

export const metadata: Metadata = {
  title: 'Join a lesson — Edugine',
  description: 'Enter your session code to join a live Edugine lesson.',
  alternates: { canonical: 'https://www.edugine.app/play' },
}

export default function JoinLessonPage() {
  return (
    <main className="min-h-screen bg-surface flex items-center justify-center p-4">
      <div className="w-full max-w-sm">

        {/* Logo */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2">
            <EdugineMark tone="dark" className="w-9 h-9" />
            <span className="text-2xl font-extrabold text-ink tracking-tight">Edugine</span>
          </Link>
        </div>

        {/* Card */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl shadow-slate-900/5 p-8">
          <h1 className="text-2xl font-bold text-slate-800 mb-1 text-center">Join a lesson</h1>
          <p className="text-slate-500 text-sm mb-6 text-center">
            Enter the code your teacher shared with you
          </p>
          <JoinLessonForm />
        </div>

        <p className="text-center text-sm text-ink-soft mt-6">
          Are you a tutor?{' '}
          <Link href="/login" className="font-semibold text-brand-700 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  )
}
