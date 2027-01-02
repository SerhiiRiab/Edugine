// Teacher's rate and the client's price per lesson (stage 15б, 162; owner
// 2027-01-02): a change applies from its date, lessons before it keep the
// old values. Pure, tested.

export const CURRENCIES = ['UAH', 'EUR', 'USD'] as const
export type Currency = typeof CURRENCIES[number]

export interface RateRow {
  /** Kyiv date, YYYY-MM-DD: applies to lessons on this date and later. */
  from: string
  teacherRate: number | null
  clientPrice: number | null
  currency: Currency
  setBy?: string | null
  createdAt?: string
}

export interface RateInput { from: string; teacherRate: string | number | null; clientPrice: string | number | null; currency: string }

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/** The row that applies to a lesson on `date` (latest `from` ≤ date), or null. */
export function rateOn(rows: RateRow[], date: string): RateRow | null {
  let best: RateRow | null = null
  for (const r of rows) if (r.from <= date && (!best || r.from > best.from)) best = r
  return best
}

/** «350», «350.5», «350,50», «» → number | null; NaN when not a sum. */
export function parseAmount(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined) return null
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) / 100 : NaN
  const s = v.trim().replace(/\s/g, '').replace(',', '.')
  if (!s) return null
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(s)) return NaN
  return Number(s)
}

/** Why this change can't be saved, or null. `today` = Kyiv date. */
export function rateProblem(i: RateInput, today: string): string | null {
  if (!DATE_RE.test(i.from) || Number.isNaN(new Date(`${i.from}T12:00:00Z`).getTime())) return 'Оберіть дату, з якої діє зміна.'
  if (i.from < today) return 'Зміна діє з сьогодні або пізніше: минулі уроки зберігають свою ставку й ціну.'
  if (!(CURRENCIES as readonly string[]).includes(i.currency)) return 'Оберіть валюту.'
  const rate = parseAmount(i.teacherRate)
  const price = parseAmount(i.clientPrice)
  if (Number.isNaN(rate)) return 'Ставка викладача — це сума, напр. 350 або 350.50.'
  if (Number.isNaN(price)) return 'Ціна для клієнта — це сума, напр. 600 або 600.50.'
  if (rate === null && price === null) return 'Вкажіть ставку викладача, ціну для клієнта або обидві.'
  return null
}

/** Rows newest first (history display). */
export const newestFirst = (rows: RateRow[]) => [...rows].sort((a, b) => b.from.localeCompare(a.from))

export function money(v: number | null, currency: Currency): string {
  if (v === null) return '—'
  const n = Number.isInteger(v) ? String(v) : v.toFixed(2)
  return `${n} ${currency === 'UAH' ? '₴' : currency === 'EUR' ? '€' : '$'}`
}
