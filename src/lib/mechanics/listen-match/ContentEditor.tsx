'use client'

import { useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { ArrowLeft, Loader2, Mic, Plus, Rocket, Trash2, Upload, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { createSession } from '@/lib/actions/sessions'
import { bulkCreateContentItems, createContentItem, deleteContentItem, updateContentItem } from '@/lib/actions/content-sets'
import { BulkImportModal } from '@/components/tutor/bulk-import-modal'
import { LESSON_AUDIO_ACCEPT, LESSON_AUDIO_BUCKET, LESSON_AUDIO_MAX_BYTES, isLessonAudioUrl, sniffAudio } from '@/lib/lesson-audio'
import { listenMatchDefinition } from './index'

// Listen & Match editor: one row per recording — what it says, what
// students match it with (optional), and the recording.

interface ContentSet { id: string; title: string; mechanic_id: string }
interface RawItem { id: string; position: number; data: Record<string, unknown> }
interface Row { id: string; text: string; match: string; audio: string }

const toRow = (i: RawItem): Row => ({
  id: i.id,
  text: String(i.data.text ?? ''),
  match: String(i.data.match ?? ''),
  audio: isLessonAudioUrl(i.data.audio_url) ? i.data.audio_url : '',
})

function toData(r: Row): Record<string, unknown> {
  const d: Record<string, unknown> = { text: r.text.trim() }
  if (r.match.trim()) d.match = r.match.trim()
  if (r.audio) d.audio_url = r.audio
  return d
}

export function ListenMatchContentEditor({ set, initialItems }: { set: ContentSet; initialItems: RawItem[] }) {
  const [starting, startTransition] = useTransition()
  const [rows, setRows] = useState<Row[]>(initialItems.map(toRow))
  const [showBulk, setShowBulk] = useState(false)
  const [uploading, setUploading] = useState<string | null>(null)
  const fileFor = useRef<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const edit = (id: string, patch: Partial<Row>) => setRows(rs => rs.map(r => (r.id === id ? { ...r, ...patch } : r)))
  async function save(row: Row) {
    if (!row.text.trim()) return
    try { await updateContentItem(row.id, toData(row)) } catch { toast.error('Failed to save') }
  }
  async function saveWith(id: string, patch: Partial<Row>) {
    const row = rows.find(r => r.id === id)
    if (!row) return
    edit(id, patch)
    await save({ ...row, ...patch })
  }
  async function add() {
    try {
      const item = await createContentItem(set.id, { text: 'New phrase' })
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
    toast.success(`${created.length} recording${created.length === 1 ? '' : 's'} added`)
  }
  async function upload(file: File) {
    const id = fileFor.current
    if (!id) return
    if (file.size > LESSON_AUDIO_MAX_BYTES) { toast.error('The recording is larger than 3 MB'); return }
    const kind = sniffAudio(new Uint8Array(await file.slice(0, 16).arrayBuffer()))
    if (!kind) { toast.error('Only MP3 or M4A recordings'); return }
    setUploading(id)
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { toast.error('Your session could not be verified — please try again.'); return }
      const path = `${user.id}/${crypto.randomUUID()}.${kind.ext}`
      const bucket = supabase.storage.from(LESSON_AUDIO_BUCKET)
      const { error } = await bucket.upload(path, file, { contentType: kind.contentType, cacheControl: '31536000' })
      if (error) throw error
      await saveWith(id, { audio: bucket.getPublicUrl(path).data.publicUrl })
      toast.success('Recording saved')
    } catch (err) {
      toast.error(`Could not upload the recording${err instanceof Error && err.message ? `: ${err.message}` : ''}`)
    } finally {
      setUploading(null)
    }
  }

  const missing = rows.filter(r => !r.audio).length

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      <input ref={fileInput} type="file" accept={LESSON_AUDIO_ACCEPT} className="hidden"
        onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) upload(f) }} />
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-1">
          <Link href="/tutor/content-sets" className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-600">
            <ArrowLeft className="w-3.5 h-3.5" /> Activities
          </Link>
          <h1 className="text-xl font-bold text-slate-800">{set.title}</h1>
          <p className="text-xs text-slate-500">Listen & Match — students match every recording with its word or phrase. 3–8 recordings work best.</p>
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

      {missing > 0 && rows.length > 0 && (
        <p className="text-xs rounded-xl bg-amber-50 border border-amber-200 text-amber-800 px-3 py-2">
          {missing} of {rows.length} without a recording. In a live lesson you read those aloud; homework and tests leave them out.
        </p>
      )}
      {rows.length === 0 && <p className="text-sm text-slate-400 text-center py-10">No recordings yet. Add one or use Bulk import.</p>}

      <ul className="space-y-3">
        {rows.map((r, n) => (
          <li key={r.id} className="group rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">{n + 1}</span>
              <button type="button" onClick={() => remove(r.id)} aria-label="Delete"
                className="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-red-500 transition-opacity"><Trash2 className="w-4 h-4" /></button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600">Recording says</span>
                <input value={r.text} onChange={e => edit(r.id, { text: e.target.value })} onBlur={() => save(r)} className={INPUT} />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600">Students match it with <span className="font-normal text-slate-400">optional — else the same words</span></span>
                <input value={r.match} onChange={e => edit(r.id, { match: e.target.value })} onBlur={() => save(r)} className={INPUT} />
              </label>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {r.audio ? (
                <>
                  <audio controls preload="none" src={r.audio} className="h-9" />
                  <button type="button" onClick={() => { fileFor.current = r.id; fileInput.current?.click() }} disabled={uploading === r.id}
                    className="text-xs font-semibold text-slate-500 hover:text-violet-600">Replace</button>
                  <button type="button" onClick={() => saveWith(r.id, { audio: '' })} aria-label="Remove recording"
                    className="text-slate-300 hover:text-red-500"><X className="w-4 h-4" /></button>
                </>
              ) : (
                <button type="button" onClick={() => { fileFor.current = r.id; fileInput.current?.click() }} disabled={uploading === r.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashed border-slate-300 text-xs font-semibold text-slate-600 hover:border-violet-400 hover:text-violet-600 disabled:opacity-50">
                  {uploading === r.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mic className="w-3.5 h-3.5" />}
                  Upload recording (MP3 / M4A)
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>

      {showBulk && listenMatchDefinition.bulkImport && (
        <BulkImportModal config={listenMatchDefinition.bulkImport} onImport={bulkImport} onClose={() => setShowBulk(false)} />
      )}
    </div>
  )
}

const INPUT = 'w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 focus:border-violet-400'
