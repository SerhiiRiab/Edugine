import { NextResponse } from 'next/server'
import { createProgramFromJson, listPrograms } from '@/lib/lesson-import/program-server'
import { authenticate, readJsonBody } from '@/lib/lesson-import/http'

// GET /api/programs — the key owner's programs (counts only).
// POST /api/programs — create a program with its modules and lessons
// (?dry_run=true checks only). Admin key only. docs/lesson-import.md
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const auth = await authenticate(request)
  if (!auth.owner) return auth.response
  const { status, body } = await listPrograms(auth.owner)
  return NextResponse.json(body, { status })
}

export async function POST(request: Request) {
  const auth = await authenticate(request)
  if (!auth.owner) return auth.response
  const read = await readJsonBody(request)
  if ('response' in read) return read.response
  const { status, body } = await createProgramFromJson(auth.owner, read.body, read.dryRun)
  return NextResponse.json(body, { status })
}
