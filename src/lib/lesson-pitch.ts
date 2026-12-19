// A lesson's short pitch for students (123): what happens in the lesson and
// what you can do after it, 1–2 sentences, by language code like the
// vocabulary's translations ({ "uk": "…" }). Pure, tested.

export const PITCH_MAX = 300
export const PITCH_UI_LANG = 'uk'

export type Pitch = Record<string, string>

/** Validate an API value. null / {} = clear; errors are English (staff API). */
export function validatePitch(input: unknown): { pitch?: Pitch; errors: string[] } {
  if (input === null) return { pitch: {}, errors: [] }
  if (typeof input !== 'object' || Array.isArray(input)) {
    return { errors: ['"student_pitch" must be an object by language code, e.g. { "uk": "…" }.'] }
  }
  const errors: string[] = []
  const pitch: Pitch = {}
  const entries = Object.entries(input as Record<string, unknown>)
  if (entries.length > 10) errors.push('"student_pitch": at most 10 languages.')
  for (const [lang, v] of entries) {
    if (!/^[a-z]{2}$/.test(lang)) { errors.push(`"student_pitch": "${lang}" is not a language code like "uk".`); continue }
    const text = typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : ''
    if (!text) continue
    if (text.length > PITCH_MAX) errors.push(`"student_pitch.${lang}": at most ${PITCH_MAX} characters (now ${text.length}).`)
    else pitch[lang] = text
  }
  return errors.length ? { errors } : { pitch, errors: [] }
}

export function readPitch(raw: unknown): Pitch {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: Pitch = {}
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) if (typeof v === 'string' && v.trim()) out[k] = v.trim()
  return out
}

// SEO / teacher sentences in the old descriptions: not for students.
const TEACHER_SENTENCE = /^(a practical|ideal for|perfect for|great for|suitable for|this lesson is (ideal|perfect|great))/i

/**
 * What the student reads about a lesson: the pitch in their language, else
 * the lesson's description without the SEO / teacher sentences, cut at a
 * sentence end near `max` characters.
 */
export function studentBlurb(pitch: unknown, description: string | null | undefined, lang = PITCH_UI_LANG, max = 260): string | null {
  const p = readPitch(pitch)[lang]
  if (p) return p
  const text = (description ?? '').trim()
  if (!text) return null
  const sentences = text.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) ?? [text]
  let out = ''
  for (const raw of sentences) {
    const s = raw.trim()
    if (!s || TEACHER_SENTENCE.test(s)) continue
    if (out && out.length + 1 + s.length > max) break
    out = out ? `${out} ${s}` : s
  }
  if (!out) return null
  return out.length > max + 40 ? `${out.slice(0, max).replace(/\s+\S*$/, '')}…` : out
}
