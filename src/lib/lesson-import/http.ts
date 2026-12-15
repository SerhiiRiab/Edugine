import 'server-only'
import { NextResponse } from 'next/server'
import { bearerKey } from './keys'
import { IMPORT_LIMITS } from './core'
import { ownerFromApiKey } from './server'

export const fail = (status: number, message: string) =>
  NextResponse.json({ ok: false, errors: [{ message }] }, { status })

/** The key's owner (admin) or a 401 response. */
export async function authenticate(request: Request) {
  const key = bearerKey(request.headers.get('authorization'))
  if (!key) return { response: fail(401, 'Missing or malformed key: send "Authorization: Bearer egk_…".') }
  const owner = await ownerFromApiKey(key)
  if (!owner) return { response: fail(401, 'This key is not valid or was revoked.') }
  return { owner }
}

/** JSON body within the size limit, plus the dry_run flag (body or ?dry_run=true). */
export async function readJsonBody(request: Request) {
  const declared = Number(request.headers.get('content-length') ?? 0)
  const tooBig = () => ({ response: fail(413, `The body is larger than ${IMPORT_LIMITS.bodyBytes / 1024} KB.`) })
  if (declared > IMPORT_LIMITS.bodyBytes) return tooBig()
  const text = await request.text()
  if (new TextEncoder().encode(text).length > IMPORT_LIMITS.bodyBytes) return tooBig()
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return { response: fail(400, 'The body is not valid JSON.') }
  }
  const dryRun =
    new URL(request.url).searchParams.get('dry_run') === 'true' ||
    (typeof body === 'object' && body !== null && (body as { dry_run?: unknown }).dry_run === true)
  return { body, dryRun }
}

export function siteBase(request: Request) {
  return process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin
}
