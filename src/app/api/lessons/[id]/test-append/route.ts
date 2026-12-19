import { NextResponse } from 'next/server'
import { appendToStudentTest } from '@/lib/lesson-import/server'
import { authenticate, fail, readJsonBody } from '@/lib/lesson-import/http'

// POST /api/lessons/<id>/test-append — add lines to activities of a student
// test and / or new activities at its end; nothing already there changes
// (append_student_test, 120). Admin key only; own lessons only.
// docs/lesson-import.md «Student tests: append only»
export const dynamic = 'force-dynamic'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const auth = await authenticate(request)
  if (!auth.owner) return auth.response
  if (!UUID_RE.test(id)) return fail(404, 'Lesson not found in this account.')
  const read = await readJsonBody(request)
  if ('response' in read) return read.response
  const { status, body } = await appendToStudentTest(auth.owner, id, read.body, read.dryRun)
  return NextResponse.json(body, { status })
}
