'use client'

import { useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { ArrowLeft, Loader2, Mic, Plus, Rocket, Trash2, Upload, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { createSession } from '@/lib/actions/sessions'
import { bulkCreateContentItems, createContentItem, deleteContentItem, updateContentItem } from '@/lib/actions/content-sets'
import { BulkImportModal } from '@/components/tutor/bulk-import-modal'
import { ImageUploadField } from '@/components/tutor/image-upload-field'
import { isLessonImageUrl } from '@/lib/lesson-images'
import { LESSON_AUDIO_ACCEPT, LESSON_AUDIO_BUCKET, LESSON_AUDIO_MAX_BYTES, isLessonAudioUrl, sniffAudio } from '@/lib/lesson-audio'
import { listenChooseDefinition } from './index'

// Listen & Choose editor: one card per phrase — what the recording says,
// its recording, an optional question, and the options (one right).

interface ContentSet { id: string; title: string; mechanic_id: string }
interface RawItem { id: string; position: number; data: Record<string, unknown> }
interface Row { id: string; text: string; question: string; options: string[]; correct: number; audio: string; image: string }

function toRow(i: RawItem): Row {
  return {
    id: i.id,
    text: String(i.data.text ?? ''),
    question: String(i.data.question ?? ''),
    options: Array.isArray(i.data.options) ? (i.data.options as unknown[]).map(String) : ['', ''],
    correct: Number.isInteger(i.data.correctIndex) ? (i.data.correctIndex as number) : 0,
    audio: isLessonAudioUrl(i.data.audio_url) ? i.data.audio_url : '',
    image: isLessonImageUrl(i.data.image_url) ? i.data.image_url : '',
  }
}

function toData(r: Row): Record<string, unknown> {
  const options = r.options.map(o => o.trim())
  const d: Record<string, unknown> = { text: r.text.trim(), options, correctIndex: Math.min(r.correct, options.length - 1) }
  if (r.question.trim()) d.question = r.question.trim()
  if (r.audio) d.audio_url = r.audio
  if (r.image) d.image_url = r.image
  return d
}

export function ListenChooseContentEditor({ set, initialItems }: { set: ContentSet; initialItems: RawItem[] }) {
  const [starting, startTransition] = useTransition()
  const [rows, setRows] = useState<Row[]>(initialItems.map(toRow))
  const [showBulk, setShowBulk] = useState(false)
  const [uploading, setUploading] = useState<string | null>(null)
  const fileFor = useRef<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const edit = (id: string, patch: Partial<Row>) => setRows(rs => rs.map(r => (r.id === id ? { ...r, ...patch } : r)))

  async function save(row: Row) {
    if (!row.text.trim() || row.options.some(o => !o.trim())) return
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
      const item = await createContentItem(set.id, { text: 'New phrase.', options: ['New phrase.', 'Look-alike phrase.'], correctIndex: 0 })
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
    toast.success(`${created.length} phrase${created.length === 1 ? '' : 's'} added`)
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
          <p className="text-xs text-slate-500">Listen & Choose — students hear each phrase and pick what they heard (or what it means).</p>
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
      {rows.length === 0 && <p className="text-sm text-slate-400 text-center py-10">No phrases yet. Add one or use Bulk import.</p>}

      <ul className="space-y-3">
        {rows.map((r, n) => (
          <li key={r.id} className="group rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">{n + 1}</span>
              <button type="button" onClick={() => remove(r.id)} aria-label="Delete"
                className="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-red-500 transition-opacity"><Trash2 className="w-4 h-4" /></button>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600">Phrase heard <span className="font-normal text-slate-400">what the recording says</span></span>
              <input value={r.text} onChange={e => edit(r.id, { text: e.target.value })} onBlur={() => save(r)} className={INPUT} />
            </label>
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
            <ImageUploadField label="Picture" initialUrl={r.image || null}
              onSave={async url => { await saveWith(r.id, { image: url ?? '' }); return {} }} />
            <input value={r.question} placeholder="Question (optional) — default «What did you hear?»"
              onChange={e => edit(r.id, { question: e.target.value })} onBlur={() => save(r)} className={INPUT} />
            {r.options.map((o, k) => (
              <div key={k} className="flex items-center gap-2 pl-2">
                <input type="radio" name={`correct-${r.id}`} checked={r.correct === k} onChange={() => saveWith(r.id, { correct: k })} aria-label="Right answer" />
                <input value={o} onChange={e => edit(r.id, { options: r.options.map((x, j) => (j === k ? e.target.value : x)) })}
                  onBlur={() => save(r)} className={`${INPUT} ${r.correct === k ? 'border-emerald-300 bg-emerald-50' : ''}`} />
                {r.options.length > 2 && (
                  <button type="button" aria-label="Remove option"
                    onClick={() => saveWith(r.id, { options: r.options.filter((_, j) => j !== k), correct: r.correct > k ? r.correct - 1 : r.correct === k ? 0 : r.correct })}
                    className="text-slate-300 hover:text-red-500"><X className="w-4 h-4" /></button>
                )}
              </div>
            ))}
            {r.options.length < 6 && (
              <button type="button" onClick={() => edit(r.id, { options: [...r.options, ''] })}
                className="ml-8 text-xs font-semibold text-violet-600 hover:underline">+ Option</button>
            )}
          </li>
        ))}
      </ul>

      {showBulk && listenChooseDefinition.bulkImport && (
        <BulkImportModal config={listenChooseDefinition.bulkImport} onImport={bulkImport} onClose={() => setShowBulk(false)} />
      )}
    </div>
  )
}

const INPUT = 'w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 focus:border-violet-400'
