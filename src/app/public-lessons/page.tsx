import { SITE_URL } from '@/lib/seo/school'
import type { Metadata } from 'next'
import { createClient } from '@/lib/supabase/server'
import { PublicCatalogContent } from './public-lessons-client'
import { mainMechanic } from '@/components/lessons/lesson-cover-icon'
import { SiteHeader } from '@/components/marketing/site-header'

export const metadata: Metadata = {
  title: 'Public Lessons & Programs — Free Interactive English Lessons | EnGlobal',
  description:
    'Browse free interactive English lessons and multi-lesson programs created by tutors. Speaking activities, vocabulary games, grammar practice and more.',
  alternates: { canonical: `${SITE_URL}/public-lessons` },
  openGraph: {
    type: 'website',
    url: `${SITE_URL}/public-lessons`,
    siteName: 'EnGlobal',
    title: 'Public Lessons & Programs — Free Interactive English Lessons | EnGlobal',
    description:
      'Browse free interactive English lessons and multi-lesson programs created by tutors. Speaking activities, vocabulary games, grammar practice and more.',
    images: [{ url: `${SITE_URL}/og-englobal.jpg?v=2`, width: 1200, height: 630, alt: 'EnGlobal Public Lessons' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Public Lessons & Programs — Free Interactive English Lessons | EnGlobal',
    description:
      'Browse free interactive English lessons and multi-lesson programs created by tutors. Speaking activities, vocabulary games, grammar practice and more.',
    images: [`${SITE_URL}/og-englobal.jpg?v=2`],
  },
}

export type PublicLesson = {
  id: string
  title: string
  description: string | null
  level: string | null
  slug: string
  activity_count: number
  mechanic_ids: string[]
  main_mechanic_id: string | null
  author_name: string | null
  tags: string[]
  cover_image_url: string | null
}

export type PublicProgram = {
  id: string
  title: string
  description: string | null
  share_token: string
  module_count: number
  lesson_count: number
  author_name: string | null
}

export default async function PublicLessonsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const { tab } = await searchParams
  const supabase = await createClient()

  const [{ data: { user } }, { data: rawLessons }, { data: rawPrograms }] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from('lessons')
      .select('id, title, description, level, slug, tags, cover_image_url, owner_id, lesson_activities(id, mechanic_id), profiles(full_name)')
      .eq('visibility', 'public')
      .not('slug', 'is', null)
      .order('created_at', { ascending: false }),
    supabase
      .from('programs')
      .select('id, title, description, share_token, program_modules(id), program_lessons(lesson_id), profiles(full_name)')
      .eq('visibility', 'public')
      .order('created_at', { ascending: false }),
  ])

  const lessons: PublicLesson[] = (rawLessons ?? [])
    .filter((l) => l.slug)
    .map((l) => {
      const acts = (l.lesson_activities ?? []) as { id: string; mechanic_id: string }[]
      const profileRaw = l.profiles as { full_name: string | null }[] | { full_name: string | null } | null
      const profile = Array.isArray(profileRaw) ? profileRaw[0] ?? null : profileRaw
      return {
        id: l.id,
        title: l.title,
        description: l.description,
        level: l.level,
        slug: l.slug!,
        activity_count: acts.length,
        mechanic_ids: [...new Set(acts.map((a) => a.mechanic_id))],
        main_mechanic_id: mainMechanic(acts.map((a) => a.mechanic_id)),
        author_name: profile?.full_name ?? null,
        tags: (l.tags ?? []) as string[],
        cover_image_url: l.cover_image_url as string | null,
      }
    })

  const programs: PublicProgram[] = (rawPrograms ?? []).map((p) => {
    const profileRaw = p.profiles as { full_name: string | null }[] | { full_name: string | null } | null
    const profile = Array.isArray(profileRaw) ? profileRaw[0] ?? null : profileRaw
    return {
      id: p.id,
      title: p.title,
      description: p.description,
      share_token: p.share_token as string,
      module_count: ((p.program_modules ?? []) as { id: string }[]).length,
      lesson_count: ((p.program_lessons ?? []) as { lesson_id: string }[]).length,
      author_name: profile?.full_name ?? null,
    }
  })

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-violet-50/30 flex flex-col">
      {/* Header */}
      <SiteHeader user={user} active="public-lessons" sticky />

      <PublicCatalogContent lessons={lessons} programs={programs} initialTab={tab === 'programs' ? 'programs' : 'lessons'} />
    </div>
  )
}
