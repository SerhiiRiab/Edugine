'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { ArrowLeft, Loader2, Plus, Rocket, Trash2, Upload } from 'lucide-react'
import { createSession } from '@/lib/actions/sessions'
import { bulkCreateContentItems, createContentItem, deleteContentItem, updateContentItem } from '@/lib/actions/content-sets'
import { BulkImportModal } from '@/components/tutor/bulk-import-modal'
import { translateItDefinition } from './index'
import { SOURCE_LANG, sourceText } from './core'

// Translate It editor: one row per sentence — the sentence in the students'
// language, the English answer, extra tiles, typing instead of tiles, a note.
// Other languages stored in `source` (later localization) are kept on save.

interface ContentSet { id: string; title: string; mechanic_id: string }
interface RawItem { id: string; position: number; data: Record<string, unknown> }
interface Row { id: string; sourceAll: Record<string, string>; source: string; text: string; extras: string; typing: boolean; note: string }

const toRow = (i: RawItem): Row => {
  const all = (i.data.source && typeof i.data.source === 'object' ? i.data.source : {}) as Record<string, string>
  return {
    id: i.id, sourceAll: all, source: sourceText(all), text: String(i.data.text ?? ''),
    extras: Array.isArray(i.data.extras) ? (i.data.extras as string[]).join(', ') : '',
    typing: i.data.tiles === false, note: String(i.data.note ?? ''),
  }
}

const toData = (r: Row): Record<string, unknown> => {
  const extras = r.extras.split(',').map(w => w.trim()).filter(Boolean)
  return {
    source: { ...r.sourceAll, [SOURCE_LANG]: r.source.trim() },
    text: r.text.trim(),
    ...(extras.length ? { extras } : {}),
    ...(r.typing ? { tiles: false } : {}),
    ...(r.note.trim() ? { note: r.note.trim() } : {}),
  }
}

export function TranslateItContentEditor({ set, initialItems }: { set: ContentSet; initialItems: RawItem[] }) {
  const [starting, startTransition] = useTransition()
  const [rows, setRows] = useState<Row[]>(initialItems.map(toRow))
  const [showBulk, setShowBulk] = useState(false)

  const edit = (id: string, patch: Partial<Row>) => setRows(rs => rs.map(r => (r.id === id ? { ...r, ...patch } : r)))
  async function save(r: Row) {
    if (!r.source.trim() || !r.text.trim()) return
    try { await updateContentItem(r.id, toData(r)) } catch { toast.error('Failed to save') }
  }
  async function add() {
    try {
      const item = await createContentItem(set.id, { source: { [SOURCE_LANG]: 'Я живу в Києві.' }, text: 'I live in Kyiv.' })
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
          <p className="text-xs text-slate-500">Translate It — students see the sentence in their language and build it in English from word tiles (the English words + extra ones), or type it.</p>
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

      {rows.length === 0 && <p className="text-sm text-slate-400 text-center py-10">No sentences yet. Add one or use Bulk import.</p>}

      <ul className="space-y-3">
        {rows.map((r, n) => (
          <li key={r.id} className="group rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">{n + 1}</span>
              <button type="button" onClick={() => remove(r.id)} aria-label="Delete"
                className="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-red-500 transition-opacity"><Trash2 className="w-4 h-4" /></button>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600">Sentence to translate <span className="font-normal text-slate-400">(students&apos; language)</span></span>
              <input value={r.source} onChange={e => edit(r.id, { source: e.target.value })} onBlur={() => save(r)} className={INPUT} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600">English <span className="font-normal text-slate-400">(other accepted versions after /)</span></span>
              <input value={r.text} onChange={e => edit(r.id, { text: e.target.value })} onBlur={() => save(r)} className={INPUT} />
            </label>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600">Extra tiles <span className="font-normal text-slate-400">(comma separated)</span></span>
                <input value={r.extras} disabled={r.typing} onChange={e => edit(r.id, { extras: e.target.value })} onBlur={() => save(r)} className={INPUT} />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600">Note <span className="font-normal text-slate-400">(teacher only)</span></span>
                <input value={r.note} onChange={e => edit(r.id, { note: e.target.value })} onBlur={() => save(r)} className={INPUT} />
              </label>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-600">
              <input type="checkbox" checked={r.typing} onChange={e => { const next = { ...r, typing: e.target.checked }; edit(r.id, { typing: e.target.checked }); save(next) }} />
              Students type it instead of building it from tiles
            </label>
          </li>
        ))}
      </ul>

      {showBulk && translateItDefinition.bulkImport && (
        <BulkImportModal config={translateItDefinition.bulkImport} onImport={bulkImport} onClose={() => setShowBulk(false)} />
      )}
    </div>
  )
}

const INPUT = 'w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 focus:border-violet-400 disabled:opacity-50'
