// Trial lesson requests (091). Shared by the student form, the school
// cabinet and the server actions.

export const CONTACT_METHODS = ['telegram', 'viber', 'whatsapp', 'phone', 'email'] as const
export type ContactMethod = (typeof CONTACT_METHODS)[number]

export const CONTACT_LABELS: Record<ContactMethod, string> = {
  telegram: 'Telegram',
  viber: 'Viber',
  whatsapp: 'WhatsApp',
  phone: 'Телефон',
  email: 'Email',
}

export const TRIAL_TIMES = ['morning', 'afternoon', 'evening', 'weekend'] as const
export type TrialTime = (typeof TRIAL_TIMES)[number]

/** Student-facing. */
export const TIME_LABELS: Record<TrialTime, string> = {
  morning: 'Зранку',
  afternoon: 'Удень',
  evening: 'Увечері',
  weekend: 'Вихідні',
}

export const TIME_LABELS_EN: Record<TrialTime, string> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
  weekend: 'Weekend',
}

export const TRIAL_STATUSES = ['new', 'contacted', 'scheduled', 'done', 'cancelled'] as const
export type TrialStatus = (typeof TRIAL_STATUSES)[number]
export const OPEN_STATUSES: TrialStatus[] = ['new', 'contacted', 'scheduled']

export const STATUS_LABELS_EN: Record<TrialStatus, string> = {
  new: 'New',
  contacted: 'Contacted',
  scheduled: 'Scheduled',
  done: 'Done',
  cancelled: 'Cancelled',
}

export const STATUS_LABELS_UK: Record<TrialStatus, string> = {
  new: 'Нова',
  contacted: 'Зв’язалися',
  scheduled: 'Призначено',
  done: 'Проведено',
  cancelled: 'Скасовано',
}

/** What the student sees about their own request (no staff note). */
export interface OwnTrialRequest {
  status: TrialStatus
  contactMethod: ContactMethod
  contact: string
  scheduledAt: string | null
  createdAt: string
}

export function isContactMethod(x: unknown): x is ContactMethod {
  return typeof x === 'string' && (CONTACT_METHODS as readonly string[]).includes(x)
}

export function cleanTimes(xs: unknown): TrialTime[] {
  return Array.isArray(xs) ? TRIAL_TIMES.filter(t => xs.includes(t)) : []
}

export function isTrialStatus(x: unknown): x is TrialStatus {
  return typeof x === 'string' && (TRIAL_STATUSES as readonly string[]).includes(x)
}
