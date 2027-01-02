'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { UserPlus, X, Copy, Check } from 'lucide-react'
import { setGroupMember } from '@/lib/actions/student-groups'
import { setStudentCompany } from '@/lib/actions/companies'
import {
  addStudentByStaff,
  resendStudentInvite,
  type AddStudentResult,
  type InviteOutcome,
} from '@/lib/actions/school-students'

// /school/students: «Add student» (coordinators and admins; the action checks
// the role again). Staff UI, English; the invitation itself is Ukrainian.

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300'

/** What happened to the invitation. Not sent: why (Resend's words), the
 *  messenger text with Copy, and — with a studentId — «Try sending again». */
export function InviteNotice({ invite, email, studentId }: { invite: InviteOutcome; email?: string; studentId?: string }) {
  const [copied, setCopied] = useState(false)
  if (invite.sent) {
    return (
      <div className="space-y-1">
        <p className="text-sm text-emerald-700">
          Invitation sent{email ? <> to <b>{email}</b></> : null}. The student signs in with a code from the email.
        </p>
        <p className="text-xs text-slate-500">
          {invite.from ? <>From {invite.from}. </> : null}No letter within a few minutes? Ask the student to check Spam, or send the text below in a messenger.
        </p>
        <MessengerText message={invite.message} />
      </div>
    )
  }
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-amber-700">Email not sent.</p>
      {invite.reason && (
        <p className="text-xs text-slate-600 rounded-lg bg-amber-50 px-3 py-2">
          Reason: {invite.reason}
          {invite.from ? <> · from {invite.from}</> : null}
        </p>
      )}
      {studentId && <ResendInviteButton studentId={studentId} label="Try sending again" />}
      <p className="text-sm text-slate-700">Or send this invitation in a messenger:</p>
      <textarea readOnly value={invite.message} rows={6} className={`${inputClass} font-mono text-xs text-slate-700`} />
      <CopyButton text={invite.message} copied={copied} setCopied={setCopied} />
    </div>
  )
}

function CopyButton({ text, copied, setCopied }: { text: string; copied: boolean; setCopied: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text).catch(() => undefined)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }}
      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
    >
      {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  )
}

/** The messenger text folded away, for when the letter went but may not arrive. */
function MessengerText({ message }: { message: string }) {
  const [copied, setCopied] = useState(false)
  if (!message) return null
  return (
    <details className="text-xs">
      <summary className="cursor-pointer text-brand-700">Invitation text for a messenger</summary>
      <div className="mt-2 space-y-2">
        <textarea readOnly value={message} rows={6} className={`${inputClass} font-mono text-xs text-slate-700`} />
        <CopyButton text={message} copied={copied} setCopied={setCopied} />
      </div>
    </details>
  )
}

/** «Send invitation again» (at most every 2 minutes; the action checks). */
export function ResendInviteButton({ studentId, compact = false, label = 'Send invitation again' }: { studentId: string; compact?: boolean; label?: string }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [invite, setInvite] = useState<InviteOutcome | null>(null)
  const [error, setError] = useState('')

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError('')
            setInvite(null)
            const res = await resendStudentInvite(studentId)
            if (res.ok) {
              setInvite(res.invite)
              router.refresh()
            } else setError(res.error)
          })
        }
        className={
          compact
            ? 'text-xs font-medium text-brand-700 hover:underline disabled:opacity-50'
            : 'rounded-lg border border-brand-300 bg-white px-3 py-1.5 text-sm font-medium text-brand-700 hover:bg-brand-50 disabled:opacity-50'
        }
      >
        {pending ? 'Sending…' : label}
      </button>
      {error && <p className="text-xs text-rose-600">{error}</p>}
      {invite && <InviteNotice invite={invite} />}
    </div>
  )
}

/** Where a new student goes from a company card (15г): one-to-one for the
 *  company, or into one of its groups. */
export interface AddStudentPlace { companyId: string; companyName: string; groups: { id: string; name: string }[] }

