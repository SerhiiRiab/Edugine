import { describe, expect, it } from 'vitest'
import {
  cleanStudentInput,
  decideAddStudent,
  inviteFrom,
  inviteLetter,
  inviteLink,
  inviteMessage,
  inviteSignInLink,
  inviteStatus,
  resendWaitMs,
  INVITE_RESEND_MS,
} from './add-student-core'

describe('cleanStudentInput', () => {
  it('trims the name and lowercases the email', () => {
    expect(cleanStudentInput('  Olena   Kovalenko ', ' Olena.K@Mail.COM ')).toEqual({ fullName: 'Olena Kovalenko', email: 'olena.k@mail.com' })
  })
  it('refuses a short name or a bad email', () => {
    expect(cleanStudentInput('O', 'a@b.co')).toHaveProperty('error')
    expect(cleanStudentInput('Olena', 'not-an-email')).toHaveProperty('error')
    expect(cleanStudentInput('x'.repeat(101), 'a@b.co')).toHaveProperty('error')
  })
})

describe('decideAddStudent', () => {
  it('new email → create', () => {
    expect(decideAddStudent([])).toEqual({ kind: 'new' })
  })
  it('already a student → that student, nothing created', () => {
    expect(decideAddStudent([{ id: 's1', role: 'student' }])).toEqual({ kind: 'student', id: 's1' })
  })
  it('a staff account → refuse, whatever the role', () => {
    for (const role of ['tutor', 'coordinator', 'admin']) {
      expect(decideAddStudent([{ id: 'x', role }])).toEqual({ kind: 'staff' })
    }
  })
  it('a duplicate that includes a staff account → refuse', () => {
    expect(decideAddStudent([{ id: 's1', role: 'student' }, { id: 't1', role: 'tutor' }])).toEqual({ kind: 'staff' })
  })
})

describe('invitation', () => {
  const email = 'olena+eng@mail.com'

  it('links to the sign-in page with the email, no token', () => {
    const link = inviteLink(email)
    expect(link).toBe('https://www.edugine.app/start/login?email=olena%2Beng%40mail.com')
    expect(link).not.toMatch(/token|code=|password|#/i)
  })

  it('the letter is Ukrainian, from the school, with the link and no password', () => {
    const l = inviteLetter('Olena Kovalenko', email)
    expect(l.subject).toContain('EnGlobal')
    expect(l.text).toContain('Вітаємо, Olena!')
    expect(l.text).toContain(inviteLink(email))
    expect(l.html).toContain('href="https://www.edugine.app/start/login?email=olena%2Beng%40mail.com"')
    expect(l.html).toContain('Увійти')
    expect(`${l.text}${l.html}`).not.toMatch(/token|пароль:/i)
  })

  it('escapes the name in the HTML letter', () => {
    expect(inviteLetter('<b>Ivan</b>', email).html).not.toContain('<b>Ivan')
  })

  it('one click: the letter button carries the one-time link, the messenger text never does', () => {
    const one = inviteSignInLink(email, 'pkce_abc123')
    expect(one).toBe('https://www.edugine.app/start/invite?token_hash=pkce_abc123&email=olena%2Beng%40mail.com')
    const l = inviteLetter('Olena Kovalenko', email, undefined, one)
    expect(l.html).toContain(`href="${one.replace(/&/g, '&amp;')}"`)
    expect(l.text).toContain(one)
    expect(l.text).toContain('одразу потрапите в кабінет')
    expect(inviteMessage('Olena Kovalenko', email)).not.toContain('token_hash')
  })

  it('the messenger text has the same link', () => {
    expect(inviteMessage('Olena Kovalenko', email)).toContain(inviteLink(email))
  })

  it('sends from the school name with the configured address', () => {
    expect(inviteFrom('Edugine <hello@edugine.app>')).toBe('EnGlobal <hello@edugine.app>')
    expect(inviteFrom('hello@edugine.app')).toBe('EnGlobal <hello@edugine.app>')
    expect(inviteFrom(undefined)).toBe('EnGlobal <onboarding@resend.dev>')
  })
})

describe('resend limit and status', () => {
  const now = Date.parse('2026-12-24T12:00:00Z')
  it('allows a resend after 2 minutes', () => {
    expect(resendWaitMs(null, now)).toBe(0)
    expect(resendWaitMs('2026-12-24T11:59:00Z', now)).toBe(INVITE_RESEND_MS - 60_000)
    expect(resendWaitMs('2026-12-24T11:57:00Z', now)).toBe(0)
  })
  it('signed in or only invited', () => {
    expect(inviteStatus(null)).toEqual({ kind: 'invited' })
    expect(inviteStatus('2026-12-24T10:00:00Z')).toEqual({ kind: 'signed_in', at: '2026-12-24T10:00:00Z' })
  })
})
