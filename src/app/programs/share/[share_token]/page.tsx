import { notFound } from 'next/navigation'
import Link from 'next/link'
import type { Metadata } from 'next'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  GraduationCap, LayoutList, ExternalLink, BookOpen, FolderOpen, Eye,
} from 'lucide-react'
import { LessonCover } from '@/components/lessons/lesson-image'
import { PublicProgramActions } from '@/components/tutor/program-preview-actions'

type Props = { params: Promise<{ share_token: string }> }

const LEVEL_COLORS: Record<string, string> = {
  A1: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  A2: 'bg-teal-100 text-teal-700 border-teal-200',
  B1: 'bg-sky-100 text-sky-700 border-sky-200',
  B2: 'bg-blue-100 text-blue-700 border-blue-200',
  C1: 'bg-violet-100 text-violet-700 border-violet-200',
  C2: 'bg-purple-100 text-purple-700 border-purple-200',
}

// Admin client — a share_token match is itself the authorization here,
// same reasoning as /lessons/share/[share_token]/page.tsx: every program
// gets a share_token by default, so a table-level RLS policy keyed on
// "token is not null" would be readable-by-anyone for every program, not
// just ones someone actually has the link to (see 070_program_visibility.sql).
async function fetchProgramByToken(share_token: string) {
  const admin = createAdminClient()
  const { data } = await admin
    .from('programs')
    .select('id, title, description, tutor_id, visibility')
    .eq('share_token', share_token)
    .maybeSingle()
  return data
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { share_token } = await params
  const program = await fetchProgramByToken(share_token)

  if (!program) return { title: 'Program not found — Edugine', robots: { index: false, follow: false } }

  const title = `${program.title} — Edugine`
  const description = program.description ?? 'A learning program on Edugine — interactive lessons for online tutors.'
  const indexable = program.visibility === 'public'

  return {
    title,
    description,
    // Only a program the tutor explicitly marked Public is meant for search
    // results — Unlisted (and the default Private-but-you-have-the-link)
    // stay out of it.
    robots: { index: indexable, follow: indexable },
    openGraph: {
      type: 'website',
      title,
      description,
      images: [{ url: 'https://edugine.app/og-image.png', width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: ['https://edugine.app/og-image.png'],
    },
  }
}

export default async function ProgramSharePage({ params }: Props) {
  const { share_token } = await params

  const supabase = await createClient()
  const [{ data: { user } }, program] = await Promise.all([
    supabase.auth.getUser(),
    fetchProgramByToken(share_token),
  ])

  if (!program) notFound()

  const admin = createAdminClient()

  type LessonRowData = {
    lesson_id: string
    title: string
    visibility: string
    slug: string | null
    level: string | null
    cover_image_url: string | null
    activity_count: number
  }

  function renderLessonRow(lesson: LessonRowData, index: number) {
    const isPublic = lesson.visibility === 'public' && lesson.slug
    const levelColor = lesson.level ? (LEVEL_COLORS[lesson.level] ?? '') : ''
    return (
      <li key={lesson.lesson_id} className="flex items-center gap-3 px-5 py-3.5">
        <span className="w-6 h-6 rounded-full bg-violet-100 text-violet-600 flex items-center justify-center text-xs font-bold shrink-0">
          {index + 1}
        </span>
        <LessonCover src={lesson.cover_image_url} sizes="64px" compact className="w-14 rounded-lg shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-slate-800 truncate">{lesson.title}</p>
          <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
            <LayoutList className="w-3 h-3" />
            {lesson.activity_count} {lesson.activity_count === 1 ? 'activity' : 'activities'}
          </p>
        </div>
        {lesson.level && (
          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold border shrink-0 ${levelColor}`}>
            {lesson.level}
          </span>
        )}
        {isPublic && (
          <Link
            href={`/lessons/${lesson.slug}`}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200
              text-xs font-semibold text-slate-600 hover:border-violet-300 hover:text-violet-700 hover:bg-violet-50
              transition-colors shrink-0"
          >
            <Eye className="w-3.5 h-3.5" />
            Preview
          </Link>
        )}
      </li>
    )
  }

  const isOwner = user?.id === program.tutor_id

  type RawPL = {
    lesson_id: string
    module_id: string | null
    order_index: number
    lessons: {
      id: string
      title: string
      visibility: string
      slug: string | null
      level: string | null
      cover_image_url: string | null
      lesson_activities: { id: string }[]
    } | null
  }

  const [{ data: rawModules }, { data: rawPL }] = await Promise.all([
    admin
      .from('program_modules')
      .select('id, title')
      .eq('program_id', program.id)
      .order('position'),
    admin
      .from('program_lessons')
      .select('lesson_id, module_id, order_index, lessons(id, title, visibility, slug, level, cover_image_url, lesson_activities(id))')
      .eq('program_id', program.id)
      .order('order_index'),
  ])

  const modules = (rawModules ?? []) as { id: string; title: string }[]

  const lessons = ((rawPL ?? []) as unknown as RawPL[])
    .filter(pl => pl.lessons !== null)
    .map(pl => ({
      lesson_id: pl.lesson_id,
      module_id: pl.module_id,
      title: pl.lessons!.title,
      visibility: pl.lessons!.visibility,
      slug: pl.lessons!.slug,
      level: pl.lessons!.level,
      cover_image_url: pl.lessons!.cover_image_url,
      activity_count: (pl.lessons!.lesson_activities ?? []).length,
    }))

  const ungrouped = lessons.filter(l => l.module_id === null)
  const lessonsByModule = new Map<string, typeof lessons>(modules.map(m => [m.id, []]))
  for (const l of lessons) {
    if (l.module_id && lessonsByModule.has(l.module_id)) lessonsByModule.get(l.module_id)!.push(l)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-violet-50/30 flex flex-col">
      {/* Top bar */}
      <header className="bg-white border-b border-slate-100 px-6 py-3 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <GraduationCap className="w-5 h-5 text-violet-600" />
          <span className="font-extrabold text-slate-800 text-lg tracking-tight">Edugine</span>
        </Link>
        {user ? (
          <Link
            href="/tutor/dashboard"
            className="flex items-center gap-2 bg-violet-600 hover:bg-violet-700 text-white font-semibold px-4 py-2 rounded-xl text-sm transition-colors"
          >
            Dashboard →
          </Link>
        ) : (
          <Link
            href={`/signup?redirect=/programs/share/${share_token}`}
            className="flex items-center gap-2 bg-violet-600 hover:bg-violet-700 text-white font-semibold px-4 py-2 rounded-xl text-sm transition-colors"
          >
            Sign up free
          </Link>
        )}
      </header>

      {/* Main content */}
      <main className="flex-1 flex flex-col items-center justify-start pt-12 px-4 pb-16">
        <div className="w-full max-w-lg">
          {/* Program header */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 mb-4">
            <div className="flex items-start gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-violet-100 flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5 text-violet-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-0.5">Program</p>
                <h1 className="text-xl font-extrabold text-slate-800 leading-snug">{program.title}</h1>
              </div>
            </div>
            {program.description && (
              <p className="text-slate-500 text-sm leading-relaxed">{program.description}</p>
            )}
          </div>

          {/* Lesson list */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="flex items-center gap-2 px-5 py-3.5 border-b border-slate-100">
              <LayoutList className="w-4 h-4 text-slate-400" />
              <span className="text-sm font-semibold text-slate-600">
                {lessons.length} {lessons.length === 1 ? 'Lesson' : 'Lessons'}
              </span>
            </div>

            {lessons.length === 0 ? (
              <div className="py-10 text-center text-slate-400 text-sm">No lessons in this program yet.</div>
            ) : modules.length === 0 ? (
              // No modules — the flat list every program used to be.
              <ul className="divide-y divide-slate-50">
                {lessons.map((lesson, index) => renderLessonRow(lesson, index))}
              </ul>
            ) : (
              <div className="divide-y divide-slate-50">
                {modules.map(m => {
                  const modLessons = lessonsByModule.get(m.id) ?? []
                  if (modLessons.length === 0) return null
                  return (
                    <div key={m.id}>
                      <div className="flex items-center gap-2 px-5 py-2.5 bg-slate-50/70">
                        <FolderOpen className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                        <span className="text-xs font-bold text-slate-600 uppercase tracking-wide truncate">{m.title}</span>
                      </div>
                      <ul className="divide-y divide-slate-50">
                        {modLessons.map((lesson, index) => renderLessonRow(lesson, index))}
                      </ul>
                    </div>
                  )
                })}
                {ungrouped.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 px-5 py-2.5 bg-slate-50/70">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">Unassigned</span>
                    </div>
                    <ul className="divide-y divide-slate-50">
                      {ungrouped.map((lesson, index) => renderLessonRow(lesson, index))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* CTA */}
          <div className="mt-6 text-center">
            {user ? (
              <>
                <p className="text-slate-400 text-sm mb-3">
                  {isOwner ? 'Manage this program' : 'Use this program with your students'}
                </p>
                <PublicProgramActions programId={program.id} isOwner={isOwner} shareToken={share_token} />
              </>
            ) : (
              <>
                <p className="text-slate-400 text-sm mb-3">Want to use this program with your students?</p>
                <Link
                  href={`/signup?redirect=/programs/share/${share_token}`}
                  className="inline-flex items-center gap-2 bg-violet-600 hover:bg-violet-700 text-white font-semibold px-6 py-3 rounded-xl text-sm transition-colors"
                >
                  Sign up free
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
