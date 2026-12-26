// Recordings for listening exercises (Listen & Type; later Listen & Choose,
// Listening Quiz). Public bucket `lesson-audio` (138), files never
// overwritten: {owner uuid}/{file uuid}.mp3 | .m4a. Pure: shared by the
// editor, the import validation, the API and the players.

export const LESSON_AUDIO_BUCKET = 'lesson-audio'
/** Editor upload and the bucket limit. A 10-second phrase at 64–128 kbps is
 *  80–160 KB; a 90-second dialogue ~1.4 MB. */
export const LESSON_AUDIO_MAX_BYTES = 3 * 1024 * 1024
export const LESSON_AUDIO_ACCEPT = 'audio/mpeg,audio/mp4,audio/x-m4a,.mp3,.m4a'

const BUCKET_PREFIX =
  `${(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, '')}/storage/v1/object/public/${LESSON_AUDIO_BUCKET}/`

const OBJECT_PATH_RE = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(mp3|m4a)$/i

/** Only our own bucket counts: an author can write any string into an item,
 *  and students' browsers would fetch it. Anything else = no recording. */
export function isLessonAudioUrl(url: unknown): url is string {
  return typeof url === 'string'
    && url.startsWith(BUCKET_PREFIX)
    && OBJECT_PATH_RE.test(url.slice(BUCKET_PREFIX.length))
}

export type AudioKind = { ext: 'mp3' | 'm4a'; contentType: 'audio/mpeg' | 'audio/mp4' }

/** MP3 (an ID3 tag or an MPEG frame sync) or M4A (ISO "ftyp" box). */
export function sniffAudio(bytes: Uint8Array): AudioKind | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to))
  if (bytes.length > 3 && ascii(0, 3) === 'ID3') return { ext: 'mp3', contentType: 'audio/mpeg' }
  if (bytes.length > 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) return { ext: 'mp3', contentType: 'audio/mpeg' }
  if (bytes.length > 12 && ascii(4, 8) === 'ftyp') return { ext: 'm4a', contentType: 'audio/mp4' }
  return null
}

/** A Google Drive file id, from a bare id or a share link
 *  (…/file/d/<id>/view, …open?id=<id>, …uc?id=<id>). */
export function driveFileId(input: string): string | null {
  const s = input.trim()
  const m = s.match(/\/d\/([A-Za-z0-9_-]{20,100})/) ?? s.match(/[?&]id=([A-Za-z0-9_-]{20,100})/)
  if (m) return m[1]
  return /^[A-Za-z0-9_-]{20,100}$/.test(s) ? s : null
}

/** Where the server downloads a Drive file shared «Anyone with the link». */
export function driveDownloadUrl(id: string): string {
  return `https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download`
}

// ── PUT /api/lessons/<id>/audio ─────────────────────────────────────────────

/** base64 in a 512 KB JSON body. Bigger files: from Google Drive. */
export const AUDIO_API_MAX_BASE64_BYTES = 380 * 1024

export type AudioRequest =
  | { ok: true; activity: string; item: number; source: { bytes: Uint8Array; kind: AudioKind } | { drive: string } | { clear: true } }
  | { ok: false; error: string }

/** { activity: <set id>, item: <1-based>, audio: base64 | drive: id-or-link | clear: true } */
export function readAudioRequest(body: unknown): AudioRequest {
  const b = (body ?? {}) as { activity?: unknown; item?: unknown }
  if (typeof b.activity !== 'string' || !b.activity) return { ok: false, error: '"activity" must be the activity id (from GET /api/lessons/<id>).' }
  if (typeof b.item !== 'number' || !Number.isInteger(b.item) || b.item < 1 || b.item > 300) return { ok: false, error: '"item" must be the item number, from 1.' }
  const src = readAudioSource(body)
  return src.ok ? { ok: true, activity: b.activity, item: b.item, source: src.source } : src
}

/** The recording part of a request: exactly one of `audio` (base64), `drive` or `clear`. */
export function readAudioSource(body: unknown):
  | { ok: true; source: { clear: true } | { drive: string } | { bytes: Uint8Array; kind: AudioKind } }
  | { ok: false; error: string } {
  const b = (body ?? {}) as { audio?: unknown; drive?: unknown; clear?: unknown }
  const given = [b.audio !== undefined, b.drive !== undefined, b.clear === true].filter(Boolean).length
  if (given !== 1) return { ok: false, error: 'Send exactly one of "audio" (base64 MP3 / M4A), "drive" (a Google Drive file link or id) or "clear": true.' }
  if (b.clear === true) return { ok: true, source: { clear: true } }
  if (b.drive !== undefined) {
    const id = typeof b.drive === 'string' ? driveFileId(b.drive) : null
    if (!id) return { ok: false, error: '"drive" is not a Google Drive file link or id.' }
    return { ok: true, source: { drive: id } }
  }
  if (typeof b.audio !== 'string' || !b.audio) return { ok: false, error: '"audio" must be the recording as base64.' }
  const raw = b.audio.replace(/^data:audio\/[a-z0-9.+-]+;base64,/, '')
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(raw)) return { ok: false, error: '"audio" is not valid base64.' }
  const bytes = Uint8Array.from(Buffer.from(raw, 'base64'))
  if (bytes.length > AUDIO_API_MAX_BASE64_BYTES) return { ok: false, error: `The recording is ${Math.round(bytes.length / 1024)} KB; base64 takes at most ${AUDIO_API_MAX_BASE64_BYTES / 1024} KB. Use "drive" for bigger files.` }
  const kind = sniffAudio(bytes)
  if (!kind) return { ok: false, error: 'Only MP3 or M4A recordings are accepted.' }
  return { ok: true, source: { bytes, kind } }
}

/** Checks a downloaded file (Drive): size and type. */
export function checkAudioBytes(bytes: Uint8Array): { ok: true; kind: AudioKind } | { ok: false; error: string } {
  if (bytes.length === 0) return { ok: false, error: 'The file is empty.' }
  if (bytes.length > LESSON_AUDIO_MAX_BYTES) return { ok: false, error: `The file is ${(bytes.length / 1048576).toFixed(1)} MB; the maximum is 3 MB.` }
  const kind = sniffAudio(bytes)
  if (!kind) {
    const head = String.fromCharCode(...bytes.slice(0, 200)).toLowerCase()
    return head.includes('<html') || head.includes('<!doctype')
      ? { ok: false, error: 'Google Drive returned a web page, not the file: share it «Anyone with the link» (Viewer).' }
      : { ok: false, error: 'Only MP3 or M4A recordings are accepted.' }
  }
  return { ok: true, kind }
}
