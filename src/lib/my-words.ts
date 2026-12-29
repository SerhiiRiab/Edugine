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
  /** Training (160): reviews in a row done right (0–5) and the next review; absent before 160. */
  step?: number
  dueAt?: string | null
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
  let res = await read(`${base}, kind, review_step, due_at`)
  if (res.error) res = await read(`${base}, kind`) // before 160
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
    ...(r.review_step !== undefined ? { step: Number(r.review_step) || 0, dueAt: (r.due_at as string | null) ?? null } : {}),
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

/**
 * Words due for training today (160): still being learned, due_at passed,
 * oldest first, at most `limit`. With the lesson recordings. null before 160.
 */
export async function loadDueWords(studentId: string, limit: number): Promise<{ words: (MyWord & { step: number })[]; due: number } | null> {
  const supabase = await createClient()
  const nowIso = new Date().toISOString()
  const { data, error, count } = await supabase
    .from('student_words')
    .select('id, word, meaning, example, translations, known, created_at, lesson_id, review_step', { count: 'exact' })
    .eq('student_id', studentId)
    .eq('known', false)
    .lte('due_at', nowIso)
    .order('due_at', { ascending: true })
    .limit(limit)
  if (error) return null
  const rows = (data ?? []) as Record<string, unknown>[]
  const { audio } = await lessonWordInfo([...new Set(rows.map(r => r.lesson_id as string | null).filter((x): x is string => !!x))])
  const words = rows.map(r => {
    const url = r.lesson_id ? audio.get(`${r.lesson_id}:${(r.word as string).toLowerCase()}`) : undefined
    return {
      id: r.id as string,
      word: r.word as string,
      meaning: (r.meaning as string) ?? '',
      example: (r.example as string) ?? '',
      translations: (r.translations ?? {}) as Record<string, string>,
      known: false,
      createdAt: r.created_at as string,
      step: Number(r.review_step) || 0,
      ...(url ? { audioUrl: url } : {}),
    }
  })
  return { words, due: count ?? words.length }
}

/** How many words are due today; null before 160. */
export async function countDueWords(studentId: string): Promise<number | null> {
  const { count, error } = await (await createClient())
    .from('student_words')
    .select('id', { count: 'exact', head: true })
    .eq('student_id', studentId)
    .eq('known', false)
    .lte('due_at', new Date().toISOString())
  return error ? null : (count ?? 0)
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
