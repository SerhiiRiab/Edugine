'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarClock, Check } from 'lucide-react'
import { requestMove } from '@/lib/actions/move-requests'
import { moveStatusLabel, type MoveStatus } from '@/lib/schedule/move-requests-core'

// «Попросити перенести» / «Ask to move» on one lesson date (15є): a reason
// and a time that suits, sent to the coordinator. Once sent, the status.

const T = {
  uk: { ask: 'Попросити перенести', why: 'Чому? (необов’язково)', wish: 'Коли зручно замість цього? (необов’язково)', send: 'Надіслати', cancel: 'Скасувати', wishPh: 'напр. четвер після 18:00' },
  en: { ask: 'Ask to move', why: 'Why? (optional)', wish: 'A time that suits instead (optional)', send: 'Send to coordinator', cancel: 'Cancel', wishPh: 'e.g. Thursday after 6 pm' },
}

export function MoveRequestButton({ slotId, date, status, lang }: { slotId: string; date: string; status?: MoveStatus | null; lang: 'uk' | 'en' }) {
  const router = useRouter()
  const t = T[lang]
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [wish, setWish] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  if (status === 'new' || status === 'moved') {
    return <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-700"><Check className="w-3.5 h-3.5" />{moveStatusLabel(status, lang)}</span>
  }
  if (!open) {
    return (
      <span className="inline-flex flex-wrap items-center gap-2">
        {status === 'declined' && <span className="text-xs text-slate-500">{moveStatusLabel(status, lang)}</span>}
        <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800">
          <CalendarClock className="w-3.5 h-3.5" />{t.ask}
        </button>
      </span>
    )
  }
  const field = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300'
  return (
    <form
      onSubmit={e => { e.preventDefault(); start(async () => { setError(null); const r = await requestMove(slotId, date, reason, wish); if (r.ok) { setOpen(false); router.refresh() } else setError(r.error) }) }}
      className="mt-2 w-full space-y-2 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200"
    >
      <label className="block space-y-1 text-xs text-slate-600">{t.why}<textarea value={reason} onChange={e => setReason(e.target.value)} maxLength={500} rows={2} className={field} /></label>
      <label className="block space-y-1 text-xs text-slate-600">{t.wish}<input value={wish} onChange={e => setWish(e.target.value)} maxLength={200} placeholder={t.wishPh} className={field} /></label>
      {error && <p className="text-xs text-rose-600">{error}</p>}
      <div className="flex gap-3">
        <button type="submit" disabled={pending} className="rounded-xl bg-brand-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">{t.send}</button>
        <button type="button" onClick={() => setOpen(false)} className="text-sm text-slate-500 hover:underline">{t.cancel}</button>
      </div>
    </form>
  )
}
