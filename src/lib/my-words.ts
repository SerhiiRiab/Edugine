import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { isPhrase, readVocabulary } from '@/lib/lesson-vocabulary'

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
  /** A useful phrase (155: student_words.kind, else the lesson's entry). */
  phrase?: boolean
}

/** Words still being learned first, then known ones; newest first in each. [] before 112. */
export async function loadMyWords(studentId: string): Promise<MyWord[]> {
  const supabase = await createClient()
  const read = (cols: string) => supabase
    .from('student_words')
    .select(cols)
    .eq('student_id', studentId)
    .order('created_at', { ascending: false })
    .limit(2000)
  const base = 'id, word, meaning, example, translations, known, created_at, lesson_id'
  let res = await read(`${base}, kind`)
  if (res.error) res = await read(base) // before 155
  const { data, error } = res as unknown as { data: Record<string, unknown>[] | null; error: unknown }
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
    kind: (r.kind as string | null | undefined) ?? null,
  }))
  const { audio, phrases } = await lessonWordInfo([...new Set(rows.map(r => r.lessonId).filter((x): x is string => !!x))])
  const withAudio = rows.map(({ lessonId, kind, ...r }): MyWord => {
    const key = lessonId ? `${lessonId}:${r.word.toLowerCase()}` : ''
    const url = key ? audio.get(key) : undefined
    const phrase = kind === 'phrase' || (key !== '' && phrases.has(key))
    return { ...r, ...(url ? { audioUrl: url } : {}), ...(phrase ? { phrase: true } : {}) }
  })
  return [...withAudio.filter(r => !r.known), ...withAudio.filter(r => r.known)]
}

/** Recordings (`lessonId:word` → url) and phrases of lesson words. Lessons
 *  are the tutors' (private), so read with the service role, only these ids
 *  and only their vocabulary. */
async function lessonWordInfo(lessonIds: string[]): Promise<{ audio: Map<string, string>; phrases: Set<string> }> {
  const audio = new Map<string, string>()
  const phrases = new Set<string>()
  if (!lessonIds.length) return { audio, phrases }
  const { data } = await createAdminClient().from('lessons').select('id, vocabulary').in('id', lessonIds.slice(0, 500))
  for (const l of data ?? []) {
    for (const w of readVocabulary(l.vocabulary)) {
      const key = `${l.id}:${w.word.toLowerCase()}`
      if (w.audio_url) audio.set(key, w.audio_url)
      if (isPhrase(w)) phrases.add(key)
    }
  }
  return { audio, phrases }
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
