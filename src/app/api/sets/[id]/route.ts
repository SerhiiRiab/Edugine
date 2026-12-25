import { NextResponse } from 'next/server'
import { deleteSetFromApi, exportSet, updateSetFromJson } from '@/lib/lesson-import/server'
import { authenticate, fail, readJsonBody } from '@/lib/lesson-import/http'

// GET /api/sets/<id> — one activity (content set; the "id" of an activity in
// GET /api/lessons/<id>) in the import format, plus the lessons that use it.
// PUT /api/sets/<id> — replace its title and items IN PLACE (one
// transaction, 101): every lesson that uses it gets the change, no copies.
// DELETE /api/sets/<id> — delete an activity no lesson uses any more
// (?dry_run=true checks only).
// Admin key only; the key owner's own activities only. docs/lesson-import.md
export const dynamic = 'force-dynamic'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const auth = await authenticate(request)
  if (!auth.owner) return auth.response
  if (!UUID_RE.test(id)) return fail(404, 'Activity not found in this account.')
  const { status, body } = await exportSet(auth.owner, id)
  return NextResponse.json(body, { status })
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const auth = await authenticate(request)
  if (!auth.owner) return auth.response
  if (!UUID_RE.test(id)) return fail(404, 'Activity not found in this account.')
  const read = await readJsonBody(request)
  if ('response' in read) return read.response
  const { status, body } = await updateSetFromJson(auth.owner, id, read.body, read.dryRun)
  return NextResponse.json(body, { status })
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const auth = await authenticate(request)
  if (!auth.owner) return auth.response
  if (!UUID_RE.test(id)) return fail(404, 'Activity not found in this account.')
  const dryRun = new URL(request.url).searchParams.get('dry_run') === 'true'
  const { status, body } = await deleteSetFromApi(auth.owner, id, dryRun)
  return NextResponse.json(body, { status })
}
