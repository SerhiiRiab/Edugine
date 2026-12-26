'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { ArrowLeft, Loader2, Plus, Rocket, Trash2, Upload } from 'lucide-react'
import { createSession } from '@/lib/actions/sessions'
import { bulkCreateContentItems, createContentItem, deleteContentItem, updateContentItem } from '@/lib/actions/content-sets'
import { BulkImportModal } from '@/components/tutor/bulk-import-modal'
import type { BulkImportConfig } from '@/lib/mechanics/types'

// A plain editor for mechanics whose item is a few text fields (Odd One Out,
// Word Formation, Rephrase): one card per item, saved on blur when valid.

export interface SimpleField { key: string; label: string; hint?: string; wide?: boolean }
type Values = Record<string, string>

interface Props {
  set: { id: string; title: string; mechanic_id: string }
  initialItems: Array<{ id: string; position: number; data: Record<string, unknown> }>
  blurb: string
  noun: string
  fields: SimpleField[]
  fromData: (data: Record<string, unknown>) => Values
  /** null = not valid yet (not saved). */
  toData: (v: Values) => Record<string, unknown> | null
  newItem: Record<string, unknown>
  invalidHint: string
  bulkImport?: BulkImportConfig
}

export function SimpleItemsEditor({ set, initialItems, blurb, noun, fields, fromData, toData, newItem, invalidHint, bulkImport }: Props) {
  const [starting, startTransition] = useTransition()
  const [rows, setRows] = useState(initialItems.map(i => ({ id: i.id, v: fromData(i.data) })))
  const [showBulk, setShowBulk] = useState(false)

  const edit = (id: string, key: string, value: string) =>
    setRows(rs => rs.map(r => (r.id === id ? { ...r, v: { ...r.v, [key]: value } } : r)))
  async function save(id: string) {
    const r = rows.find(x => x.id === id)
    if (!r) return
    const data = toData(r.v)
    if (!data) { toast.error(invalidHint); return }
    try { await updateContentItem(id, data) } catch { toast.error('Failed to save') }
  }
  async function add() {
    try {
      const item = await createContentItem(set.id, newItem)
      setRows(rs => [...rs, { id: item.id, v: fromData(item.data) }])
    } catch { toast.error('Failed to add') }
  }
  async function remove(id: string) {
    setRows(rs => rs.filter(r => r.id !== id))
    try { await deleteContentItem(id) } catch { toast.error('Failed to delete') }
  }
  async function bulk(items: Record<string, unknown>[]) {
    const created = await bulkCreateContentItems(set.id, items)
    setRows(rs => [...rs, ...created.map(c => ({ id: c.id, v: fromData(c.data as Record<string, unknown>) }))])
    setShowBulk(false)
    toast.success(`${created.length} ${noun}${created.length === 1 ? '' : 's'} added`)
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="space-y-1">
          <Link href="/tutor/content-sets" className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-600">
            <ArrowLeft className="w-3.5 h-3.5" /> Activities
          </Link>
          <h1 className="text-xl font-bold text-slate-800">{set.title}</h1>
          <p className="text-xs text-slate-500">{blurb}</p>
        </div>
        <div className="flex gap-2">
          {bulkImport && (
            <button type="button" onClick={() => setShowBulk(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-600 hover:bg-slate-50">
              <Upload className="w-4 h-4" /> Bulk import
            </button>
          )}
          <button type="button" onClick={add}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white">
            <Plus className="w-4 h-4" /> Add
          </button>
          <button type="button" disabled={rows.length === 0 || starting}
            onClick={() => startTransition(async () => { try { await createSession(set.id) } catch { /* redirect expected */ } })}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-semibold text-white">
            {starting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />} Start Session
          </button>
        </div>
      </div>

      {rows.length === 0 && <p className="text-sm text-slate-400 text-center py-10">Nothing yet. Add one or use Bulk import.</p>}

      <ul className="space-y-3">
        {rows.map((r, n) => (
          <li key={r.id} className="group rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-400">{n + 1}</span>
              <button type="button" onClick={() => remove(r.id)} aria-label="Delete"
                className="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-red-500 transition-opacity"><Trash2 className="w-4 h-4" /></button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {fields.map(f => (
                <label key={f.key} className={`block space-y-1 ${f.wide ? 'sm:col-span-2' : ''}`}>
                  <span className="text-xs font-semibold text-slate-600">{f.label}{f.hint && <span className="font-normal text-slate-400"> {f.hint}</span>}</span>
                  <input value={r.v[f.key] ?? ''} onChange={e => edit(r.id, f.key, e.target.value)} onBlur={() => save(r.id)} className={INPUT} />
                </label>
              ))}
            </div>
          </li>
        ))}
      </ul>

      {showBulk && bulkImport && <BulkImportModal config={bulkImport} onImport={bulk} onClose={() => setShowBulk(false)} />}
    </div>
  )
}

const INPUT = 'w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 focus:border-violet-400'
