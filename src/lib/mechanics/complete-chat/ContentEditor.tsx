'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { ArrowLeft, Loader2, Plus, Rocket, Trash2, Upload, X } from 'lucide-react'
import { createSession } from '@/lib/actions/sessions'
import { bulkCreateContentItems, createContentItem, deleteContentItem, updateContentItem } from '@/lib/actions/content-sets'
import { BulkImportModal } from '@/components/tutor/bulk-import-modal'
import { completeChatDefinition } from './index'
import { parseChat, readChat, validateCompleteChatItem } from './core'
import { ChatView } from './chat-view'

// Complete the Chat editor: one card per chat — the messages ("Name: text",
// one per line; "You:" = the student), then either reply options (one right)
// or the reply students write.

interface ContentSet { id: string; title: string; mechanic_id: string }
interface RawItem { id: string; position: number; data: Record<string, unknown> }
interface Row { id: string; chat: string; write: boolean; options: string[]; correct: number; answer: string }

const toRow = (i: RawItem): Row => {
  const opts = Array.isArray(i.data.options) ? (i.data.options as string[]) : []
  return {
    id: i.id,
    chat: readChat(i.data.chat).map(m => `${m.me ? 'You' : m.name}: ${m.text}`).join('\n'),
    write: !Array.isArray(i.data.options),
    options: opts.length ? opts : ['', ''],
    correct: Number(i.data.correctIndex ?? 0),
    answer: String(i.data.answer ?? ''),
  }
}

function toData(r: Row): Record<string, unknown> | null {
  const chat = parseChat(r.chat)
  if (!chat) return null
  const data: Record<string, unknown> = r.write
    ? { chat, answer: r.answer.trim() }
    : (() => {
        const kept = r.options.map((o, k) => ({ o: o.trim(), k })).filter(x => x.o)
        const correct = Math.max(0, kept.findIndex(x => x.k === r.correct))
        return { chat, options: kept.map(x => x.o), correctIndex: correct }
      })()
  return validateCompleteChatItem(data) ? data : null
}

export function CompleteChatContentEditor({ set, initialItems }: { set: ContentSet; initialItems: RawItem[] }) {
  const [starting, startTransition] = useTransition()
  const [rows, setRows] = useState<Row[]>(initialItems.map(toRow))
  const [showBulk, setShowBulk] = useState(false)

  const edit = (id: string, patch: Partial<Row>) => setRows(rs => rs.map(r => (r.id === id ? { ...r, ...patch } : r)))
  async function save(r: Row) {
    const data = toData(r)
    if (!data) { toast.error('Not saved: write the chat as "Name: text" lines and give a right reply.'); return }
    try { await updateContentItem(r.id, data) } catch { toast.error('Failed to save') }
  }
  const saveWith = (id: string, patch: Partial<Row>) => {
    const r = rows.find(x => x.id === id)
    if (!r) return
    edit(id, patch)
    void save({ ...r, ...patch })
  }
  async function add() {
    try {
      const item = await createContentItem(set.id, {
        chat: [{ name: 'Sam', text: 'Are you free tonight?' }],
        options: ['Sure, why?', 'Yes, I am free tonight free.'], correctIndex: 0,
      })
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
    toast.success(`${created.length} chat${created.length === 1 ? '' : 's'} added`)
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="space-y-1">
          <Link href="/tutor/content-sets" className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-600">
            <ArrowLeft className="w-3.5 h-3.5" /> Activities
          </Link>
          <h1 className="text-xl font-bold text-slate-800">{set.title}</h1>
          <p className="text-xs text-slate-500">Complete the Chat — students read a short chat and give the next reply: pick it from options or write it.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setShowBulk(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-600 hover:bg-slate-50">
            <Upload className="w-4 h-4" /> Bulk import
          </button>
          <button type="button" onClick={add}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white">
            <Plus className="w-4 h-4" /> Add chat
          </button>
          <button type="button" disabled={rows.length === 0 || starting}
            onClick={() => startTransition(async () => { try { await createSession(set.id) } catch { /* redirect expected */ } })}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-semibold text-white">
            {starting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />} Start Session
          </button>
        </div>
      </div>

      {rows.length === 0 && <p className="text-sm text-slate-400 text-center py-10">No chats yet. Add one or use Bulk import.</p>}

      <ul className="space-y-4">
        {rows.map((r, n) => (
          <li key={r.id} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-400">Chat {n + 1}</span>
              <button type="button" onClick={() => remove(r.id)} aria-label="Delete" className="text-slate-300 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-600">Messages <span className="font-normal text-slate-400">— one per line, «Name: text»; «You:» = the student</span></span>
                  <textarea rows={5} value={r.chat} onChange={e => edit(r.id, { chat: e.target.value })} onBlur={() => save(r)} className={INPUT} />
                </label>
                <div className="flex gap-4 text-xs text-slate-600">
                  <label className="inline-flex items-center gap-1.5"><input type="radio" checked={!r.write} onChange={() => saveWith(r.id, { write: false })} /> Students pick the reply</label>
                  <label className="inline-flex items-center gap-1.5"><input type="radio" checked={r.write} onChange={() => saveWith(r.id, { write: true, answer: r.answer || r.options[r.correct] || '' })} /> Students write it</label>
                </div>
                {r.write ? (
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-600">The reply <span className="font-normal text-slate-400">(other accepted replies after /)</span></span>
                    <input value={r.answer} onChange={e => edit(r.id, { answer: e.target.value })} onBlur={() => save(r)} className={INPUT} />
                  </label>
                ) : (
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-slate-600">Replies <span className="font-normal text-slate-400">— mark the right one</span></span>
                    {r.options.map((o, k) => (
                      <div key={k} className="flex items-center gap-2">
                        <input type="radio" name={`right-${r.id}`} checked={r.correct === k} onChange={() => saveWith(r.id, { correct: k })} aria-label="Right reply" />
                        <input value={o} onChange={e => edit(r.id, { options: r.options.map((x, j) => (j === k ? e.target.value : x)) })} onBlur={() => save(r)} className={INPUT} />
                        {r.options.length > 2 && (
                          <button type="button" aria-label="Remove reply" className="text-slate-300 hover:text-red-500"
                            onClick={() => saveWith(r.id, { options: r.options.filter((_, j) => j !== k), correct: r.correct > k ? r.correct - 1 : r.correct === k ? 0 : r.correct })}>
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                    {r.options.length < 6 && (
                      <button type="button" onClick={() => edit(r.id, { options: [...r.options, ''] })} className="text-xs font-semibold text-violet-600 hover:text-violet-500">+ Reply</button>
                    )}
                  </div>
                )}
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-1">What students see</p>
                <ChatView dark={false} chat={parseChat(r.chat) ?? []} />
              </div>
            </div>
          </li>
        ))}
      </ul>

      {showBulk && completeChatDefinition.bulkImport && (
        <BulkImportModal config={completeChatDefinition.bulkImport} onImport={bulkImport} onClose={() => setShowBulk(false)} />
      )}
    </div>
  )
}

const INPUT = 'w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 focus:border-violet-400'
