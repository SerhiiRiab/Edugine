'use client'

import { useId, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { X } from 'lucide-react'
import { updateLessonMapCodes } from '@/lib/actions/lessons'
import { cleanMapCode, MAX_MAP_CODES, type MapCodeOption } from '@/lib/map/lesson-codes'

/**
 * Competency-map codes of a lesson (`lessons.map_codes`, 094). Hidden from
 * students and the public — unlike Tags. Only codes from the map are taken.
 */
export function LessonMapCodes({
  lessonId,
  initial,
  options,
  onSaving,
  onSaved,
  onError,
}: {
  lessonId: string
  initial: string[]
  options: MapCodeOption[]
  onSaving: () => void
  onSaved: () => void
  onError: () => void
}) {
  const [codes, setCodes] = useState(initial)
  const [input, setInput] = useState('')
  const listId = useId()
  const byCode = useMemo(() => new Map(options.map((o) => [o.code, o])), [options])

  function persist(next: string[]) {
    const prev = codes
    setCodes(next)
    onSaving()
    updateLessonMapCodes(lessonId, next)
      .then((res) => {
        setCodes(res.codes)
        onSaved()
      })
      .catch(() => {
        setCodes(prev)
        onError()
        toast.error('Could not save map codes')
      })
  }

  function add() {
    const parts = input.split(/[\s,;]+/).map(cleanMapCode).filter(Boolean)
    setInput('')
    if (parts.length === 0) return
    const bad = parts.filter((c) => !byCode.has(c))
    if (bad.length > 0) toast.error(`Not a map code: ${bad.join(', ')}`)
    const fresh = parts.filter((c) => byCode.has(c) && !codes.includes(c))
    if (fresh.length === 0) return
    if (codes.length + fresh.length > MAX_MAP_CODES) {
      toast.error(`Up to ${MAX_MAP_CODES} map codes`)
      return
    }
    persist([...codes, ...fresh])
  }

  return (
    <div className="mb-8 p-4 rounded-2xl border border-slate-100 bg-white space-y-3">
      <div>
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Map codes</p>
        <p className="text-xs text-slate-400 mt-1">
          Competency-map skills this lesson really trains (1–4 is typical): a topic like{' '}
          <code>G11</code> or a skill like <code>G11.3</code>. Not shown to students or on public pages.
          List: <code>docs/lesson-codes.md</code>.
        </p>
      </div>
      {codes.length > 0 && (
        <ul className="space-y-1.5">
          {codes.map((code) => {
            const o = byCode.get(code)
            return (
              <li key={code} className="flex items-start gap-2 text-sm">
                <span className="shrink-0 rounded-md bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 font-mono text-xs font-semibold text-emerald-800">
                  {code}
                </span>
                <span className="flex-1 text-slate-600">
                  {o?.label ?? 'not on the map any more'}
                  {o && <span className="ml-1.5 text-xs text-slate-400">{o.isCluster ? 'topic · ' : ''}{o.level}</span>}
                </span>
                <button
                  type="button"
                  onClick={() => persist(codes.filter((c) => c !== code))}
                  className="rounded-full hover:bg-slate-100 p-0.5 text-slate-400"
                  aria-label={`Remove ${code}`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <input
        value={input}
        list={listId}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            add()
          }
        }}
        onBlur={add}
        placeholder={codes.length === 0 ? 'Add a code, e.g. G11.3 (press Enter)' : 'Add another…'}
        className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-700 outline-none
          focus:border-violet-300 placeholder:text-slate-300"
      />
      <datalist id={listId}>
        {options.map((o) => (
          <option key={o.code} value={o.code}>
            {`${o.isCluster ? '— ' : ''}${o.label} (${o.level})`}
          </option>
        ))}
      </datalist>
    </div>
  )
}
