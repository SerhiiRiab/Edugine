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
import { ukCount, UK } from '@/lib/ui/plural-uk'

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
          Запрошення надіслано{email ? <> на <b>{email}</b></> : null}{invite.from ? <> з {invite.from}</> : null}. Вхід — одним натисканням у листі.
        </p>
      ) : (
        <>
          <p className="font-medium text-amber-700">Лист не надіслано.</p>
          {invite.reason && <p className="text-xs text-slate-600 rounded-lg bg-amber-50 px-3 py-2">Причина: {invite.reason}</p>}
        </>
      )}
      <details open={!invite.sent}>
        <summary className="cursor-pointer text-xs text-slate-500">Текст для месенджера</summary>
        <textarea readOnly value={invite.message} rows={4} className={`${inputClass} mt-1 font-mono text-xs`} />
        <button
          type="button"
          className={linkBtn}
          onClick={async () => {
            await navigator.clipboard.writeText(invite.message).catch(() => undefined)
            setCopied(true)
          }}
        >
          {copied ? 'Скопійовано' : 'Копіювати'}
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
        <UserPlus className="h-4 w-4" /> Додати викладача
      </button>
    )
  }

  const r = res?.r
  return (
    <div className="w-full max-w-xl rounded-2xl border border-brand-200 bg-white p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-slate-800">Додати викладача</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Створює акаунт викладача школи й надсилає лист-запрошення (англійською) із входом в одне натискання. Якщо людина вже мала акаунт викладача, її лише позначать викладачем школи.
          </p>
        </div>
        <button type="button" aria-label="Закрити" onClick={() => { setOpen(false); reset() }} className="text-slate-400 hover:text-slate-700">
          <X className="h-5 w-5" />
        </button>
      </div>

      {r?.ok ? (
        <div className="space-y-3">
          {r.kind === 'created' ? (
            <>
              <p className="text-sm text-slate-700"><b>{name.trim()}</b> — доданий(-а) як викладач.</p>
              <TeacherInviteNotice invite={r.invite} email={res?.email} />
            </>
          ) : (
            <p className="text-sm text-slate-700">
              <b>{r.name || res?.email}</b> уже мав(-ла) акаунт викладача. Тепер це викладач школи; лист не надсилали.
            </p>
          )}
          <button type="button" onClick={reset} className="text-sm font-medium text-brand-700 hover:underline">Додати ще викладача</button>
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
              <span className="text-slate-600">Ім’я</span>
              <input value={name} onChange={e => setName(e.target.value)} required maxLength={100} className={inputClass} placeholder="Ірина Петренко" />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-slate-600">Email</span>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} required maxLength={254} className={inputClass} placeholder="teacher@example.com" />
            </label>
          </div>
          {r && !r.ok && r.kind === 'error' && <p className="text-sm text-rose-600">{r.error}</p>}
          {r && !r.ok && r.kind === 'already' && (
            <p className="text-sm text-slate-700 rounded-lg bg-slate-50 p-3">
              <b>{r.name || res?.email}</b> — уже працівник школи. Нічого не змінилося.
            </p>
          )}
          <button
            type="submit"
            disabled={pending || name.trim().length < 2 || !email.trim()}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-40"
          >
            {pending ? 'Додаю…' : 'Додати й надіслати запрошення'}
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
      if (!out.ok) setError(out.error ?? 'Щось пішло не так.')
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
            Надіслати запрошення
          </button>
        )}
        {p.school && p.canDisable && !confirming && (
          <button type="button" disabled={pending} className="text-xs font-medium text-rose-700 hover:underline" onClick={() => setConfirming(true)}>
            Вимкнути доступ
          </button>
        )}
        {!p.school && p.canDisable && (
          <button type="button" disabled={pending} className={linkBtn} onClick={() => run(() => enableTeacher(p.id), 'Позначено нашим викладачем: доступ повернуто.')}>
            Це наш викладач
          </button>
        )}
        {!p.school && p.canDisable && (
          <button
            type="button"
            disabled={pending}
            className={p.blocked ? linkBtn : 'text-xs font-medium text-rose-700 hover:underline'}
            onClick={() => run(() => setTeacherBlocked(p.id, !p.blocked), p.blocked ? 'Доступ відновлено.' : 'Sign-in blocked. Data is kept.')}
          >
            {p.blocked ? 'Відновити доступ' : 'Заблокувати вхід'}
          </button>
        )}
      </div>

      {confirming && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 space-y-2 text-xs text-slate-700 max-w-sm">
          <p>
            <b>{p.name}</b> перестає бути викладачем школи: без студентів школи, груп і спільних програм. Звичайний кабінет викладача лишається (за потреби потім заблокуйте вхід).
          </p>
          {hasStudents && (
            <label className="block space-y-1">
              <span>
                Передати {p.mainStudents > 0 && <>{ukCount(p.mainStudents, UK.student)}</>}
                {p.mainStudents > 0 && p.groups > 0 && ' і '}
                {p.groups > 0 && <>{ukCount(p.groups, UK.group)}</>} (і відкриті заявки на пробний) кому:
              </span>
              <select value={to} onChange={e => setTo(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm">
                <option value="">Нікому (лишити без викладача)</option>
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
                    setNote(`Доступ вимкнено. Передано: студентів — ${m.students}, груп — ${m.groups}, заявок на пробний — ${m.trials}.`)
                  }
                  return out
                })
              }
            >
              {pending ? 'Зберігаю…' : 'Вимкнути доступ'}
            </button>
            <button type="button" className="text-slate-500 hover:underline" onClick={() => setConfirming(false)}>Скасувати</button>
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
          Заблокувати всіх {count} інших
        </button>
      ) : (
        <>
          <span className="text-sm text-slate-700">Заблокувати вхід для {ukCount(count, UK.account)}? Їхні дані лишаться.</span>
          <button type="button" disabled={pending} onClick={() => start(async () => {
            const r = await blockUnreviewedTutors()
            setSure(false)
            setMsg(r.ok ? `Заблоковано: ${r.blocked ?? 0}. «Відновити доступ» повертає його будь-коли.` : r.error)
            router.refresh()
          })} className="rounded-xl bg-rose-600 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-40">{pending ? 'Блокую…' : 'Yes, block'}</button>
          <button type="button" onClick={() => setSure(false)} className="text-sm text-slate-500 hover:underline">Скасувати</button>
        </>
      )}
      {msg && <span className="text-sm text-emerald-700">{msg}</span>}
    </div>
  )
}
