'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { createClient } from '@/lib/supabase/server'
import { nextReview } from '@/lib/word-training'

// Word training (160, stage 9b): one answer to one of the student's own
// words moves it along 1, 3, 7, 14, 30 days. Students only, own rows (RLS).

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function reviewWord(id: string, correct: boolean): Promise<{ ok: true; known: boolean; days: number } | { ok: false }> {
  const me = await getCurrentProfile()
  if (!me || me.role !== 'student' || !UUID_RE.test(String(id))) return { ok: false }
  const supabase = await createClient()
  const { data: row, error: readError } = await supabase
    .from('student_words')
    .select('review_step, reviews, lapses, known, due_at')
    .eq('id', id).eq('student_id', me.user.id)
    .maybeSingle()
  if (readError || !row || row.known) return { ok: false }
  const now = new Date()
  // Only a word that is due moves on: a second tab or a double click
  // doesn't skip a step.
  if (new Date(row.due_at as string).getTime() > now.getTime()) return { ok: false }
  const next = nextReview(Number(row.review_step) || 0, !!correct, now)
  const { error } = await supabase.from('student_words').update({
    review_step: next.step,
    due_at: next.dueAt.toISOString(),
    known: next.known,
    reviewed_at: now.toISOString(),
    reviews: (Number(row.reviews) || 0) + 1,
    lapses: (Number(row.lapses) || 0) + (correct ? 0 : 1),
    updated_at: now.toISOString(),
  }).eq('id', id).eq('student_id', me.user.id)
  if (error) return { ok: false }
  revalidatePath('/student/words')
  revalidatePath('/student')
  return { ok: true, known: next.known, days: Math.round((next.dueAt.getTime() - now.getTime()) / 86400000) }
}
