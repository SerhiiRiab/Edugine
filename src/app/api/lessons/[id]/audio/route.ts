import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { setItemAudio, setWordAudio } from '@/lib/lesson-import/audio-server'
import { authenticate, fail, readJsonBody } from '@/lib/lesson-import/http'

// PUT /api/lessons/<id>/audio — the recording of one Listen & Type item:
// { activity, item, audio (base64) | drive (link or id) | clear: true },
// or a lesson word's recording: { word, audio | drive | clear }.
// Admin key only; own lessons; "dry_run": true writes nothing.
// docs/lesson-import.md «Recordings»
export const dynamic = 'force-dynamic'
export const maxDuration = 30

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const auth = await authenticate(request)
  if (!auth.owner) return auth.response
  if (!UUID_RE.test(id)) return fail(404, 'Lesson not found in this account.')
  const read = await readJsonBody(request)
  if ('response' in read) return read.response
  const isWord = typeof (read.body as { word?: unknown } | null)?.word === 'string'
  const { status, body } = await (isWord ? setWordAudio : setItemAudio)(auth.owner, id, read.body, read.dryRun)
  if (status === 200 && !('dry_run' in body)) {
    revalidatePath(`/tutor/lessons/${id}/edit`)
    revalidatePath('/lessons/[slug]', 'page')
  }
  return NextResponse.json(body, { status })
}
