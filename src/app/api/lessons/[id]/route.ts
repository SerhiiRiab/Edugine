import { NextResponse } from 'next/server'
import { exportLesson, updateLessonFromJson } from '@/lib/lesson-import/server'
import { authenticate, fail, readJsonBody, siteBase } from '@/lib/lesson-import/http'

// GET /api/lessons/<id> — the lesson in the import format, with activity ids.
// PUT /api/lessons/<id> — replace it from that format (one transaction, 096).
// Admin key only; the key owner's own lessons only. docs/lesson-import.md
export const dynamic = 'force-dynamic'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const auth = await authenticate(request)
  if (!auth.owner) return auth.response
  if (!UUID_RE.test(id)) return fail(404, 'Lesson not found in this account.')
  const { status, body } = await exportLesson(auth.owner, id)
  return NextResponse.json(body, { status })
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const auth = await authenticate(request)
  if (!auth.owner) return auth.response
  if (!UUID_RE.test(id)) return fail(404, 'Lesson not found in this account.')
  const read = await readJsonBody(request)
  if ('response' in read) return read.response

  const { status, body } = await updateLessonFromJson(auth.owner, id, read.body, read.dryRun)
  if (body.ok && 'edit_path' in body) {
    return NextResponse.json({ ...body, edit_url: `${siteBase(request)}${body.edit_path}` }, { status })
  }
  return NextResponse.json(body, { status })
}
