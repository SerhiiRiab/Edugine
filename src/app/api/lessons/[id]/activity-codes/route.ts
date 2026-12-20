import { NextResponse } from 'next/server'
import { updateActivityCodes } from '@/lib/lesson-import/server'
import { authenticate, fail, readJsonBody } from '@/lib/lesson-import/http'

// PUT /api/lessons/<id>/activity-codes — the map codes of a lesson's
// activities (set_map_codes, 127; plan stage 8). Admin key only; own
// lessons only; all or nothing; "dry_run": true writes nothing.
// docs/lesson-import.md «Activity map codes»
export const dynamic = 'force-dynamic'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const auth = await authenticate(request)
  if (!auth.owner) return auth.response
  if (!UUID_RE.test(id)) return fail(404, 'Lesson not found in this account.')
  const read = await readJsonBody(request)
  if ('response' in read) return read.response
  const { status, body } = await updateActivityCodes(auth.owner, id, read.body, read.dryRun)
  return NextResponse.json(body, { status })
}
