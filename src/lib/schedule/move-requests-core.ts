// Requests to move one timetable lesson (15є). Pure rules, tested.

export type MoveStatus = 'new' | 'moved' | 'declined'
export interface MoveRequestInput { reason?: string | null; wish?: string | null }

const clean = (v: string | null | undefined) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '')

/** Trimmed text or an error (Ukrainian: students see it; teachers get the same words). */
export function cleanMoveRequest(i: MoveRequestInput): { reason: string | null; wish: string | null } | { error: string } {
  const reason = clean(i.reason)
  const wish = clean(i.wish)
  if (reason.length > 500) return { error: 'Причина — до 500 символів.' }
  if (wish.length > 200) return { error: 'Зручний час — до 200 символів.' }
  return { reason: reason || null, wish: wish || null }
}

/** What the person who asked sees next to the lesson. */
export function moveStatusLabel(status: MoveStatus | null | undefined, lang: 'uk' | 'en'): string | null {
  if (!status) return null
  const uk = { new: 'Запит на перенесення надіслано', moved: 'Перенесено за вашим запитом', declined: 'Перенести не вийшло — урок у силі' }
  const en = { new: 'Move requested', moved: 'Moved as you asked', declined: 'Move declined — lesson stays' }
  return (lang === 'uk' ? uk : en)[status]
}

/** The latest request per lesson date (key `slot:date`) — newest wins. */
export function latestByLesson<T extends { slotId: string; date: string; createdAt: string }>(rows: T[]): Map<string, T> {
  const out = new Map<string, T>()
  for (const r of [...rows].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) out.set(`${r.slotId}:${r.date}`, r)
  return out
}
