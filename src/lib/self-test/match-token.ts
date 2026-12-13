import 'server-only'
import { createHmac } from 'crypto'

// Speed Match in a self-paced test: the meanings on the right are sent with
// an opaque token each, so the browser can't pair them up by id. The server
// recomputes the token for an item to grade the chosen one.
export function matchToken(sessionId: string, itemId: string): string {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY ?? 'edugine-match'
  return createHmac('sha256', secret).update(`${sessionId}:${itemId}`).digest('hex').slice(0, 16)
}
