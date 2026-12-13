'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { ArrowLeft, Loader2, Plus, Rocket, Trash2, Upload } from 'lucide-react'
import { createSession } from '@/lib/actions/sessions'
import { bulkCreateContentItems, createContentItem, deleteContentItem, updateContentItem } from '@/lib/actions/content-sets'
import { BulkImportModal } from '@/components/tutor/bulk-import-modal'
import { sentenceBuilderDefinition } from './index'

// Sentence Builder editor (student tests). One row per sentence: the correct
// sentence (alternatives with "/"), extra tiles, an optional prompt. Item
// codes from a {A2 G14} import tag are shown greyed, as in the other editors.

interface ContentSet { id: string; title: string; mechanic_id: string }
interface RawItem {
  id: string
  position: number
  data: Record<string, unknown>
  item_code?: string | null
  cluster_code?: string | null
}
interface Row { id: string; sentence: string; extras: string; prompt: string; tag: string }

function toRow(i: RawItem): Row {
  const extras = Array.isArray(i.data.extras) ? (i.data.extras as string[]).join(', ') : ''
  return {
    id: i.id,
    sentence: String(i.data.sentence ?? ''),
    extras,
    prompt: String(i.data.prompt ?? ''),
    tag: [i.item_code, i.cluster_code].filter(Boolean).join(' '),
  }
}

function toData(r: Row): Record<string, unknown> {
  const extras = r.extras.split(',').map(w => w.trim()).filter(Boolean)
  return r.prompt.trim() ? { sentence: r.sentence.trim(), extras, prompt: r.prompt.trim() } : { sentence: r.sentence.trim(), extras }
}

export function SentenceBuilderContentEditor({ set, initialItems }: { set: ContentSet; initialItems: RawItem[] }) {
  const [starting, startTransition] = useTransition()
  const [rows, setRows] = useState<Row[]>(initialItems.map(toRow))
  const [showBulk, setShowBulk] = useState(false)

  function edit(id: string, patch: Partial<Row>) {
    setRows(rs => rs.map(r => (r.id === id ? { ...r, ...patch } : r)))
  }

  async function save(row: Row) {
    if (!row.sentence.trim()) return
    try { await updateContentItem(row.id, toData(row)) } catch { toast.error('Failed to save') }
  }

  async function add() {
    try {
      const item = await createContentItem(set.id, { sentence: 'New sentence.', extras: [] })
      setRows(rs => [...rs, toRow(item)])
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
    toast.success(`${created.length} sentence${created.length === 1 ? '' : 's'} added`)
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-1">
          <Link href="/tutor/content-sets" className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-600">
            <ArrowLeft className="w-3.5 h-3.5" /> Activities
          </Link>
          <h1 className="text-xl font-bold text-slate-800">{set.title}</h1>
          <p className="text-xs text-slate-500">
            Sentence Builder — students build the sentence from word tiles; some tiles are extra.
          </p>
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

      {rows.length === 0 && (
        <p className="text-sm text-slate-400 text-center py-10">No sentences yet. Add one or use Bulk import.</p>
      )}

      <ul className="space-y-3">
        {rows.map((r, n) => (
          <li key={r.id} className="group rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">
                {n + 1}{r.tag && <span className="ml-2 font-mono text-slate-300">{`{${r.tag}}`}</span>}
              </span>
              <button type="button" onClick={() => remove(r.id)} aria-label="Delete"
                className="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-red-500 transition-opacity">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            <Field label="Correct sentence" hint="several accepted: separate with /">
              <input value={r.sentence} onChange={e => edit(r.id, { sentence: e.target.value })} onBlur={() => save(r)} className={INPUT} />
            </Field>
            <div className="grid gap-2 sm:grid-cols-2">
              <Field label="Extra words" hint="comma-separated">
                <input value={r.extras} onChange={e => edit(r.id, { extras: e.target.value })} onBlur={() => save(r)} className={INPUT} />
              </Field>
              <Field label="Prompt" hint="optional">
                <input value={r.prompt} onChange={e => edit(r.id, { prompt: e.target.value })} onBlur={() => save(r)} className={INPUT} />
              </Field>
            </div>
          </li>
        ))}
      </ul>

      {showBulk && sentenceBuilderDefinition.bulkImport && (
        <BulkImportModal config={sentenceBuilderDefinition.bulkImport} onImport={bulkImport} onClose={() => setShowBulk(false)} />
      )}
    </div>
  )
}

const INPUT = 'w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 focus:border-violet-400'

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-semibold text-slate-600">
        {label}{hint && <span className="font-normal text-slate-400 ml-1">{hint}</span>}
      </span>
      {children}
    </label>
  )
}
