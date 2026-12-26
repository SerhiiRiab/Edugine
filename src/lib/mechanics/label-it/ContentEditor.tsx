'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { ArrowLeft, ImagePlus, Loader2, Move, Rocket, Trash2, Upload } from 'lucide-react'
import { createSession } from '@/lib/actions/sessions'
import { bulkCreateContentItems, createContentItem, deleteContentItem, reorderContentItems, updateContentItem } from '@/lib/actions/content-sets'
import { BulkImportModal } from '@/components/tutor/bulk-import-modal'
import { ImageUploadField } from '@/components/tutor/image-upload-field'
import { labelItDefinition } from './index'
import { labelItPictures } from './core'
import { LabelPicture } from './picture'
import type { LabelItItem } from './types'

// Label It editor: per picture — upload it, then click on it to add a point
// (or «Move» a point and click its new place); each point has its word.
// Picture settings (picture, «students type», extra words) live on the
// picture's first point.

interface ContentSet { id: string; title: string; mechanic_id: string }
interface RawItem { id: string; position: number; data: Record<string, unknown> }
interface Row { id: string; data: LabelItItem }

const PICTURE_KEYS = ['image_url', 'type', 'extras'] as const
const toRow = (i: RawItem): Row => ({ id: i.id, data: i.data as unknown as LabelItItem })

function clean(d: LabelItItem, isStart: boolean, first: boolean): Record<string, unknown> {
  const out: Record<string, unknown> = { text: d.text.trim(), x: d.x, y: d.y }
  if (isStart && !first) out.new_picture = true
  if (isStart) {
    if (d.image_url) out.image_url = d.image_url
    if (d.type) out.type = true
    if (d.extras?.length) out.extras = d.extras
  }
  return out
}

