'use client'

import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { AlertTriangle, ArrowLeft, Flag, Loader2, Plus, Rocket, Trash2, Upload } from 'lucide-react'
import { createSession } from '@/lib/actions/sessions'
import { bulkCreateContentItems, createContentItem, deleteContentItem, updateContentItem } from '@/lib/actions/content-sets'
import { BulkImportModal } from '@/components/tutor/bulk-import-modal'
import { dialoguePathDefinition } from './index'
import { dialoguePathLine, dialoguePathProblems, isEnding, keepDialogueAudio, parseDialoguePathLine, validateDialoguePathItem } from './core'
import type { DialoguePathItem } from './types'

// Dialogue Path editor: one card per step / ending, edited as its line (the
// bulk-import format), checked on blur; the whole path's problems on top.

interface ContentSet { id: string; title: string; mechanic_id: string }
interface RawItem { id: string; position: number; data: Record<string, unknown> }
interface Row { id: string; line: string; data: DialoguePathItem | null; bad: boolean }

const toRow = (i: RawItem): Row => {
  const ok = validateDialoguePathItem(i.data)
  return { id: i.id, line: ok ? dialoguePathLine(i.data as unknown as DialoguePathItem) : '', data: ok ? (i.data as unknown as DialoguePathItem) : null, bad: !ok }
}

const NEW_STEP = { speaker: 'Alex', line: 'Hi! Can I help you?', choices: [{ text: 'Yes, please. I\u2019m looking for…', quality: 'best' }, { text: 'Help me.', quality: 'poor' }] }

export function DialoguePathContentEditor({ set, initialItems }: { set: ContentSet; initialItems: RawItem[] }) {
  const [starting, startTransition] = useTransition()
  const [rows, setRows] = useState<Row[]>(initialItems.map(toRow))
  const [showBulk, setShowBulk] = useState(false)
  const problems = useMemo(() => dialoguePathProblems(rows.map(r => r.data).filter(Boolean)), [rows])

  async function save(r: Row) {
    const parsed = parseDialoguePathLine(r.line)
    const data = parsed ? keepDialogueAudio(r.data, parsed) : null
    if (!data) { setRows(rs => rs.map(x => (x.id === r.id ? { ...x, bad: true } : x))); toast.error('This line doesn\u2019t read as a step or an ending — see the format below'); return }
    setRows(rs => rs.map(x => (x.id === r.id ? { ...x, data, bad: false } : x)))
    try { await updateContentItem(r.id, data as unknown as Record<string, unknown>) } catch { toast.error('Failed to save') }
  }
  async function add(ending: boolean) {
    try {
      const item = await createContentItem(set.id, ending ? { ending: 'good', title: 'It worked out', line: 'What happens in the end.' } : NEW_STEP)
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
    toast.success(`${created.length} line${created.length === 1 ? '' : 's'} added`)
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="space-y-1">
          <Link href="/tutor/content-sets" className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-600">
            <ArrowLeft className="w-3.5 h-3.5" /> Activities
          </Link>
          <h1 className="text-xl font-bold text-slate-800">{set.title}</h1>
          <p className="text-xs text-slate-500">Dialogue Path — a conversation the student steers: at each step they pick a reply and see the reaction. Good replies lift the mood; a reply can jump to another step or an ending.</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button type="button" onClick={() => setShowBulk(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-600 hover:bg-slate-50">
            <Upload className="w-4 h-4" /> Bulk import
          </button>
          <button type="button" onClick={() => add(false)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white">
            <Plus className="w-4 h-4" /> Step
          </button>
          <button type="button" onClick={() => add(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-violet-200 bg-violet-50 hover:bg-violet-100 text-sm font-semibold text-violet-700">
            <Flag className="w-4 h-4" /> Ending
          </button>
          <button type="button" disabled={rows.length === 0 || starting}
            onClick={() => startTransition(async () => { try { await createSession(set.id) } catch { /* redirect expected */ } })}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-semibold text-white">
            {starting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />} Start Session
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 space-y-1">
        <p className="font-semibold text-slate-700">Line format</p>
        <p><code>[#key] [scene: what happens |] Speaker: what they say | *best reply =&gt; reaction | ~ok reply =&gt; reaction | poor reply =&gt; reaction -&gt; key | tip: why the best reply works</code></p>
        <p><code>[#key] end good | Title | what happens</code> (also <code>end ok</code>, <code>end poor</code>). Without a jump the next step follows; when the steps run out, the mood picks the ending.</p>
      </div>

      {problems.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800 space-y-1">
          {problems.map(p => <p key={p} className="flex items-start gap-2"><AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />{p}</p>)}
        </div>
      )}

      {rows.length === 0 && <p className="text-sm text-slate-400 text-center py-10">No steps yet. Add one or use Bulk import.</p>}

      <ul className="space-y-3">
        {rows.map((r, n) => (
          <li key={r.id} className={`group rounded-2xl border p-4 space-y-2 ${r.bad ? 'border-red-300 bg-red-50/40' : r.data && isEnding(r.data) ? 'border-violet-200 bg-violet-50/40' : 'border-slate-200 bg-white'}`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">
                {n + 1} · {r.data ? (isEnding(r.data) ? `Ending (${r.data.ending})` : `Step — ${r.data.choices.length} replies`) : 'Not readable'}
                {r.data?.key ? <span className="ml-1 text-violet-500">#{r.data.key}</span> : null}
                {r.data && !isEnding(r.data) && (r.data.audio_url || r.data.choices.some(c => c.audio_url)) ? <span className="ml-1" title="Has recordings">🔊</span> : null}
              </span>
              <button type="button" onClick={() => remove(r.id)} aria-label="Delete"
                className="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-red-500 transition-opacity"><Trash2 className="w-4 h-4" /></button>
            </div>
            <textarea value={r.line} rows={3} onChange={e => setRows(rs => rs.map(x => (x.id === r.id ? { ...x, line: e.target.value } : x)))}
              onBlur={() => save(rows.find(x => x.id === r.id) ?? r)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-violet-300 focus:border-violet-400" />
            {r.data && !isEnding(r.data) && (
              <ul className="text-xs space-y-0.5">
                {r.data.choices.map((c, ci) => (
                  <li key={ci} className={c.quality === 'best' ? 'text-emerald-700' : c.quality === 'ok' ? 'text-amber-700' : 'text-red-600'}>
                    {c.quality === 'best' ? '★' : c.quality === 'ok' ? '◐' : '✕'} {c.text}{c.reaction ? <span className="text-slate-400"> — {c.reaction}</span> : null}{c.go ? <span className="text-violet-500"> → #{c.go}</span> : null}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>

      {showBulk && dialoguePathDefinition.bulkImport && (
        <BulkImportModal config={dialoguePathDefinition.bulkImport} onImport={bulkImport} onClose={() => setShowBulk(false)} />
      )}
    </div>
  )
}
