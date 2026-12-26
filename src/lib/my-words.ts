import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { readVocabulary } from '@/lib/lesson-vocabulary'

// «Мій словник» (112): the student's own words, read with their client (RLS).

export interface MyWord {
  id: string
  word: string
  meaning: string
  example: string
  translations: Record<string, string>
  known: boolean
  createdAt: string
  /** The recording from the lesson the word came from (lessons.vocabulary), if any. */
  audioUrl?: string
}

/** Words still being learned first, then known ones; newest first in each. [] before 112. */
export async function loadMyWords(studentId: string): Promise<MyWord[]> {
  const { data, error } = await (await createClient())
    .from('student_words')
    .select('id, word, meaning, example, translations, known, created_at, lesson_id')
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
    lessonId: (r.lesson_id as string | null) ?? null,
  }))
  const audio = await lessonWordAudio([...new Set(rows.map(r => r.lessonId).filter((x): x is string => !!x))])
  const withAudio = rows.map(({ lessonId, ...r }) => {
    const url = lessonId ? audio.get(`${lessonId}:${r.word.toLowerCase()}`) : undefined
    return url ? { ...r, audioUrl: url } : r
  })
  return [...withAudio.filter(r => !r.known), ...withAudio.filter(r => r.known)]
}

/** Recordings of lesson words, `lessonId:word` → url. Lessons are the
 *  tutors' (private), so read with the service role, only these ids and only
 *  their vocabulary. */
async function lessonWordAudio(lessonIds: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  if (!lessonIds.length) return out
  const { data } = await createAdminClient().from('lessons').select('id, vocabulary').in('id', lessonIds.slice(0, 500))
  for (const l of data ?? []) {
    for (const w of readVocabulary(l.vocabulary)) if (w.audio_url) out.set(`${l.id}:${w.word.toLowerCase()}`, w.audio_url)
  }
  return out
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
