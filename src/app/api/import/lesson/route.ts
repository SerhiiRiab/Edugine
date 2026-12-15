import { NextResponse } from 'next/server'
import { bearerKey } from '@/lib/lesson-import/keys'
import { IMPORT_LIMITS } from '@/lib/lesson-import/core'
import { importLesson, ownerFromApiKey } from '@/lib/lesson-import/server'

// POST /api/import/lesson — a whole lesson from JSON, as a private draft.
// Auth: Authorization: Bearer <personal API key> (Tutor → Settings → API keys).
// The owner comes from the key only. Format: docs/lesson-import.md.
export const dynamic = 'force-dynamic'

const fail = (status: number, message: string) =>
  NextResponse.json({ ok: false, errors: [{ message }] }, { status })

export async function POST(request: Request) {
  const key = bearerKey(request.headers.get('authorization'))
  if (!key) return fail(401, 'Missing or malformed key: send "Authorization: Bearer egk_…".')
  const owner = await ownerFromApiKey(key)
  if (!owner) return fail(401, 'This key is not valid or was revoked.')

  const declared = Number(request.headers.get('content-length') ?? 0)
  if (declared > IMPORT_LIMITS.bodyBytes) return fail(413, `The body is larger than ${IMPORT_LIMITS.bodyBytes / 1024} KB.`)
  const text = await request.text()
  if (new TextEncoder().encode(text).length > IMPORT_LIMITS.bodyBytes) {
    return fail(413, `The body is larger than ${IMPORT_LIMITS.bodyBytes / 1024} KB.`)
  }

  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return fail(400, 'The body is not valid JSON.')
  }

  const url = new URL(request.url)
  const dryRun =
    url.searchParams.get('dry_run') === 'true' ||
    (typeof body === 'object' && body !== null && (body as { dry_run?: unknown }).dry_run === true)

  const { status, body: out } = await importLesson(owner, body, dryRun)
  if (status === 201) {
    const base = process.env.NEXT_PUBLIC_SITE_URL || url.origin
    return NextResponse.json({ ...out, edit_url: `${base}${(out as { edit_path: string }).edit_path}` }, { status })
  }
  return NextResponse.json(out, { status })
}
