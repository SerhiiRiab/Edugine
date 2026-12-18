import 'server-only'
import { createClient } from '@/lib/supabase/server'

// «Мій словник» (112): the student's own words, read with their client (RLS).

export interface MyWord {
  id: string
  word: string
  meaning: string
  example: string
  translations: Record<string, string>
  known: boolean
  createdAt: string
}

/** Words still being learned first, then known ones; newest first in each. [] before 112. */
export async function loadMyWords(studentId: string): Promise<MyWord[]> {
  const { data, error } = await (await createClient())
    .from('student_words')
    .select('id, word, meaning, example, translations, known, created_at')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false })
    .limit(2000)
  if (error) return []
  const rows = (data ?? []).map(r => ({
    id: r.id as string,
    word: r.word as string,
    meaning: (r.meaning as string) ?? '',
    example: (r.example as string) ?? '',
    translations: (r.translations ?? {}) as Record<string, string>,
    known: !!r.known,
    createdAt: r.created_at as string,
  }))
  return [...rows.filter(r => !r.known), ...rows.filter(r => r.known)]
}

/** For the /student card: how many words, how many known. null before 112. */
export async function countMyWords(studentId: string): Promise<{ total: number; known: number } | null> {
  const supabase = await createClient()
  const [all, known] = await Promise.all([
    supabase.from('student_words').select('id', { count: 'exact', head: true }).eq('student_id', studentId),
    supabase.from('student_words').select('id', { count: 'exact', head: true }).eq('student_id', studentId).eq('known', true),
  ])
  if (all.error) return null
  return { total: all.count ?? 0, known: known.count ?? 0 }
}
