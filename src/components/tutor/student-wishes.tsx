'use client'

import { useState } from 'react'
import { setWishStatus } from '@/lib/actions/wishes'
import { WISH_STATUSES, WISH_STATUS_LABELS, type WishRow, type WishStatus } from '@/lib/wishes/types'

/** Topics the student asked to work on from their map (121). Staff UI, English. */
export function StudentWishes({ wishes }: { wishes: WishRow[] }) {
  const [rows, setRows] = useState(wishes)
  const [error, setError] = useState('')

  async function change(id: string, status: WishStatus) {
    setError('')
    const prev = rows
    setRows(rs => rs.map(r => (r.id === id ? { ...r, status } : r)))
    const res = await setWishStatus(id, status)
    if (res.error) { setRows(prev); setError(res.error) }
  }

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
      <div>
        <h2 className="text-lg font-semibold text-slate-800">Student&apos;s wishes</h2>
        <p className="text-sm text-slate-500">Topics the student asked to work on from their map («Add to learning plan» / «Go over it at the trial lesson»).</p>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-slate-500">No wishes yet.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {rows.map(w => (
            <li key={w.id} className="py-2 flex flex-wrap items-center justify-between gap-3 text-sm">
              <span className={w.status === 'done' || w.status === 'dismissed' ? 'text-slate-400' : 'text-slate-800'}>
                <span className="text-slate-400">{w.clusterCode}</span> {w.clusterName}
                {w.lessonTitle && <> — lesson «{w.lessonTitle}»</>}
                <span className="text-xs text-slate-400">
                  {' · '}{w.source === 'trial' ? 'for the trial lesson' : 'learning plan'}
                  {' · '}{new Date(w.createdAt).toLocaleDateString('en-GB', { dateStyle: 'medium' })}
                </span>
              </span>
              <select value={w.status} onChange={e => change(w.id, e.target.value as WishStatus)}
                className="text-sm border border-slate-200 rounded-lg px-2 py-1 bg-white">
                {WISH_STATUSES.map(s => <option key={s} value={s}>{WISH_STATUS_LABELS[s]}</option>)}
              </select>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </section>
  )
}
