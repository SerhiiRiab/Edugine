import Link from 'next/link'
import { JoinLessonLink } from './join-lesson-link'
import { SIGNUP_CTA } from '@/lib/copy/positioning'
import { EdugineMark } from '@/components/brand/edugine-mark'
import { EnGlobalWordmark } from '@/components/brand/englobal-mark'
import { SCHOOL_NAME } from '@/lib/copy/positioning'

export type SiteSection = 'teachers' | 'public-lessons' | 'blog' | 'teaching-lab'

const NAV: { href: string; label: string; section: SiteSection }[] = [
  { href: '/teachers', label: 'For teachers', section: 'teachers' },
  { href: '/public-lessons', label: 'Public Lessons', section: 'public-lessons' },
  { href: '/blog', label: 'Blog', section: 'blog' },
  { href: '/teaching-lab', label: 'Teaching Lab', section: 'teaching-lab' },
]

/**
 * The one header for every public page (landing, public lessons, lesson
 * pages, blog, Teaching Lab, shared programs): same links, same buttons,
 * same sign-up label. `dark` = on a dark background (light is the default:
 * the EnGlobal look, white bar on the light grey page).
 */
export function SiteHeader({
  user,
  active,
  variant = 'light',
  signupHref,
  sticky = false,
  brand = 'Edugine',
}: {
  user: { id: string } | null
  active?: SiteSection
  variant?: 'light' | 'dark'
  signupHref?: string
  sticky?: boolean
  /** The name next to the logo: the student landing shows the school's name. */
  brand?: string
}) {
  const dark = variant === 'dark'
  const navClass = (on: boolean) =>
    dark
      ? `text-sm font-medium transition-colors ${on ? 'text-white' : 'text-white/80 hover:text-white'}`
      : `text-sm transition-colors ${on ? 'text-brand-700 font-semibold' : 'text-ink-soft hover:text-brand-700 font-medium'}`
  const primary = dark
    ? 'bg-white text-brand-700 hover:bg-white/90 shadow-sm'
    : 'bg-brand-600 hover:bg-brand-700 text-white'

  return (
    <header
      className={
        dark
          ? 'px-3 sm:px-6 py-5'
          : `bg-white border-b border-slate-200/80 px-3 sm:px-6 py-3 ${sticky ? 'sticky top-0 z-10' : ''}`
      }
    >
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-2 sm:gap-3">
        <Link href="/" className="flex items-center gap-2 shrink-0">
          {brand !== SCHOOL_NAME && <EdugineMark tone={dark ? 'light' : 'dark'} className="hidden min-[400px]:block w-7 h-7" />}
          {brand === SCHOOL_NAME
            ? <EnGlobalWordmark tone={dark ? 'light' : 'dark'} className="h-6" />
            : <span className={`font-extrabold text-lg tracking-tight ${dark ? 'text-white' : 'text-ink'}`}>{brand}</span>}
        </Link>

        <nav className="hidden md:flex items-center gap-6">
          {NAV.map(n => (
            <Link key={n.href} href={n.href} className={navClass(active === n.section)}>
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center sm:gap-2 shrink-0">
          {user ? (
            <Link
              href="/go"
              className={`px-4 py-2 font-semibold rounded-xl text-sm transition-colors whitespace-nowrap ${primary}`}
            >
              Dashboard →
            </Link>
          ) : (
            <>
              <JoinLessonLink variant={variant} compact />
              <Link
                href="/login"
                className={`px-1.5 sm:px-4 py-2 font-medium transition-colors text-sm whitespace-nowrap ${
                  dark ? 'text-white/90 hover:text-white' : 'text-ink-soft hover:text-ink'}`}
              >
                Sign in
              </Link>
              {signupHref && (
                <Link
                  href={signupHref}
                  className={`px-2.5 sm:px-4 py-2 font-semibold rounded-xl text-sm transition-colors whitespace-nowrap ${primary}`}
                >
                  {SIGNUP_CTA}
                </Link>
              )}
            </>
          )}
        </div>
      </div>
    </header>
  )
}
