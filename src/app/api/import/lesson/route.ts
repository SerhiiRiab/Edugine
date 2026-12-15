import { NextResponse } from 'next/server'
import { importLesson } from '@/lib/lesson-import/server'
import { authenticate, readJsonBody, siteBase } from '@/lib/lesson-import/http'

// POST /api/import/lesson — a whole lesson from JSON, as a private draft.
// Auth: Authorization: Bearer <admin's API key> (Settings → API keys).
// The owner comes from the key only. Format: docs/lesson-import.md.
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const auth = await authenticate(request)
  if (!auth.owner) return auth.response
  const read = await readJsonBody(request)
  if ('response' in read) return read.response

  const { status, body: out } = await importLesson(auth.owner, read.body, read.dryRun)
  if (status === 201) {
    return NextResponse.json({ ...out, edit_url: `${siteBase(request)}${(out as { edit_path: string }).edit_path}` }, { status })
  }
  return NextResponse.json(out, { status })
}
