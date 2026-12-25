import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { canManageApiKeys, type Role } from '@/lib/auth/roles'
import { clipItemIndexes } from '@/lib/mechanics/listen-quiz/core'
import { LESSON_AUDIO_BUCKET, checkAudioBytes, driveDownloadUrl, readAudioRequest, type AudioKind } from '@/lib/lesson-audio'

// PUT /api/lessons/<id>/audio (admin key): the recording of one Listen & Type
// item — base64, or a Google Drive file the server downloads (shared
// «Anyone with the link»), or clear. Stored in lesson-audio under the owner's
// folder; item.data.audio_url is set in place (every lesson using the set
// gets it, `used_in`). Works on student tests too: a recording never changes
// the answer.

type Owner = { id: string; role: Role }
type Result = { status: 200 | 400 | 403 | 404 | 500 | 502; body: Record<string, unknown> }

const AUDIO_MECHANICS = new Set(['listen_type', 'listen_quiz', 'listen_choose', 'listen_match'])
const fail = (status: Result['status'], message: string): Result => ({ status, body: { ok: false, errors: [{ message }] } })

async function fromDrive(id: string): Promise<{ bytes: Uint8Array; kind: AudioKind } | { error: string }> {
  try {
    const res = await fetch(driveDownloadUrl(id), { redirect: 'follow', signal: AbortSignal.timeout(15000) })
    if (!res.ok) return { error: `Google Drive answered ${res.status}: is the file shared «Anyone with the link»?` }
    const declared = Number(res.headers.get('content-length') ?? 0)
    if (declared > 3 * 1024 * 1024) return { error: `The file is ${(declared / 1048576).toFixed(1)} MB; the maximum is 3 MB.` }
    const bytes = new Uint8Array(await res.arrayBuffer())
    const check = checkAudioBytes(bytes)
    return check.ok ? { bytes, kind: check.kind } : { error: check.error }
  } catch {
    return { error: 'Could not download the file from Google Drive.' }
  }
}

export async function setItemAudio(owner: Owner, lessonId: string, body: unknown, dryRun: boolean): Promise<Result> {
  if (!canManageApiKeys(owner.role)) return fail(403, 'Admins only.')
  const req = readAudioRequest(body)
  if (!req.ok) return fail(400, req.error)
  const admin = createAdminClient()
  const { data: lesson } = await admin
    .from('lessons')
    .select('id, owner_id, lesson_activities(content_set_id, mechanic_id)')
    .eq('id', lessonId)
    .maybeSingle()
  if (!lesson || lesson.owner_id !== owner.id) return fail(404, 'Lesson not found in this account.')
  const act = ((lesson.lesson_activities ?? []) as { content_set_id: string; mechanic_id: string }[]).find(a => a.content_set_id === req.activity)
  if (!act) return fail(400, `${req.activity} is not an activity of this lesson.`)
  if (!AUDIO_MECHANICS.has(act.mechanic_id)) return fail(400, `Recordings are only for ${[...AUDIO_MECHANICS].join(', ')}.`)

  const { data: items } = await admin.from('content_items').select('id, position, data').eq('set_id', act.content_set_id).order('position')
  const item = (items ?? [])[req.item - 1] as { id: string; data: Record<string, unknown> } | undefined
  if (!item) return fail(400, `The activity has ${(items ?? []).length} items; there is no item ${req.item}.`)
  const { data: rows } = await admin.from('lesson_activities').select('lessons(title)').eq('content_set_id', act.content_set_id)
  const usedIn = (rows ?? []).map(r => (r.lessons as unknown as { title: string } | null)?.title ?? '').filter(Boolean)
  const phrase = String(item.data.text ?? item.data.script ?? item.data.question ?? '').slice(0, 200)
  // Listening Quiz: one recording for the whole clip — every question of it gets the URL.
  const all = (items ?? []) as { id: string; data: Record<string, unknown> }[]
  const targets = act.mechanic_id === 'listen_quiz'
    ? clipItemIndexes(all.map(i => ({ script: typeof i.data.script === 'string' ? i.data.script : undefined })), req.item - 1).map(n => all[n])
    : [item]

  if ('clear' in req.source) {
    if (dryRun) return { status: 200, body: { ok: true, dry_run: true, item: req.item, phrase, clear: true, used_in: usedIn } }
    for (const t of targets) {
      const { audio_url: _gone, ...rest } = t.data
      void _gone
      const { error } = await admin.from('content_items').update({ data: rest }).eq('id', t.id)
      if (error) return fail(500, 'Could not save.')
    }
    return { status: 200, body: { ok: true, item: req.item, phrase, cleared: true, items_set: targets.length, used_in: usedIn } }
  }

  // Dry run checks the request only; a Drive file is downloaded just once.
  if (dryRun && 'drive' in req.source) {
    return { status: 200, body: { ok: true, dry_run: true, item: req.item, phrase, source: 'drive', used_in: usedIn } }
  }
  const file = 'drive' in req.source ? await fromDrive(req.source.drive) : req.source
  if ('error' in file) return fail(502, file.error)
  const summary = { item: req.item, phrase, items_set: targets.length, kb: Math.round(file.bytes.length / 1024), type: file.kind.contentType, used_in: usedIn }
  if (dryRun) return { status: 200, body: { ok: true, dry_run: true, ...summary } }

  const bucket = admin.storage.from(LESSON_AUDIO_BUCKET)
  const path = `${owner.id}/${crypto.randomUUID()}.${file.kind.ext}`
  const { error: upErr } = await bucket.upload(path, file.bytes, { contentType: file.kind.contentType, cacheControl: '31536000' })
  if (upErr) return fail(500, `Upload failed: ${upErr.message}`)
  const url = bucket.getPublicUrl(path).data.publicUrl
  for (const t of targets) {
    const { error } = await admin.from('content_items').update({ data: { ...t.data, audio_url: url } }).eq('id', t.id)
    if (error) return fail(500, 'The recording was uploaded but could not be saved.')
  }
  return { status: 200, body: { ok: true, url, ...summary } }
}
