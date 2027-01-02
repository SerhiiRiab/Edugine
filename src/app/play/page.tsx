import { SITE_URL } from '@/lib/seo/school'
import type { Metadata } from 'next'
import Link from 'next/link'
import { JoinLessonForm } from '@/components/play/join-lesson-form'
import { EnGlobalWordmark } from '@/components/brand/englobal-mark'

export const metadata: Metadata = {
  title: 'Join a lesson — EnGlobal',
  description: 'Enter your session code to join a live EnGlobal lesson.',
  alternates: { canonical: `${SITE_URL}/play` },
}

export default function JoinLessonPage() {
  return (
    <main className="min-h-screen bg-surface flex items-center justify-center p-4">
      <div className="w-full max-w-sm">

        {/* Logo */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2">
            <EnGlobalWordmark className="h-8" />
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
