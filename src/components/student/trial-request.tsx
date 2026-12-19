'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarCheck, CheckCircle2 } from 'lucide-react'
import { requestTrialLesson } from '@/lib/actions/trial'
import {
  CONTACT_LABELS, CONTACT_METHODS, TIME_LABELS, TRIAL_TIMES,
  type ContactMethod, type OwnTrialRequest, type TrialTime,
} from '@/lib/trial/types'
import { prefillNote } from '@/lib/wishes/types'

const PLACEHOLDERS: Record<ContactMethod, string> = {
  telegram: '@нік або номер',
  viber: '+380…',
  whatsapp: '+380…',
  phone: '+380…',
  email: 'you@example.com',
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString('uk-UA', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
}

export function TrialRequestStatus({ request }: { request: OwnTrialRequest }) {
  return (
    <div className="flex gap-3 items-start">
      <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0" />
      <div className="text-sm text-slate-700 space-y-1">
        {request.status === 'scheduled' && request.scheduledAt ? (
          <p className="font-semibold text-slate-800">Пробний урок: {formatDate(request.scheduledAt)}</p>
        ) : (
          <p className="font-semibold text-slate-800">Заявку на пробний урок отримали</p>
        )}
        <p>
          {request.status === 'new'
            ? 'Напишемо вам найближчим часом'
            : request.status === 'contacted'
              ? 'Ми вже зв’язувалися з вами'
              : 'До зустрічі на уроці'}
          {' '}({CONTACT_LABELS[request.contactMethod]}: {request.contact}).
        </p>
      </div>
    </div>
  )
}

/** "Book a free trial lesson" card on the student's map. */
export function TrialRequestCard({ request, defaultEmail }: { request: OwnTrialRequest | null; defaultEmail: string | null }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [method, setMethod] = useState<ContactMethod>('telegram')
  // One value per method: switching Telegram → Viber → email shows what was
  // typed for that method (email starts with the student's own address).
  const [contacts, setContacts] = useState<Partial<Record<ContactMethod, string>>>(() => (defaultEmail ? { email: defaultEmail } : {}))
  const contact = contacts[method] ?? ''
  const setContact = (v: string) => setContacts(c => ({ ...c, [method]: v }))
  const [times, setTimes] = useState<TrialTime[]>([])
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // «Розібрати на пробному уроці» on a map topic (121): the topic goes into
  // the note and the form opens.
  useEffect(() => {
    const onPrefill = (e: Event) => {
      const topic = String((e as CustomEvent).detail ?? '').trim()
      if (!topic) return
      setOpen(true)
      setNote(n => prefillNote(n, topic))
    }
    window.addEventListener('trial-prefill', onPrefill)
    return () => window.removeEventListener('trial-prefill', onPrefill)
  }, [])

  if (request) {
    return (
      <section id="trial" className="bg-white rounded-3xl border border-emerald-200 p-6">
        <TrialRequestStatus request={request} />
      </section>
    )
  }

  function pickMethod(m: ContactMethod) {
    setMethod(m)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const res = await requestTrialLesson({ contactMethod: method, contact, times, note })
    setBusy(false)
    if (res.error) { setError(res.error); return }
    router.refresh()
  }

  return (
    <section id="trial" className="bg-gradient-to-br from-violet-600 to-indigo-600 rounded-3xl p-6 text-white space-y-4">
      <div className="flex gap-3 items-start">
        <CalendarCheck className="w-7 h-7 shrink-0 text-violet-200" />
        <div>
          <h2 className="text-lg font-semibold">Безкоштовний пробний урок</h2>
          <p className="text-violet-100 text-sm mt-1">
            Розберемо ваші наступні кроки з викладачем і перевіримо мовлення — те, чого не бачить тест.
          </p>
        </div>
      </div>

      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="w-full sm:w-auto py-3 px-6 bg-white text-violet-700 hover:bg-violet-50 font-semibold rounded-xl transition-colors"
        >
          Записатися
        </button>
      ) : (
        <form onSubmit={submit} className="bg-white text-slate-800 rounded-2xl p-5 space-y-4">
          <div className="space-y-2">
            <p className="text-sm font-medium">Як з вами зв’язатися?</p>
            <div className="flex flex-wrap gap-2">
              {CONTACT_METHODS.map(m => (
                <button
                  key={m}
                  type="button"
                  onClick={() => pickMethod(m)}
                  className={`px-3 py-1.5 rounded-full border text-sm font-medium transition-colors ${
                    method === m ? 'bg-violet-600 border-violet-600 text-white' : 'border-slate-200 text-slate-600 hover:border-violet-300'
                  }`}
                >
                  {CONTACT_LABELS[m]}
                </button>
              ))}
            </div>
            <input
              type={method === 'email' ? 'email' : 'text'}
              value={contact}
              onChange={e => setContact(e.target.value)}
              placeholder={PLACEHOLDERS[method]}
              maxLength={200}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent"
            />
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">Коли зручно? <span className="text-slate-400 font-normal">(необов’язково)</span></p>
            <div className="flex flex-wrap gap-2">
              {TRIAL_TIMES.map(t => {
                const on = times.includes(t)
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTimes(xs => (on ? xs.filter(x => x !== t) : [...xs, t]))}
                    className={`px-3 py-1.5 rounded-full border text-sm font-medium transition-colors ${
                      on ? 'bg-violet-100 border-violet-300 text-violet-800' : 'border-slate-200 text-slate-600 hover:border-violet-300'
                    }`}
                  >
                    {TIME_LABELS[t]}
                  </button>
                )
              })}
            </div>
          </div>

          <textarea
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder="Коментар (необов’язково): що для вас важливо, коли точно не можете…"
            maxLength={1000}
            rows={2}
            className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent"
          />

          {error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}

          <button
            type="submit"
            disabled={busy || contact.trim().length < 3}
            className="w-full py-3 px-6 bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white font-semibold rounded-xl transition-colors"
          >
            {busy ? 'Надсилаємо…' : 'Надіслати заявку'}
          </button>
        </form>
      )}
    </section>
  )
}