export function LabelItContentEditor({ set, initialItems }: { set: ContentSet; initialItems: RawItem[] }) {
  const [starting, startTransition] = useTransition()
  const [rows, setRows] = useState<Row[]>(initialItems.map(toRow))
  const [moving, setMoving] = useState<string | null>(null)
  const [showBulk, setShowBulk] = useState(false)
  const pictures = labelItPictures(rows.map(r => r.data))

  const edit = (id: string, patch: Partial<LabelItItem>) =>
    setRows(rs => rs.map(r => (r.id === id ? { ...r, data: { ...r.data, ...patch } } : r)))

  async function persist(id: string, data: LabelItItem) {
    const idx = rows.findIndex(r => r.id === id)
    const isStart = idx === 0 || data.new_picture === true
    if (!data.text.trim()) return
    try { await updateContentItem(id, clean(data, isStart, idx === 0)) } catch { toast.error('Failed to save') }
  }
  const saveRow = (id: string, patch: Partial<LabelItItem> = {}) => {
    const r = rows.find(x => x.id === id)
    if (!r) return
    const data = { ...r.data, ...patch }
    edit(id, patch)
    void persist(id, data)
  }

  /** Adds a point at the end of picture `p` (null = a new picture). */
  async function addPoint(p: number | null, x = 50, y = 50) {
    const data: Record<string, unknown> = { text: 'word', x, y }
    if (p === null && rows.length > 0) data.new_picture = true
    try {
      const item = await createContentItem(set.id, data)
      const row = toRow(item as RawItem)
      let next = [...rows, row]
      if (p !== null) {
        const pic = pictures[p]
        const after = pic.points[pic.points.length - 1]
        next = [...rows.slice(0, after + 1), row, ...rows.slice(after + 1)]
        if (after + 1 < rows.length) await reorderContentItems(next.map(r => r.id))
      }
      setRows(next)
    } catch { toast.error('Failed to add') }
  }

  async function remove(id: string) {
    const idx = rows.findIndex(r => r.id === id)
    const r = rows[idx]
    const isStart = idx === 0 || r.data.new_picture === true
    const next = rows[idx + 1]
    // The picture's settings move to its next point, so the picture survives.
    if (isStart && next && next.data.new_picture !== true) {
      const moved: LabelItItem = { ...next.data, new_picture: idx === 0 ? undefined : true }
      for (const k of PICTURE_KEYS) (moved as unknown as Record<string, unknown>)[k] = r.data[k]
      setRows(rs => rs.map(x => (x.id === next.id ? { ...x, data: moved } : x)).filter(x => x.id !== id))
      try { await updateContentItem(next.id, clean(moved, true, idx === 0)) } catch { toast.error('Failed to save') }
    } else {
      setRows(rs => rs.filter(x => x.id !== id))
    }
    try { await deleteContentItem(id) } catch { toast.error('Failed to delete') }
  }

  async function bulkImport(items: Record<string, unknown>[]) {
    const fixed = rows.length === 0 && items[0] ? [{ ...items[0], new_picture: undefined }, ...items.slice(1)] : items
    const created = await bulkCreateContentItems(set.id, fixed)
    setRows(rs => [...rs, ...created.map(c => toRow(c as RawItem))])
    setShowBulk(false)
    toast.success(`${created.length} point${created.length === 1 ? '' : 's'} added`)
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="space-y-1">
          <Link href="/tutor/content-sets" className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-600">
            <ArrowLeft className="w-3.5 h-3.5" /> Activities
          </Link>
          <h1 className="text-xl font-bold text-slate-800">{set.title}</h1>
          <p className="text-xs text-slate-500">Label It — one picture, numbered points. Students name each point: pick the word from a bank or type it.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setShowBulk(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-600 hover:bg-slate-50">
            <Upload className="w-4 h-4" /> Bulk import
          </button>
          <button type="button" onClick={() => addPoint(null)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white">
            <ImagePlus className="w-4 h-4" /> {rows.length ? 'New picture' : 'Start'}
          </button>
          <button type="button" disabled={rows.length === 0 || starting}
            onClick={() => startTransition(async () => { try { await createSession(set.id) } catch { /* redirect expected */ } })}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-semibold text-white">
            {starting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />} Start Session
          </button>
        </div>
      </div>

      {rows.length === 0 && <p className="text-sm text-slate-400 text-center py-10">No picture yet. Press «Start», upload the picture and click on it to add points.</p>}

      {pictures.map((pic, p) => {
        const head = rows[pic.start]
        const picRows = pic.points.map(i => rows[i])
        const movingIdx = picRows.findIndex(r => r.id === moving)
        return (
          <section key={head.id} className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-700">Picture {pictures.length > 1 ? p + 1 : ''}</h2>
              <span className="text-xs text-slate-400">{picRows.length} point{picRows.length === 1 ? '' : 's'}</span>
            </div>
            <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
              <div className="space-y-2">
                <ImageUploadField key={`${head.id}-img`} label="Picture" initialUrl={head.data.image_url || null}
                  onSave={async url => { saveRow(head.id, { image_url: url ?? undefined }); return {} }} />
                <p className={`text-xs ${moving && movingIdx >= 0 ? 'text-violet-600 font-semibold' : 'text-slate-500'}`}>
                  {moving && movingIdx >= 0 ? `Click the new place for point ${movingIdx + 1}.` : 'Click on the picture to add a point.'}
                </p>
                <LabelPicture dark={false} imageUrl={pic.image_url} points={picRows.map(r => r.data)}
                  current={movingIdx >= 0 ? movingIdx : undefined}
                  labels={picRows.map(r => r.data.text)}
                  onPick={(x, y) => {
                    if (moving && movingIdx >= 0) { saveRow(moving, { x, y }); setMoving(null) }
                    else void addPoint(p, x, y)
                  }}
                  onPoint={k => setMoving(m => (m === picRows[k].id ? null : picRows[k].id))} />
              </div>
              <div className="space-y-3">
                <label className="inline-flex items-center gap-2 text-xs text-slate-600">
                  <input type="checkbox" checked={head.data.type === true} onChange={e => saveRow(head.id, { type: e.target.checked || undefined })} />
                  Students type the words (instead of picking from the bank)
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-600">Extra words in the bank <span className="font-normal text-slate-400">(comma separated)</span></span>
                  <input disabled={head.data.type === true} defaultValue={(head.data.extras ?? []).join(', ')}
                    onBlur={e => saveRow(head.id, { extras: e.target.value.split(',').map(w => w.trim()).filter(Boolean) })} className={INPUT} />
                </label>
                <ol className="space-y-1.5">
                  {picRows.map((r, k) => (
                    <li key={r.id} className={`group flex items-center gap-2 rounded-lg ${moving === r.id ? 'bg-violet-50' : ''}`}>
                      <span className="w-6 h-6 shrink-0 rounded-full bg-slate-800 text-white text-xs font-bold flex items-center justify-center">{k + 1}</span>
                      <input value={r.data.text} aria-label={`Word for point ${k + 1}`}
                        onChange={e => edit(r.id, { text: e.target.value })} onBlur={() => persist(r.id, r.data)} className={INPUT} />
                      <button type="button" onClick={() => setMoving(m => (m === r.id ? null : r.id))} aria-label="Move the point" title="Move: then click the new place"
                        className={`p-1 ${moving === r.id ? 'text-violet-600' : 'text-slate-300 hover:text-slate-600'}`}><Move className="w-4 h-4" /></button>
                      <button type="button" onClick={() => remove(r.id)} aria-label="Delete"
                        className="p-1 text-slate-300 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
                    </li>
                  ))}
                </ol>
                <p className="text-[11px] text-slate-400">Other accepted answers: separate with / (fridge/refrigerator).</p>
              </div>
            </div>
          </section>
        )
      })}

      {showBulk && labelItDefinition.bulkImport && (
        <BulkImportModal config={labelItDefinition.bulkImport} onImport={bulkImport} onClose={() => setShowBulk(false)} />
      )}
    </div>
  )
}

const INPUT = 'w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 focus:border-violet-400 disabled:opacity-50'
