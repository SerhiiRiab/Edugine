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
import { listenQuizDefinition } from './index'
import { clipStarts } from './core'

// Listening Quiz editor: recordings (clips) with their questions. A clip =
// the script (what the recording says), one MP3 / M4A for all its questions,
// and the questions (2–6 options, one right). New questions go to the last
// clip; «New recording» starts another.

interface ContentSet { id: string; title: string; mechanic_id: string }
interface RawItem { id: string; position: number; data: Record<string, unknown> }
interface Row { id: string; question: string; options: string[]; correct: number; audio: string; image: string; script: string }

function toRow(i: RawItem): Row {
  const options = Array.isArray(i.data.options) ? (i.data.options as unknown[]).map(String) : ['', '']
  return {
    id: i.id,
    question: String(i.data.question ?? ''),
    options,
    correct: Number.isInteger(i.data.correctIndex) ? (i.data.correctIndex as number) : 0,
    audio: isLessonAudioUrl(i.data.audio_url) ? i.data.audio_url : '',
    image: isLessonImageUrl(i.data.image_url) ? i.data.image_url : '',
    script: typeof i.data.script === 'string' ? i.data.script : '',
  }
}

function toData(r: Row, startsClip: boolean): Record<string, unknown> {
  const options = r.options.map(o => o.trim())
  const d: Record<string, unknown> = { question: r.question.trim(), options, correctIndex: Math.min(r.correct, options.length - 1) }
  if (r.audio) d.audio_url = r.audio
  if (r.image) d.image_url = r.image
  if (startsClip) d.script = r.script.trim() || '…'
  return d
}

const NEW_QUESTION = { question: 'New question?', options: ['Right answer', 'Wrong answer'], correctIndex: 0 }

