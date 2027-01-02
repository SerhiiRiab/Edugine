import { SCHOOL_NAME } from '@/lib/copy/positioning'

// A coordinator / admin adds a student by name + email (/school/students →
// «Add student»); the student gets an invitation and signs in by themselves
// with a code on /start/login. Pure rules, tested; the server action is
// lib/actions/school-students.ts.

export { SITE_URL } from '@/lib/seo/school'
import { SITE_URL } from '@/lib/seo/school'
/** «Send invitation again» at most this often per student. */
export const INVITE_RESEND_MS = 2 * 60 * 1000

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Same rules as registerStudent (/start): name 2–100, email lowercase. */
export function cleanStudentInput(rawName: string, rawEmail: string):
  | { fullName: string; email: string }
  | { error: string } {
  const fullName = (rawName ?? '').trim().replace(/\s+/g, ' ')
  const email = (rawEmail ?? '').trim().toLowerCase()
  if (fullName.length < 2 || fullName.length > 100) return { error: 'Enter the name (2 to 100 characters).' }
  if (!isEmail(email)) return { error: 'Check the email.' }
  return { fullName, email }
}

export function isEmail(email: string): boolean {
  return EMAIL_RE.test(email) && email.length <= 254
}

export type AddDecision =
  | { kind: 'new' }
  | { kind: 'student'; id: string }
  | { kind: 'staff' }

/**
 * What to do with an email: the profiles that already have it (any case),
 * oldest first. A student → nothing is created, offer their card. Anyone
 * else (tutor, coordinator, admin) → refuse and leave the role alone: this
 * form only ever makes students.
 */
export function decideAddStudent(existing: { id: string; role: string | null }[]): AddDecision {
  if (existing.length === 0) return { kind: 'new' }
  const student = existing.find(p => p.role === 'student')
  if (student && existing.every(p => p.role === 'student')) return { kind: 'student', id: student.id }
  return { kind: 'staff' }
}

/**
 * One click from the letter (owner, 2026-12-24: going back to the mailbox for
 * a code was awkward): /start/invite with a one-time token from
 * auth.admin.generateLink. The page signs in in the browser (verifyOtp with
 * the token_hash, run by JS, so mail scanners that only fetch the page don't
 * use it up) and falls back to the code form with the email filled in when
 * the token is old or used. Only ever in the letter to the student's own
 * mailbox, never shown to staff (the messenger text uses inviteLink).
 */
export function inviteSignInLink(email: string, tokenHash: string, base = SITE_URL): string {
  return `${base}/start/invite?token_hash=${encodeURIComponent(tokenHash)}&email=${encodeURIComponent(email)}`
}

/** The sign-in page with the email filled in. No token, no password. */
export function inviteLink(email: string, base = SITE_URL): string {
  return `${base}/start/login?email=${encodeURIComponent(email)}`
}

const firstName = (fullName: string) => fullName.trim().split(/\s+/)[0] || fullName

export interface InviteLetter {
  subject: string
  text: string
  html: string
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** The invitation letter, Ukrainian, from the school. With `signInLink`
 *  (one click) the button signs the student in; without it, the code page. */
export function inviteLetter(fullName: string, email: string, base = SITE_URL, signInLink?: string): InviteLetter {
  const link = signInLink ?? inviteLink(email, base)
  const name = firstName(fullName)
  const how = signInLink
    ? `Натисніть «Увійти», і ви одразу потрапите в кабінет. Якщо посилання вже застаріло, на сторінці можна отримати код для входу на ${email}. У кабінеті можна встановити пароль, щоб далі входити ним.`
    : `На сторінці вже стоїть ваш email (${email}). Натисніть «Надіслати код», і ми пришлемо код для входу на цю пошту. Після входу можна встановити пароль.`
  const lines = [
    `Вітаємо, ${name}!`,
    '',
    `Вас додали в кабінет школи ${SCHOOL_NAME}. Тут будуть ваші уроки і карта вашої англійської.`,
    '',
    `Увійти: ${link}`,
    '',
    how,
    '',
    `Школа ${SCHOOL_NAME}`,
  ]
  const html = `<!DOCTYPE html><html lang="uk"><body style="margin:0;padding:24px;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#1e293b">
<div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px">
<p style="font-size:16px;margin:0 0 16px">Вітаємо, ${esc(name)}!</p>
<p style="font-size:15px;line-height:1.5;margin:0 0 20px">Вас додали в кабінет школи ${SCHOOL_NAME}. Тут будуть ваші уроки і карта вашої англійської.</p>
<p style="margin:0 0 24px"><a href="${esc(link)}" style="display:inline-block;background:#7c3aed;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:10px">Увійти</a></p>
<p style="font-size:14px;line-height:1.5;color:#475569;margin:0 0 20px">${esc(how)}</p>
<p style="font-size:14px;color:#475569;margin:0">Школа ${SCHOOL_NAME}</p>
</div></body></html>`
  return { subject: `Ваш кабінет ${SCHOOL_NAME}`, text: lines.join('\n'), html }
}

/** The same invitation as a messenger message, for when the letter didn't go. */
export function inviteMessage(fullName: string, email: string, base = SITE_URL): string {
  return [
    `Вітаємо, ${firstName(fullName)}! Вас додали в кабінет школи ${SCHOOL_NAME}: тут ваші уроки і карта вашої англійської.`,
    `Увійти: ${inviteLink(email, base)}`,
    `Натисніть «Надіслати код», і на ${email} прийде код для входу. Після входу можна встановити пароль.`,
  ].join('\n')
}

/** «Name <address>» with the school's name: the address from the env value
 *  (`EnGlobal <hi@x.com>` or a bare `hi@x.com`). */
export function inviteFrom(envValue: string | undefined | null): string {
  const raw = (envValue ?? '').trim()
  const address = raw.match(/<([^>]+)>/)?.[1]?.trim() ?? raw
  return `${SCHOOL_NAME} <${isEmail(address) ? address : 'onboarding@resend.dev'}>`
}

/** Milliseconds to wait before the invitation may be sent again (0 = now). */
export function resendWaitMs(inviteSentAt: string | null, now: number): number {
  if (!inviteSentAt) return 0
  const sent = Date.parse(inviteSentAt)
  if (Number.isNaN(sent)) return 0
  return Math.max(0, sent + INVITE_RESEND_MS - now)
}

export type InviteStatus = { kind: 'signed_in'; at: string } | { kind: 'invited' }

/** For students the school added: signed in yet or not. */
export function inviteStatus(lastSignInAt: string | null | undefined): InviteStatus {
  return lastSignInAt ? { kind: 'signed_in', at: lastSignInAt } : { kind: 'invited' }
}
