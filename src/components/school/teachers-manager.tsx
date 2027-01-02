'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { UserPlus, X } from 'lucide-react'
import {
  addTeacher,
  disableTeacher,
  enableTeacher,
  resendTeacherInvite,
  setTeacherBlocked,
  blockUnreviewedTutors,
  type AddTeacherResult,
} from '@/lib/actions/school-teachers'
import type { InviteOutcome } from '@/lib/actions/school-students'

// /school/teachers (admins only; every action checks again). Staff UI, English.

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300'
const linkBtn = 'text-xs font-medium text-brand-700 hover:underline disabled:opacity-40'

function TeacherInviteNotice({ invite, email }: { invite: InviteOutcome; email?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="space-y-2 text-sm">
      {invite.sent ? (
        <p className="text-emerald-700">
          Invitation sent{email ? <> to <b>{email}</b></> : null}{invite.from ? <> from {invite.from}</> : null}. One click in the letter signs them in.
        </p>
      ) : (
        <>
          <p className="font-medium text-amber-700">Email not sent.</p>
          {invite.reason && <p className="text-xs text-slate-600 rounded-lg bg-amber-50 px-3 py-2">Reason: {invite.reason}</p>}
        </>
      )}
      <details open={!invite.sent}>
        <summary className="cursor-pointer text-xs text-slate-500">Text for a messenger</summary>
        <textarea readOnly value={invite.message} rows={4} className={`${inputClass} mt-1 font-mono text-xs`} />
        <button
          type="button"
          className={linkBtn}
          onClick={async () => {
            await navigator.clipboard.writeText(invite.message).catch(() => undefined)
            setCopied(true)
          }}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </details>
    </div>
  )
}