export function ListenQuizContentEditor({ set, initialItems }: { set: ContentSet; initialItems: RawItem[] }) {
  const [starting, startTransition] = useTransition()
  const [rows, setRows] = useState<Row[]>(initialItems.map(toRow))
  const [showBulk, setShowBulk] = useState(false)
  const [uploading, setUploading] = useState<string | null>(null)
  const fileFor = useRef<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const starts = clipStarts(rows)
  const clips = [...new Set(starts)].map(s => ({ start: s, rows: rows.filter((_, i) => starts[i] === s) }))

  function edit(id: string, patch: Partial<Row>) {
    setRows(rs => rs.map(r => (r.id === id ? { ...r, ...patch } : r)))
  }

  async function save(row: Row) {
    if (!row.question.trim() || row.options.some(o => !o.trim())) return
    const startsClip = rows[0]?.id === row.id || !!row.script.trim()
    try { await updateContentItem(row.id, toData(row, startsClip)) } catch { toast.error('Failed to save') }
  }

  async function saveWith(id: string, patch: Partial<Row>) {
    const row = rows.find(r => r.id === id)
    if (!row) return
    const next = { ...row, ...patch }
    edit(id, patch)
    await save(next)
  }

  async function addQuestion() {
    const last = rows[rows.length - 1]
    try {
      const item = await createContentItem(set.id, { ...NEW_QUESTION, ...(last?.audio ? { audio_url: last.audio } : {}), ...(last ? {} : { script: 'Name: …' }) })
      setRows(rs => [...rs, toRow(item as RawItem)])
    } catch { toast.error('Failed to add') }
  }

  async function addClip() {
    try {
      const item = await createContentItem(set.id, { ...NEW_QUESTION, script: 'Name: …' })
      setRows(rs => [...rs, toRow(item as RawItem)])
    } catch { toast.error('Failed to add') }
  }

  async function remove(id: string) {
    const n = rows.findIndex(r => r.id === id)
    const row = rows[n]
    const next = rows[n + 1]
    setRows(rs => rs.filter(r => r.id !== id))
    try {
      await deleteContentItem(id)
      // Deleting a clip's first question: the next one in the clip takes its script.
      if (row?.script.trim() && next && !next.script.trim()) await saveWith(next.id, { script: row.script })
    } catch { toast.error('Failed to delete') }
  }

  async function bulkImport(items: Record<string, unknown>[]) {
    const created = await bulkCreateContentItems(set.id, items)
    setRows(rs => [...rs, ...created.map(c => toRow(c as RawItem))])
    setShowBulk(false)
    toast.success(`${created.length} question${created.length === 1 ? '' : 's'} added`)
  }

  async function setClipAudio(start: number, url: string) {
    const ids = rows.filter((_, i) => starts[i] === start).map(r => r.id)
    setRows(rs => rs.map(r => (ids.includes(r.id) ? { ...r, audio: url } : r)))
    for (const id of ids) {
      const r = rows.find(x => x.id === id)
      if (r) await save({ ...r, audio: url })
    }
  }

  async function upload(file: File) {
    const id = fileFor.current
    if (!id) return
    const start = rows.findIndex(r => r.id === id)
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
      await setClipAudio(start, bucket.getPublicUrl(path).data.publicUrl)
      toast.success('Recording saved')
    } catch (err) {
      toast.error(`Could not upload the recording${err instanceof Error && err.message ? `: ${err.message}` : ''}`)
    } finally {
      setUploading(null)
    }
  }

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
          <p className="text-xs text-slate-500">Listening Quiz — students hear a recording and answer questions about it.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setShowBulk(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-600 hover:bg-slate-50">
            <Upload className="w-4 h-4" /> Bulk import
          </button>
          <button type="button" disabled={rows.length === 0 || starting}
            onClick={() => startTransition(async () => { try { await createSession(set.id) } catch { /* redirect expected */ } })}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-semibold text-white">
            {starting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />} Start Session
          </button>
        </div>
      </div>

      {rows.length === 0 && (
        <p className="text-sm text-slate-400 text-center py-10">No recordings yet. Add one or use Bulk import.</p>
      )}

      {clips.map((clip, c) => {
        const head = clip.rows[0]
        return (
          <section key={head.id} className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-400">Recording {c + 1}</p>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600">Script <span className="font-normal text-slate-400">what the recording says, «Name: line» per line — students never see it</span></span>
                <textarea value={head.script} rows={4} onChange={e => edit(head.id, { script: e.target.value })} onBlur={() => save(head)} className={INPUT} />
              </label>
              <div className="flex items-center gap-2 flex-wrap">
                {head.audio ? (
                  <>
                    <audio controls preload="none" src={head.audio} className="h-9" />
                    <button type="button" onClick={() => { fileFor.current = head.id; fileInput.current?.click() }} disabled={uploading === head.id}
                      className="text-xs font-semibold text-slate-500 hover:text-violet-600">Replace</button>
                    <button type="button" onClick={() => setClipAudio(clip.start, '')} aria-label="Remove recording"
                      className="text-slate-300 hover:text-red-500"><X className="w-4 h-4" /></button>
                  </>
                ) : (
                  <>
                    <button type="button" onClick={() => { fileFor.current = head.id; fileInput.current?.click() }} disabled={uploading === head.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashed border-slate-300 text-xs font-semibold text-slate-600 hover:border-violet-400 hover:text-violet-600 disabled:opacity-50">
                      {uploading === head.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mic className="w-3.5 h-3.5" />}
                      Upload recording (MP3 / M4A)
                    </button>
                    <span className="text-xs text-amber-700">No recording: you read the script aloud live; homework and tests leave it out.</span>
                  </>
                )}
              </div>
            </div>

            <ImageUploadField key={`img-${head.id}`} label="Picture for this recording" initialUrl={head.image || null}
              onSave={async url => { await saveWith(head.id, { image: url ?? '' }); return {} }} />

            <ol className="space-y-3">
              {clip.rows.map(r => (
                <li key={r.id} className="group rounded-xl border border-slate-100 bg-slate-50 p-3 space-y-2">
                  <div className="flex items-start gap-2">
                    <input value={r.question} onChange={e => edit(r.id, { question: e.target.value })} onBlur={() => save(r)}
                      placeholder="Question" className={INPUT} />
                    <button type="button" onClick={() => remove(r.id)} aria-label="Delete question"
                      className="mt-2 opacity-0 group-hover:opacity-100 text-slate-300 hover:text-red-500 transition-opacity">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  {r.options.map((o, k) => (
                    <div key={k} className="flex items-center gap-2 pl-2">
                      <input type="radio" name={`correct-${r.id}`} checked={r.correct === k} onChange={() => saveWith(r.id, { correct: k })}
                        aria-label="Right answer" />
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
            </ol>
            {c === clips.length - 1 && (
              <button type="button" onClick={addQuestion}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-600 hover:underline">
                <Plus className="w-4 h-4" /> Question
              </button>
            )}
          </section>
        )
      })}

      <button type="button" onClick={addClip}
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white">
        <Plus className="w-4 h-4" /> New recording
      </button>

      {showBulk && listenQuizDefinition.bulkImport && (
        <BulkImportModal config={listenQuizDefinition.bulkImport} onImport={bulkImport} onClose={() => setShowBulk(false)} />
      )}
    </div>
  )
}

const INPUT = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 focus:border-violet-400'
