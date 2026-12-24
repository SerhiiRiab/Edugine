import 'server-only'
import { Resend } from 'resend'
import { createAdminClient } from '@/lib/supabase/admin'
import { inviteFrom } from './add-student-core'

// Shared by student (1a) and teacher (1c) invitations. Not server actions:
// callers check the role first.

/** A one-time sign-in token for the letter (generateLink sends nothing by
 *  itself). Undefined if Supabase refuses: the letter then has no one-click button. */
export async function oneTimeTokenHash(email: string): Promise<string | undefined> {
  try {
    const { data, error } = await createAdminClient().auth.admin.generateLink({ type: 'magiclink', email })
    const hash = data?.properties?.hashed_token
    if (error || !hash) {
      console.error('[invite] generateLink failed:', error?.message)
      return undefined
    }
    return hash
  } catch (e) {
    console.error('[invite] generateLink failed:', e instanceof Error ? e.message : e)
    return undefined
  }
}

/** Send one letter through Resend from «EnGlobal <address>»; never throws. */
export async function sendLetter(
  to: string,
  letter: { subject: string; text: string; html: string },
): Promise<{ sent: boolean; reason?: string; from: string }> {
  const from = inviteFrom(process.env.INVITE_FROM_EMAIL || process.env.CONTACT_FROM_EMAIL)
  const key = process.env.RESEND_API_KEY
  if (!key) {
    console.error('[invite] RESEND_API_KEY is not set: letter not sent')
    return { sent: false, reason: 'RESEND_API_KEY is not set on the server.', from }
  }
  try {
    const { error } = await new Resend(key).emails.send({ from, to, subject: letter.subject, text: letter.text, html: letter.html })
    if (error) {
      console.error('[invite] Resend error:', error)
      return { sent: false, reason: `Resend: ${error.message || error.name || 'unknown error'}`, from }
    }
    return { sent: true, from }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    console.error('[invite] letter failed:', msg)
    return { sent: false, reason: msg, from }
  }
}
