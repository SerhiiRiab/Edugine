'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { createClient } from '@/lib/supabase/server'
import { isPhrase, validateVocabulary, VOCAB_UI_LANG, type VocabEntry } from '@/lib/lesson-vocabulary'

// «Мій словник» (112, stage 9a): the student's own word list. Students only,
// own rows only (RLS too). Words come from a lesson's vocabulary (the live
// lesson's «＋ У мій словник») or are typed by the student.

const MAX_MY_WORDS = 2000
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Fail = { ok: false; error: string }

async function student() {
  const me = await getCurrentProfile()
  if (!me || me.role !== 'student') return null
  return me
}

/** Of these words, the ones already in my list (lowercase). */
export async function myWordsAmong(words: string[]): Promise<string[]> {
  const me = await student()
  if (!me || !Array.isArray(words) || words.length === 0) return []
  const wanted = new Set(words.slice(0, 40).map(w => String(w).trim().toLowerCase()))
  const { data } = await (await createClient()).from('student_words').select('word').eq('student_id', me.user.id)
  return (data ?? []).map(r => (r.word as string).toLowerCase()).filter(w => wanted.has(w))
}

/**
 * Add words from a lesson (1–40, the lesson-vocabulary format). Words already
 * in the list are skipped. Returns every one of them that is now in the list.
 */
export async function addLessonWords(entries: unknown, lessonId: string | null): Promise<{ ok: true; saved: string[] } | Fail> {
  const me = await student()
  if (!me) return { ok: false, error: 'Щоб зберігати слова, увійдіть у свій кабінет.' }
  const v = validateVocabulary(entries)
  if (v.errors.length || v.entries.length === 0) return { ok: false, error: 'Не вдалося додати слово.' }
  const supabase = await createClient()
  const { data: have } = await supabase.from('student_words').select('word').eq('student_id', me.user.id)
  const existing = new Set((have ?? []).map(r => (r.word as string).toLowerCase()))
  const fresh = new Map<string, VocabEntry>()
  for (const e of v.entries) if (!existing.has(e.word.toLowerCase())) fresh.set(e.word.toLowerCase(), e)
  if (existing.size + fresh.size > MAX_MY_WORDS) return { ok: false, error: `У словнику може бути до ${MAX_MY_WORDS} слів.` }
  if (fresh.size) {
    const rows = [...fresh.values()].map(e => ({
      student_id: me.user.id,
      word: e.word,
      meaning: e.meaning,
      example: e.example ?? '',
      translations: e.translations ?? {},
      lesson_id: lessonId && UUID_RE.test(lessonId) ? lessonId : null,
      ...(isPhrase(e) ? { kind: 'phrase' } : {}),
    }))
    let { error } = await supabase.from('student_words').insert(rows)
    // 42703: before 155 there is no `kind` column — save without it (the
    // lesson still tells it apart while the word keeps its lesson_id).
    if (error?.code === '42703' || (error && /kind/.test(error.message ?? ''))) {
      ({ error } = await supabase.from('student_words').insert(rows.map(({ kind: _k, ...r }: Record<string, unknown>) => r)))
    }
    // 23505: added a moment ago in another tab — it is in the list anyway.
    if (error && error.code !== '23505') return { ok: false, error: 'Не вдалося зберегти. Спробуйте ще раз.' }
  }
  revalidatePath('/student/words')
  return { ok: true, saved: v.entries.map(e => e.word.toLowerCase()) }
}

/** A word the student types: word + translation or explanation, optional example. */
export async function addOwnWord(input: { word: string; translation: string; example?: string }): Promise<{ ok: true } | Fail> {
  const me = await student()
  if (!me) return { ok: false, error: 'Щоб зберігати слова, увійдіть у свій кабінет.' }
  const word = String(input?.word ?? '').replace(/\s+/g, ' ').trim()
  const translation = String(input?.translation ?? '').replace(/\s+/g, ' ').trim()
  const example = String(input?.example ?? '').replace(/\s+/g, ' ').trim()
  if (!word || !translation) return { ok: false, error: 'Напишіть слово і переклад чи пояснення.' }
  if (word.length > 80 || translation.length > 200 || example.length > 300) return { ok: false, error: 'Задовгий текст.' }
  const supabase = await createClient()
  const { count } = await supabase.from('student_words').select('id', { count: 'exact', head: true }).eq('student_id', me.user.id)
  if ((count ?? 0) >= MAX_MY_WORDS) return { ok: false, error: `У словнику може бути до ${MAX_MY_WORDS} слів.` }
  const { error } = await supabase.from('student_words').insert({
    student_id: me.user.id, word, example, translations: { [VOCAB_UI_LANG]: translation },
  })
  if (error?.code === '23505') return { ok: false, error: `«${word}» уже є у вашому словнику.` }
  if (error) return { ok: false, error: 'Не вдалося зберегти. Спробуйте ще раз.' }
  revalidatePath('/student/words')
  return { ok: true }
}

export async function setWordKnown(id: string, known: boolean): Promise<{ ok: boolean }> {
  const me = await student()
  if (!me || !UUID_RE.test(id)) return { ok: false }
  const supabase = await createClient()
  const now = new Date().toISOString()
  const patch = { known: !!known, updated_at: now }
  // «Ще вчу» again: training starts over today (160). Before 160, just known.
  let { error } = await supabase.from('student_words')
    .update(known ? patch : { ...patch, review_step: 0, due_at: now }).eq('id', id).eq('student_id', me.user.id)
  if (error && !known) ({ error } = await supabase.from('student_words').update(patch).eq('id', id).eq('student_id', me.user.id))
  revalidatePath('/student/words')
  return { ok: !error }
}

export async function deleteMyWord(id: string): Promise<{ ok: boolean }> {
  const me = await student()
  if (!me || !UUID_RE.test(id)) return { ok: false }
  const { error } = await (await createClient()).from('student_words').delete().eq('id', id).eq('student_id', me.user.id)
  revalidatePath('/student/words')
  return { ok: !error }
}
