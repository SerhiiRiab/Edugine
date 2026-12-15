import { NextResponse } from 'next/server'
import { listLessons } from '@/lib/lesson-import/server'
import { authenticate } from '@/lib/lesson-import/http'

// GET /api/lessons — the key owner's lessons (id, title, level, …). docs/lesson-import.md
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const auth = await authenticate(request)
  if (!auth.owner) return auth.response
  const { status, body } = await listLessons(auth.owner)
  return NextResponse.json(body, { status })
}
