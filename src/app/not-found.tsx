import type { Metadata } from 'next'
import Link from 'next/link'
import { EnGlobalMark } from '@/components/brand/englobal-mark'

export const metadata: Metadata = {
  title: 'Page not found — EnGlobal',
  robots: { index: false, follow: true },
}

export default function NotFound() {
  return (
    <main className="min-h-screen bg-surface flex flex-col items-center justify-center text-center px-6">
      <EnGlobalMark className="w-14 h-14 mb-4 rounded-2xl" />
      <h1 className="text-3xl font-extrabold text-ink tracking-tight mb-2">Page not found</h1>
      <p className="text-ink-soft mb-8 max-w-md">
        The page you&apos;re looking for doesn&apos;t exist or may have moved.
      </p>
      <div className="flex gap-4">
        <Link
          href="/"
          className="px-6 py-3 bg-brand-600 text-white font-bold rounded-2xl hover:bg-brand-700 transition-colors shadow-lg shadow-brand-600/20"
        >
          Go home
        </Link>
        <Link
          href="/public-lessons"
          className="px-6 py-3 bg-white text-ink font-bold rounded-2xl hover:border-brand-300 hover:text-brand-700 transition-colors border border-slate-200"
        >
          Browse lessons
        </Link>
      </div>
    </main>
  )
}