export function AddStudent({ tutors = [], place }: { tutors?: { id: string; name: string }[]; place?: AddStudentPlace }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [tutorId, setTutorId] = useState('')
  const [pending, start] = useTransition()
  const [result, setResult] = useState<{ res: AddStudentResult; email: string } | null>(null)
  // '' = one to one for the company, else a group id.
  const [into, setInto] = useState('')
  const [placed, setPlaced] = useState<string | null>(null)
  const placeLabel = !place ? '' : into ? `the group «${place.groups.find(g => g.id === into)?.name ?? ''}»` : `${place.companyName} (one to one)`
  const putInPlace = async (studentId: string) => {
    if (!place) return
    const r = into ? await setGroupMember(into, studentId, true) : await setStudentCompany(studentId, place.companyId)
    setPlaced(r.ok ? `Added to ${placeLabel}.` : (r.error ?? 'Could not add to the company.'))
  }

  const reset = () => {
    setName('')
    setEmail('')
    setTutorId('')
    setResult(null)
    setPlaced(null)
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700"
      >
        <UserPlus className="h-4 w-4" /> Add student
      </button>
    )
  }

  const res = result?.res

  return (
    <div className="w-full max-w-xl rounded-2xl border border-brand-200 bg-white p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-slate-800">Add student</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            The student gets an email invitation (in Ukrainian) and signs in by themselves with a code. No password needed.
          </p>
        </div>
        <button
          type="button"
          aria-label="Close"
          onClick={() => {
            setOpen(false)
            reset()
          }}
          className="text-slate-400 hover:text-slate-700"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {res?.ok ? (
        <div className="space-y-3">
          <p className="text-sm text-slate-700">
            <Link href={`/school/students/${res.studentId}`} className="font-medium text-brand-700 hover:underline">{name.trim()}</Link>{' '}
            is added as a student.{placed && <> {placed}</>}
          </p>
          <InviteNotice invite={res.invite} email={result?.email} studentId={res.studentId} />
          <button type="button" onClick={reset} className="text-sm font-medium text-brand-700 hover:underline">
            Add another student
          </button>
        </div>
      ) : (
        <form
          className="space-y-3"
          onSubmit={e => {
            e.preventDefault()
            const typed = email.trim().toLowerCase()
            start(async () => {
              const r = await addStudentByStaff({ fullName: name, email: typed, tutorId: tutorId || null })
              setResult({ res: r, email: typed })
              if (r.ok) { await putInPlace(r.studentId); router.refresh() }
            })
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-sm">
              <span className="text-slate-600">Name</span>
              <input value={name} onChange={e => setName(e.target.value)} required maxLength={100} className={inputClass} placeholder="Olena Kovalenko" />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-slate-600">Email</span>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} required maxLength={254} className={inputClass} placeholder="student@example.com" />
            </label>
          </div>
          {place && (
            <label className="block space-y-1 text-sm">
              <span className="text-slate-600">Learns</span>
              <select value={into} onChange={e => setInto(e.target.value)} className={inputClass}>
                <option value="">One to one, paid by {place.companyName}</option>
                {place.groups.map(g => <option key={g.id} value={g.id}>In the group «{g.name}»</option>)}
              </select>
            </label>
          )}
          {tutors.length > 0 && (
            <label className="block space-y-1 text-sm">
              <span className="text-slate-600">Main tutor <span className="text-slate-400">(optional, can be changed later)</span></span>
              <select value={tutorId} onChange={e => setTutorId(e.target.value)} className={inputClass}>
                <option value="">No tutor yet</option>
                {tutors.map(t => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </label>
          )}

          {res && !res.ok && res.kind === 'error' && <p className="text-sm text-rose-600">{res.error}</p>}
          {res && !res.ok && res.kind === 'already_student' && (
            <div className="space-y-2 rounded-lg bg-slate-50 p-3">
              <p className="text-sm text-slate-700">
                Already a student:{' '}
                <Link href={`/school/students/${res.studentId}`} className="font-medium text-brand-700 hover:underline">
                  {res.name || result?.email}
                </Link>
                . Nothing was created.
              </p>
              {place && (placed
                ? <p className="text-sm text-emerald-700">{placed}</p>
                : <button type="button" onClick={() => start(async () => { await putInPlace(res.studentId); router.refresh() })} className="rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700">Add them to {placeLabel}</button>)}
              <ResendInviteButton studentId={res.studentId} />
            </div>
          )}

          <button
            type="submit"
            disabled={pending || name.trim().length < 2 || !email.trim()}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-40"
          >
            {pending ? 'Adding…' : 'Add and send invitation'}
          </button>
        </form>
      )}
    </div>
  )
}
