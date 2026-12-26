import { NextResponse } from 'next/server'
import { exportProgram, updateProgramFromJson } from '@/lib/lesson-import/program-server'
import { authenticate, fail, readJsonBody } from '@/lib/lesson-import/http'

// GET /api/programs/<id> — the program: modules in order with their lessons,
// then lessons in no module.
// PUT /api/programs/<id> — title / description / visibility and, when given,
// the whole structure (modules with an id kept, without = new, left out =
// deleted; lessons not listed leave the program). Parts left out are kept.
// Admin key only; the key owner's own programs. docs/lesson-import.md
export const dynamic = 'force-dynamic'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const auth = await authenticate(request)
  if (!auth.owner) return auth.response
  if (!UUID_RE.test(id)) return fail(404, 'Program not found in this account.')
  const { status, body } = await exportProgram(auth.owner, id.toLowerCase())
  return NextResponse.json(body, { status })
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const auth = await authenticate(request)
  if (!auth.owner) return auth.response
  if (!UUID_RE.test(id)) return fail(404, 'Program not found in this account.')
  const read = await readJsonBody(request)
  if ('response' in read) return read.response
  const { status, body } = await updateProgramFromJson(auth.owner, id.toLowerCase(), read.body, read.dryRun)
  return NextResponse.json(body, { status })
}
