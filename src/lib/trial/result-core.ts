// Stage 4: the result after the trial lesson (135). Pure, tested.

export const RESULT_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const
export type ResultLevel = (typeof RESULT_LEVELS)[number]
export const MAX_GAPS = 3

export type ResultResponse = 'enroll' | 'call'

const BAND_OF = (level: string): ResultLevel | null => {
  const m = /^(A1|A2|B1|B2|C1|C2)/.exec(level)
  return m ? (m[1] as ResultLevel) : null
}

/**
 * The level to suggest from the map: the highest level whose own checked
 * skills are ≥ 80 % known, every level below it too (A2 closed, B1 not → A2).
 * Nothing closed → the lowest level with checked skills. No checked skills → null.
 */
export function suggestLevel(nodes: { level: string; state: string }[]): ResultLevel | null {
  let suggested: ResultLevel | null = null
  let lowestChecked: ResultLevel | null = null
  for (const band of RESULT_LEVELS) {
    const own = nodes.filter(n => BAND_OF(n.level) === band && n.state !== 'fog')
    if (!own.length) continue
    lowestChecked ??= band
    const known = own.filter(n => n.state === 'knows').length
    if (known / own.length >= 0.8) suggested = band
    else break
  }
  return suggested ?? lowestChecked
}

/** Validate what staff send; gaps are cluster codes from `known`. */
export function cleanResultInput(
  input: { level?: unknown; gaps?: unknown; programId?: unknown; packageId?: unknown },
  knownClusters: Set<string>,
): { ok: true; level: ResultLevel | null; gaps: string[]; programId: string | null; packageId: string | null } | { ok: false; error: string } {
  const level = input.level ? (RESULT_LEVELS as readonly string[]).includes(String(input.level)) ? (input.level as ResultLevel) : undefined : null
  if (level === undefined) return { ok: false, error: 'Unknown level.' }
  const raw = Array.isArray(input.gaps) ? input.gaps : []
  const gaps = [...new Set(raw.filter((g): g is string => typeof g === 'string' && g !== ''))]
  if (gaps.length > MAX_GAPS) return { ok: false, error: `At most ${MAX_GAPS} gaps.` }
  if (gaps.some(g => !knownClusters.has(g))) return { ok: false, error: 'Unknown map topic.' }
  const id = (v: unknown) => (typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v) ? v : null)
  if (!level && !gaps.length) return { ok: false, error: 'Pick a level or at least one gap.' }
  return { ok: true, level, gaps, programId: id(input.programId), packageId: id(input.packageId) }
}

export type ResultStage = 'sent' | 'opened' | 'enroll' | 'call' | 'handled'

/** Where a result is for the school: handled > the student's answer > opened > sent. */
export function resultStage(r: { first_viewed_at: string | null; response: string | null; handled_at: string | null }): ResultStage {
  if (r.handled_at) return 'handled'
  if (r.response === 'enroll' || r.response === 'call') return r.response
  return r.first_viewed_at ? 'opened' : 'sent'
}

export const RESULT_STAGE_LABELS: Record<ResultStage, string> = {
  sent: 'Sent, not opened',
  opened: 'Opened',
  enroll: 'Wants to enroll',
  call: 'Wants a call',
  handled: 'Handled',
}

/** Answers waiting for the school first, then opened, then the rest; newest first inside. */
export function sortResults<T extends { stage: ResultStage; sentAt: string }>(rows: T[]): T[] {
  const rank: Record<ResultStage, number> = { call: 0, enroll: 1, opened: 2, sent: 3, handled: 4 }
  return [...rows].sort((a, b) => rank[a.stage] - rank[b.stage] || b.sentAt.localeCompare(a.sentAt))
}

/** The letter to the student, Ukrainian, from the school. */
export function resultLetter(fullName: string, link: string, school: string) {
  const name = fullName.trim().split(/\s+/)[0] || fullName
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  const body = 'Дякуємо за пробний урок! Викладач підготував ваш результат: рівень, що варто підтягнути насамперед, і програму, з якою можна продовжити.'
  const text = [`Вітаємо, ${name}!`, '', body, '', `Переглянути: ${link}`, '', `Школа ${school}`].join('\n')
  const html = `<!DOCTYPE html><html lang="uk"><body style="margin:0;padding:24px;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#1e293b">
<div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px">
<p style="font-size:16px;margin:0 0 16px">Вітаємо, ${esc(name)}!</p>
<p style="font-size:15px;line-height:1.5;margin:0 0 20px">${esc(body)}</p>
<p style="margin:0 0 24px"><a href="${esc(link)}" style="display:inline-block;background:#7c3aed;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:10px">Переглянути результат</a></p>
<p style="font-size:14px;color:#475569;margin:0">Школа ${esc(school)}</p>
</div></body></html>`
  return { subject: `Результат пробного уроку — ${school}`, text, html }
}
