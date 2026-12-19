// Learning wishes (121): a student asks to work on a map topic.

export const WISH_STATUSES = ['new', 'planned', 'done', 'dismissed'] as const
export type WishStatus = (typeof WISH_STATUSES)[number]
export const OPEN_WISH_STATUSES: WishStatus[] = ['new', 'planned']

export type WishSource = 'plan' | 'trial'

/** How the map panel offers it: a student with a tutor adds to the plan;
 *  one without asks to look at it on the trial lesson. */
export type WishMode = 'plan' | 'trial'

export function isWishStatus(s: unknown): s is WishStatus {
  return typeof s === 'string' && (WISH_STATUSES as readonly string[]).includes(s)
}

export const WISH_STATUS_LABELS: Record<WishStatus, string> = {
  new: 'New',
  planned: 'Planned',
  done: 'Done',
  dismissed: 'Dismissed',
}

export interface WishRow {
  id: string
  clusterCode: string
  clusterName: string
  /** The lesson asked for (122); null = the whole topic. */
  lessonTitle: string | null
  source: WishSource
  status: WishStatus
  createdAt: string
}

const PREFILL_PREFIX = 'Хочу розібрати: '

/** The trial form's note after «Розібрати на пробному уроці» on a topic. */
export function prefillNote(note: string, topic: string): string {
  const t = topic.trim()
  if (!t || note.includes(t)) return note
  if (note.startsWith(PREFILL_PREFIX)) {
    const nl = note.indexOf('\n')
    return nl < 0 ? `${note}, ${t}` : `${note.slice(0, nl)}, ${t}${note.slice(nl)}`
  }
  return note ? `${PREFILL_PREFIX}${t}\n${note}` : `${PREFILL_PREFIX}${t}`
}
