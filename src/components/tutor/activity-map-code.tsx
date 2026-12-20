'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { updateActivityMapCode } from '@/lib/actions/lessons'
import { isTutorJudgedCode } from '@/lib/map/practice'
import type { MapCodeOption } from '@/lib/map/lesson-codes'

/**
 * One activity's map code (127, plan stage 8) on its card in the lesson
 * editor: the skill a signed-in student's live result counts for on their
 * map. Admins only (the page passes codes only to them).
 */
export function ActivityMapCode({
  lessonId,
  setId,
  code,
  options,
  onChange,
}: {
  lessonId: string
  setId: string
  code: string | null
  options: MapCodeOption[]
  onChange: (code: string | null) => void
}) {
  const [editing, setEditing] = useState(false)
  const [input, setInput] = useState(code ?? '')
  const [saving, setSaving] = useState(false)
  const listId = `map-codes-${setId}`
  const label = code ? options.find((o) => o.code === code)?.label : null

  function save() {
    const next = input.trim().toUpperCase()
    setEditing(false)
    if (next === (code ?? '')) return
    setSaving(true)
    updateActivityMapCode(lessonId, setId, next)
      .then((res) => {
        onChange(res.code)
        setInput(res.code ?? '')
      })
      .catch((e: Error) => {
        setInput(code ?? '')
        toast.error(e.message || 'Could not save the map code')
      })
      .finally(() => setSaving(false))
  }

  if (editing) {
    return (
      <span className="inline-flex items-center gap-1 shrink-0">
        <input
          autoFocus
          value={input}
          list={listId}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); save() }
            if (e.key === 'Escape') { setInput(code ?? ''); setEditing(false) }
          }}
          onBlur={save}
          placeholder="G11.3"
          className="w-24 rounded-md border border-violet-300 px-1.5 py-0.5 font-mono text-xs text-slate-700 outline-none"
        />
        <datalist id={listId}>
          {options.filter((o) => !isTutorJudgedCode(o.code)).map((o) => (
            <option key={o.code} value={o.code}>{`${o.isCluster ? '— ' : ''}${o.label} (${o.level})`}</option>
          ))}
        </datalist>
      </span>
    )
  }

  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      disabled={saving}
      title={code ? `Map: ${label ?? code} — results of signed-in students update this skill` : 'Map code: the skill this activity\'s results update on a student\'s map'}
      className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold border transition-colors ${
        code
          ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:border-emerald-400'
          : 'bg-white border-dashed border-slate-200 text-slate-400 hover:border-violet-300 hover:text-violet-600'
      }`}
    >
      {saving ? '…' : code ?? '+ map'}
    </button>
  )
}
