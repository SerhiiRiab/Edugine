import { describe, expect, it } from 'vitest'
import { cleanMoveRequest, latestByLesson, moveStatusLabel } from './move-requests-core'

describe('move requests (15є)', () => {
  it('cleans the text and checks lengths', () => {
    expect(cleanMoveRequest({ reason: '  хворію  ', wish: '' })).toEqual({ reason: 'хворію', wish: null })
    expect(cleanMoveRequest({ reason: 'x'.repeat(501) })).toHaveProperty('error')
    expect(cleanMoveRequest({ wish: 'x'.repeat(201) })).toHaveProperty('error')
  })
  it('labels the status in both languages', () => {
    expect(moveStatusLabel('new', 'uk')).toMatch(/надіслано/)
    expect(moveStatusLabel('declined', 'en')).toMatch(/declined/)
    expect(moveStatusLabel(null, 'en')).toBeNull()
  })
  it('keeps the newest request per lesson', () => {
    const m = latestByLesson([
      { slotId: 's', date: '2027-01-05', createdAt: '2027-01-02T10:00:00Z', status: 'declined' },
      { slotId: 's', date: '2027-01-05', createdAt: '2027-01-03T10:00:00Z', status: 'new' },
    ])
    expect(m.get('s:2027-01-05')?.status).toBe('new')
  })
})
