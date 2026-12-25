'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { ArrowLeft, Loader2, Plus, Rocket, Trash2, Upload } from 'lucide-react'
import { createSession } from '@/lib/actions/sessions'
import { bulkCreateContentItems, createContentItem, deleteContentItem, updateContentItem } from '@/lib/actions/content-sets'
import { BulkImportModal } from '@/components/tutor/bulk-import-modal'
import { useTheWordDefinition } from './index'

// Use the Word editor: one row per card — the word / phrase and the task.

interface ContentSet { id: string; title: string; mechanic_id: string }
interface RawItem { id: string; position: number; data: Record<string, unknown> }
interface Row { id: string; word: string; task: string }

const toRow = (i: RawItem): Row => ({ id: i.id, word: String(i.data.word ?? ''), task: String(i.data.task ?? '') })

export function UseTheWordContentEditor({ set, initialItems }: { set: ContentSet; initialItems: RawItem[] }) {
  const [starting, startTransition] = useTransition()
  const [rows, setRows] = useState<Row[]>(initialItems.map(toRow))
  const [showBulk, setShowBulk] = useState(false)

  const edit = (id: string, patch: Partial<Row>) => setRows(rs => rs.map(r => (r.id === id ? { ...r, ...patch } : r)))
  async function save(r: Row) {
    if (!r.word.trim() || !r.task.trim()) return
    try { await updateContentItem(r.id, { word: r.word.trim(), task: r.task.trim() }) } catch { toast.error('Failed to save') }
  }
  async function add() {
    try {
      const item = await createContentItem(set.id, { word: 'new word', task: 'Use it in a sentence about yourself.' })
      setRows(rs => [...rs, toRow(item as RawItem)])
    } catch { toast.error('Failed to add') }
  }
  async function remove(id: string) {
    setRows(rs => rs.filter(r => r.id !== id))
    try { await deleteContentItem(id) } catch { toast.error('Failed to delete') }
  }
  async function bulkImport(items: Record<string, unknown>[]) {
    const created = await bulkCreateContentItems(set.id, items)
    setRows(rs => [...rs, ...created.map(c => toRow(c as RawItem))])
    setShowBulk(false)
    toast.success(`${created.length} card${created.length === 1 ? '' : 's'} added`)
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-1">
          <Link href="/tutor/content-sets" className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-600">
            <ArrowLeft className="w-3.5 h-3.5" /> Activities
          </Link>
          <h1 className="text-xl font-bold text-slate-800">{set.title}</h1>
          <p className="text-xs text-slate-500">Use the Word — each card shows a word or phrase and a task; students answer aloud with it. No scoring.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setShowBulk(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-600 hover:bg-slate-50">
            <Upload className="w-4 h-4" /> Bulk import
          </button>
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

      {rows.length === 0 && <p className="text-sm text-slate-400 text-center py-10">No cards yet. Add one or use Bulk import.</p>}

      <ul className="space-y-3">
        {rows.map((r, n) => (
          <li key={r.id} className="group rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">{n + 1}</span>
              <button type="button" onClick={() => remove(r.id)} aria-label="Delete"
                className="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-red-500 transition-opacity"><Trash2 className="w-4 h-4" /></button>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600">Word or phrase</span>
              <input value={r.word} onChange={e => edit(r.id, { word: e.target.value })} onBlur={() => save(r)} className={INPUT} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600">Task</span>
              <textarea rows={2} value={r.task} onChange={e => edit(r.id, { task: e.target.value })} onBlur={() => save(r)} className={INPUT} />
            </label>
          </li>
        ))}
      </ul>

      {showBulk && useTheWordDefinition.bulkImport && (
        <BulkImportModal config={useTheWordDefinition.bulkImport} onImport={bulkImport} onClose={() => setShowBulk(false)} />
      )}
    </div>
  )
}

const INPUT = 'w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 focus:border-violet-400'
