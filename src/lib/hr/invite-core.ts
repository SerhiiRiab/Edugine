import { SCHOOL_NAME } from '@/lib/copy/positioning'
import { SITE_URL } from '@/lib/seo/school'

// The HR invitation (stage 16). Pure, tested. Ukrainian: HR people are the
// school's clients, like students.

export type HrDecision = { kind: 'new' } | { kind: 'hr'; id: string } | { kind: 'taken'; role: string }

/** An email that is already an HR's → that account (moved to this company);
 *  anyone else's (student, teacher, coordinator) → refused. */
export function decideHrInvite(existing: { id: string; role: string | null }[]): HrDecision {
  if (!existing.length) return { kind: 'new' }
  const hr = existing.find(p => p.role === 'hr')
  if (hr) return { kind: 'hr', id: hr.id }
  return { kind: 'taken', role: existing[0].role ?? 'tutor' }
}

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

export function hrLetter(fullName: string, company: string, email: string, signInLink?: string, base = SITE_URL) {
  const name = fullName.trim().split(/\s+/)[0] || fullName
  const link = signInLink ?? `${base}/login`
  const intro = `${SCHOOL_NAME} відкрила для вас кабінет HR компанії «${company}»: як навчаються ваші співробітники — відвідування, домашнє, рівень і нові вміння.`
  const how = `Натисніть «Увійти». Надалі входьте на ${base}/login з адресою ${email}: оберіть «Send magic link instead», і на пошту прийде код.`
  const text = [`Вітаємо, ${name}!`, '', intro, '', `Увійти: ${link}`, '', how, '', SCHOOL_NAME].join('\n')
  const html = `<!DOCTYPE html><html lang="uk"><body style="margin:0;padding:24px;background:#f3f5f7;font-family:Arial,Helvetica,sans-serif;color:#3e454a">
<div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px">
<p style="font-size:16px;margin:0 0 16px">Вітаємо, ${esc(name)}!</p>
<p style="font-size:15px;line-height:1.5;margin:0 0 20px">${esc(intro)}</p>
<p style="margin:0 0 24px"><a href="${esc(link)}" style="display:inline-block;background:#0089AD;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:10px">Увійти</a></p>
<p style="font-size:14px;line-height:1.5;color:#5b6368;margin:0 0 20px">${esc(how)}</p>
<p style="font-size:14px;color:#5b6368;margin:0">${SCHOOL_NAME}</p>
</div></body></html>`
  return { subject: `Кабінет HR компанії «${company}» — ${SCHOOL_NAME}`, text, html }
}

/** To paste into a messenger when the letter didn't go (no token). */
export function hrMessage(fullName: string, company: string, email: string, base = SITE_URL): string {
  const name = fullName.trim().split(/\s+/)[0] || fullName
  return [`Вітаємо, ${name}! ${SCHOOL_NAME} відкрила для вас кабінет HR компанії «${company}».`, `Увійти: ${base}/login`, `Оберіть «Send magic link instead» і введіть ${email}: на пошту прийде код.`].join('\n')
}
