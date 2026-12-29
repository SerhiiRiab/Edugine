'use client'

import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { AlertTriangle, ArrowLeft, Briefcase, Loader2, Plus, Rocket, Trash2, Upload } from 'lucide-react'
import { createSession } from '@/lib/actions/sessions'
import { bulkCreateContentItems, createContentItem, deleteContentItem, updateContentItem } from '@/lib/actions/content-sets'
import { BulkImportModal } from '@/components/tutor/bulk-import-modal'
import { caseStudyDefinition } from './index'
import { caseStudyLine, caseStudyProblems, isCase, parseCaseStudyLine, validateCaseStudyItem } from './core'
import type { CaseStudyItem } from './types'

// Case Study editor: one card for the case and one per stage, each edited as
// its line (the bulk-import format), checked on blur; problems on top.

interface ContentSet { id: string; title: string; mechanic_id: string }
interface RawItem { id: string; position: number; data: Record<string, unknown> }
interface Row { id: string; line: string; data: CaseStudyItem | null; bad: boolean }

const toRow = (i: RawItem): Row => {
  const ok = validateCaseStudyItem(i.data)
  return { id: i.id, line: ok ? caseStudyLine(i.data as unknown as CaseStudyItem) : '', data: ok ? (i.data as unknown as CaseStudyItem) : null, bad: !ok }
}

const NEW_STAGE = { kind: 'stage', title: 'Weigh the options', task: 'Compare the options. Which one is best and why?', phrases: ['On the one hand…', 'The risk is…'] }
const NEW_CASE = { kind: 'case', title: 'The case', situation: 'What happened, who is involved and what has to be decided.' }

export function CaseStudyContentEditor({ set, initialItems }: { set: ContentSet; initialItems: RawItem[] }) {
  const [starting, startTransition] = useTransition()
  const [rows, setRows] = useState<Row[]>(initialItems.map(toRow))
  const [showBulk, setShowBulk] = useState(false)
  const problems = useMemo(() => caseStudyProblems(rows.map(r => r.data).filter(Boolean)), [rows])

  async function save(r: Row) {
    const data = parseCaseStudyLine(r.line)
    if (!data) { setRows(rs => rs.map(x => (x.id === r.id ? { ...x, bad: true } : x))); toast.error('This line doesn\u2019t read as a case or a stage — see the format below'); return }
    setRows(rs => rs.map(x => (x.id === r.id ? { ...x, data, bad: false } : x)))
    try { await updateContentItem(r.id, data as unknown as Record<string, unknown>) } catch { toast.error('Failed to save') }
  }
  async function add(asCase: boolean) {
    try {
      const item = await createContentItem(set.id, asCase ? NEW_CASE : NEW_STAGE)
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
          <p className="text-xs text-slate-500">Case Study — a work situation the class solves in stages. The case comes first; you open the stages one by one in the lesson, students write notes for each.</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button type="button" onClick={() => setShowBulk(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-600 hover:bg-slate-50">
            <Upload className="w-4 h-4" /> Bulk import
          </button>
          {!rows.some(r => r.data && isCase(r.data)) && (
            <button type="button" onClick={() => add(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-sm font-semibold text-amber-800">
              <Briefcase className="w-4 h-4" /> Case
            </button>
          )}
          <button type="button" onClick={() => add(false)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white">
            <Plus className="w-4 h-4" /> Stage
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
        <p><code>case: Title | the situation | fact: … | fact: … | role: You are …</code> — first, once.</p>
        <p><code>Title | the task | phrases: a; b; c | tip: for you only</code> — one line per stage (2–6), in the order you open them. Students never see the tip.</p>
      </div>

      {problems.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800 space-y-1">
          {problems.map(p => <p key={p} className="flex items-start gap-2"><AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />{p}</p>)}
        </div>
      )}

      {rows.length === 0 && <p className="text-sm text-slate-400 text-center py-10">Nothing yet. Add the case, then the stages — or use Bulk import.</p>}

      <ul className="space-y-3">
        {rows.map((r, n) => (
          <li key={r.id} className={`group rounded-2xl border p-4 space-y-2 ${r.bad ? 'border-red-300 bg-red-50/40' : r.data && isCase(r.data) ? 'border-amber-200 bg-amber-50/40' : 'border-slate-200 bg-white'}`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">
                {n + 1} · {r.data ? (isCase(r.data) ? `The case — ${r.data.facts?.length ?? 0} facts` : `Stage — ${r.data.phrases?.length ?? 0} phrases${r.data.tip ? ', a tip' : ''}`) : 'Not readable'}
              </span>
              <button type="button" onClick={() => remove(r.id)} aria-label="Delete"
                className="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-red-500 transition-opacity"><Trash2 className="w-4 h-4" /></button>
            </div>
            <textarea value={r.line} rows={r.data && isCase(r.data) ? 5 : 3} onChange={e => setRows(rs => rs.map(x => (x.id === r.id ? { ...x, line: e.target.value } : x)))}
              onBlur={() => save(rows.find(x => x.id === r.id) ?? r)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-violet-300 focus:border-violet-400" />
          </li>
        ))}
      </ul>

      {showBulk && caseStudyDefinition.bulkImport && (
        <BulkImportModal config={caseStudyDefinition.bulkImport} onImport={bulkImport} onClose={() => setShowBulk(false)} />
      )}
    </div>
  )
}
