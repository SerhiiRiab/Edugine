'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { UserPlus, X, Copy, Check } from 'lucide-react'
import {
  addStudentByStaff,
  resendStudentInvite,
  type AddStudentResult,
  type InviteOutcome,
} from '@/lib/actions/school-students'

// /school/students: «Add student» (coordinators and admins; the action checks
// the role again). Staff UI, English; the invitation itself is Ukrainian.

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300'

/** What happened to the invitation; the messenger text when the letter didn't go. */
export function InviteNotice({ invite, email }: { invite: InviteOutcome; email?: string }) {
  const [copied, setCopied] = useState(false)
  if (invite.sent) {
    return (
      <p className="text-sm text-emerald-700">
        Invitation sent{email ? <> to <b>{email}</b></> : null}. The student signs in with a code from the email.
      </p>
    )
  }
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-amber-700">Email not sent. Send this invitation in a messenger:</p>
      <textarea readOnly value={invite.message} rows={6} className={`${inputClass} font-mono text-xs text-slate-700`} />
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(invite.message).catch(() => undefined)
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        }}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
      >
        {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  )
}

/** «Send invitation again» (at most every 2 minutes; the action checks). */
export function ResendInviteButton({ studentId, compact = false }: { studentId: string; compact?: boolean }) {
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
            ? 'text-xs font-medium text-violet-700 hover:underline disabled:opacity-50'
            : 'rounded-lg border border-violet-300 bg-white px-3 py-1.5 text-sm font-medium text-violet-700 hover:bg-violet-50 disabled:opacity-50'
        }
      >
        {pending ? 'Sending…' : 'Send invitation again'}
      </button>
      {error && <p className="text-xs text-rose-600">{error}</p>}
      {invite && <InviteNotice invite={invite} />}
    </div>
  )
}

export function AddStudent() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [pending, start] = useTransition()
  const [result, setResult] = useState<{ res: AddStudentResult; email: string } | null>(null)

  const reset = () => {
    setName('')
    setEmail('')
    setResult(null)
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-2 text-sm font-medium text-white hover:bg-violet-700"
      >
        <UserPlus className="h-4 w-4" /> Add student
      </button>
    )
  }

  const res = result?.res

  return (
    <div className="w-full max-w-xl rounded-2xl border border-violet-200 bg-white p-5 space-y-4">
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
            <Link href={`/school/students/${res.studentId}`} className="font-medium text-violet-700 hover:underline">{name.trim()}</Link>{' '}
            is added as a student.
          </p>
          <InviteNotice invite={res.invite} email={result?.email} />
          <button type="button" onClick={reset} className="text-sm font-medium text-violet-700 hover:underline">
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
              const r = await addStudentByStaff({ fullName: name, email: typed })
              setResult({ res: r, email: typed })
              if (r.ok) router.refresh()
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

          {res && !res.ok && res.kind === 'error' && <p className="text-sm text-rose-600">{res.error}</p>}
          {res && !res.ok && res.kind === 'already_student' && (
            <div className="space-y-2 rounded-lg bg-slate-50 p-3">
              <p className="text-sm text-slate-700">
                Already a student:{' '}
                <Link href={`/school/students/${res.studentId}`} className="font-medium text-violet-700 hover:underline">
                  {res.name || result?.email}
                </Link>
                . Nothing was created.
              </p>
              <ResendInviteButton studentId={res.studentId} />
            </div>
          )}

          <button
            type="submit"
            disabled={pending || name.trim().length < 2 || !email.trim()}
            className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-40"
          >
            {pending ? 'Adding…' : 'Add and send invitation'}
          </button>
        </form>
      )}
    </div>
  )
}
