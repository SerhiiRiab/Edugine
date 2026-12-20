import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { setLessonImage } from '@/lib/lesson-import/server'
import { authenticate, fail, readJsonBody } from '@/lib/lesson-import/http'

// PUT /api/lessons/<id>/image — a cover or a simulation scene image as base64
// WebP / JPEG. Admin key only; own lessons; "dry_run": true writes nothing.
// docs/lesson-import.md «Images»
export const dynamic = 'force-dynamic'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const auth = await authenticate(request)
  if (!auth.owner) return auth.response
  if (!UUID_RE.test(id)) return fail(404, 'Lesson not found in this account.')
  const read = await readJsonBody(request)
  if ('response' in read) return read.response
  const { status, body } = await setLessonImage(auth.owner, id, read.body, read.dryRun)
  if (status === 200 && !('dry_run' in body)) {
    revalidatePath('/tutor/lessons')
    revalidatePath(`/tutor/lessons/${id}/edit`)
    revalidatePath('/lessons/[slug]', 'page')
  }
  return NextResponse.json(body, { status })
}
