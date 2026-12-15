// Personal API keys (095 tutor_api_keys). Pure helpers: the key is
// "egk_" + 32 random bytes (base64url); only its SHA-256 is stored, plus a
// short prefix so the owner can tell keys apart in the list.
import { createHash, randomBytes } from 'crypto'

export const API_KEY_PREFIX = 'egk_'
export const MAX_ACTIVE_KEYS = 10
export const KEY_NAME_MAX = 60

export function generateApiKey(): { key: string; prefix: string; hash: string } {
  const key = API_KEY_PREFIX + randomBytes(32).toString('base64url')
  return { key, prefix: key.slice(0, 12), hash: hashApiKey(key) }
}

export function hashApiKey(key: string): string {
  return createHash('sha256').update(key).digest('hex')
}

/** "Bearer egk_…" → the key, or null. */
export function bearerKey(header: string | null): string | null {
  const m = header?.match(/^Bearer\s+(\S+)\s*$/i)
  const key = m?.[1] ?? null
  return key && key.startsWith(API_KEY_PREFIX) && key.length >= 40 && key.length <= 100 ? key : null
}
