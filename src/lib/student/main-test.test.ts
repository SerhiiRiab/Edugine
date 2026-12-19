import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({}) }))
import { startNextPath } from './main-test'

describe('startNextPath', () => {
  it('goes straight into the map test when there is one', () => {
    expect(startNextPath('my-english-map')).toBe('/test/my-english-map/start')
    expect(startNextPath('a b')).toBe('/test/a%20b/start')
  })
  it('falls back to the cabinet', () => {
    expect(startNextPath(null)).toBe('/student')
  })
})