export function AddTeacher() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [pending, start] = useTransition()
  const [res, setRes] = useState<{ r: AddTeacherResult; email: string } | null>(null)

  const reset = () => {
    setName('')
    setEmail('')
    setRes(null)
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700"
      >
        <UserPlus className="h-4 w-4" /> Add teacher
      </button>
    )
  }

  const r = res?.r
  return (
    <div className="w-full max-w-xl rounded-2xl border border-brand-200 bg-white p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-slate-800">Add teacher</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Creates a tutor account marked Englobal and emails an invitation (English) with a one-click sign-in. If the person already
            signed up as a tutor, they are only marked Englobal.
          </p>
        </div>
        <button type="button" aria-label="Close" onClick={() => { setOpen(false); reset() }} className="text-slate-400 hover:text-slate-700">
          <X className="h-5 w-5" />
        </button>
      </div>

      {r?.ok ? (
        <div className="space-y-3">
          {r.kind === 'created' ? (
            <>
              <p className="text-sm text-slate-700"><b>{name.trim()}</b> is added as a teacher.</p>
              <TeacherInviteNotice invite={r.invite} email={res?.email} />
            </>
          ) : (
            <p className="text-sm text-slate-700">
              <b>{r.name || res?.email}</b> already had a tutor account. They are now an Englobal teacher; no letter was sent.
            </p>
          )}
          <button type="button" onClick={reset} className="text-sm font-medium text-brand-700 hover:underline">Add another teacher</button>
        </div>
      ) : (
        <form
          className="space-y-3"
          onSubmit={e => {
            e.preventDefault()
            const typed = email.trim().toLowerCase()
            start(async () => {
              const out = await addTeacher({ fullName: name, email: typed })
              setRes({ r: out, email: typed })
              if (out.ok) router.refresh()
            })
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-sm">
              <span className="text-slate-600">Name</span>
              <input value={name} onChange={e => setName(e.target.value)} required maxLength={100} className={inputClass} placeholder="Iryna Petrenko" />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-slate-600">Email</span>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} required maxLength={254} className={inputClass} placeholder="teacher@example.com" />
            </label>
          </div>
          {r && !r.ok && r.kind === 'error' && <p className="text-sm text-rose-600">{r.error}</p>}
          {r && !r.ok && r.kind === 'already' && (
            <p className="text-sm text-slate-700 rounded-lg bg-slate-50 p-3">
              <b>{r.name || res?.email}</b> is already one of the school&apos;s staff. Nothing changed.
            </p>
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

export interface TeacherActionsProps {
  id: string
  name: string
  school: boolean
  canDisable: boolean
  blocked: boolean
  hasEmail: boolean
  mainStudents: number
  groups: number
  /** Other school teachers to hand students over to. */
  others: { id: string; name: string }[]
}

export function TeacherActions(p: TeacherActionsProps) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [invite, setInvite] = useState<InviteOutcome | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [to, setTo] = useState('')

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, done?: string) =>
    start(async () => {
      setError(null)
      setNote(null)
      const out = await fn()
      if (!out.ok) setError(out.error ?? 'Something went wrong.')
      else {
        if (done) setNote(done)
        setConfirming(false)
        router.refresh()
      }
    })

  const hasStudents = p.mainStudents > 0 || p.groups > 0

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-3">
        {p.school && p.hasEmail && (
          <button
            type="button"
            disabled={pending}
            className={linkBtn}
            onClick={() =>
              start(async () => {
                setError(null)
                const out = await resendTeacherInvite(p.id)
                if (out.ok) setInvite(out.invite)
                else setError(out.error)
              })
            }
          >
            Send invitation
          </button>
        )}
        {p.school && p.canDisable && !confirming && (
          <button type="button" disabled={pending} className="text-xs font-medium text-rose-700 hover:underline" onClick={() => setConfirming(true)}>
            Disable access
          </button>
        )}
        {!p.school && p.canDisable && (
          <button type="button" disabled={pending} className={linkBtn} onClick={() => run(() => enableTeacher(p.id), 'Marked as our teacher: access is back.')}>
            This is our teacher
          </button>
        )}
        {!p.school && p.canDisable && (
          <button
            type="button"
            disabled={pending}
            className={p.blocked ? linkBtn : 'text-xs font-medium text-rose-700 hover:underline'}
            onClick={() => run(() => setTeacherBlocked(p.id, !p.blocked), p.blocked ? 'Access restored.' : 'Sign-in blocked. Data is kept.')}
          >
            {p.blocked ? 'Restore access' : 'Block sign-in'}
          </button>
        )}
      </div>

      {confirming && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 space-y-2 text-xs text-slate-700 max-w-sm">
          <p>
            <b>{p.name}</b> stops being an Englobal teacher: no school students, groups or shared programs. They can still use the
            ordinary tutor cabinet (block sign-in afterwards if needed).
          </p>
          {hasStudents && (
            <label className="block space-y-1">
              <span>
                Hand over {p.mainStudents > 0 && <>{p.mainStudents} student{p.mainStudents === 1 ? '' : 's'}</>}
                {p.mainStudents > 0 && p.groups > 0 && ' and '}
                {p.groups > 0 && <>{p.groups} group{p.groups === 1 ? '' : 's'}</>} (and open trial requests) to:
              </span>
              <select value={to} onChange={e => setTo(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm">
                <option value="">Nobody (leave without a tutor)</option>
                {p.others.map(o => (
                  <option key={o.id} value={o.id}>{o.name}</option>
                ))}
              </select>
            </label>
          )}
          <div className="flex gap-3">
            <button
              type="button"
              disabled={pending}
              className="rounded-lg bg-rose-600 px-3 py-1.5 font-medium text-white hover:bg-rose-700 disabled:opacity-40"
              onClick={() =>
                run(async () => {
                  const out = await disableTeacher(p.id, to || null)
                  if (out.ok && out.moved) {
                    const m = out.moved
                    setNote(`Access disabled. Handed over: ${m.students} student(s), ${m.groups} group(s), ${m.trials} trial request(s).`)
                  }
                  return out
                })
              }
            >
              {pending ? 'Saving…' : 'Disable access'}
            </button>
            <button type="button" className="text-slate-500 hover:underline" onClick={() => setConfirming(false)}>Cancel</button>
          </div>
        </div>
      )}
      {error && <p className="text-xs text-rose-600">{error}</p>}
      {note && <p className="text-xs text-emerald-700">{note}</p>}
      {invite && <TeacherInviteNotice invite={invite} />}
    </div>
  )
}

/** «Block all others» (15д): blocks every old account still waiting for
 *  review. Data is kept; each can get «Restore access» later. */
export function BlockAllOthers({ count }: { count: number }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [sure, setSure] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  if (count === 0 && !msg) return null
  return (
    <div className="flex flex-wrap items-center gap-3">
      {!sure ? (
        <button type="button" disabled={pending || count === 0} onClick={() => setSure(true)} className="rounded-xl bg-rose-600 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-40">
          Block all {count} others
        </button>
      ) : (
        <>
          <span className="text-sm text-slate-700">Block sign-in for {count} account{count === 1 ? '' : 's'}? Their data stays.</span>
          <button type="button" disabled={pending} onClick={() => start(async () => {
            const r = await blockUnreviewedTutors()
            setSure(false)
            setMsg(r.ok ? `Blocked ${r.blocked ?? 0}. «Restore access» gives it back any time.` : r.error)
            router.refresh()
          })} className="rounded-xl bg-rose-600 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-40">{pending ? 'Blocking…' : 'Yes, block'}</button>
          <button type="button" onClick={() => setSure(false)} className="text-sm text-slate-500 hover:underline">Cancel</button>
        </>
      )}
      {msg && <span className="text-sm text-emerald-700">{msg}</span>}
    </div>
  )
}
