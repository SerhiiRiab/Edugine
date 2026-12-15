import Link from 'next/link'

// Shown next to "Sign in" in public headers so a student who landed on a
// marketing/content page (not a tutor) has an obvious way to get to their
// session — tutors never see this, they launch sessions from the dashboard.
export function JoinLessonLink({ variant = 'light', compact = false }: { variant?: 'light' | 'dark'; compact?: boolean }) {
  return (
    <Link
      href="/play"
      className={`${compact ? 'px-1.5 sm:px-4' : 'px-4'} py-2 font-medium transition-colors text-sm whitespace-nowrap ${
        variant === 'dark' ? 'text-white/80 hover:text-white' : 'text-slate-500 hover:text-violet-600'}`}
    >
      Join lesson
    </Link>
  )
}
