'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { FileUp, X } from 'lucide-react'
import { importLessonFromJson } from '@/lib/actions/lesson-import'
import type { ImportError } from '@/lib/lesson-import/core'

interface Summary {
  title: string
  level: string | null
  map_codes: string[] | null
  activities: { title: string; mechanic: string; mode: string; items: number }[]
}

function where(e: ImportError): string {
  const parts = [
    e.activity ? `Activity ${e.activity}` : 'Lesson',
    e.line ? `line ${e.line}` : e.item ? `item ${e.item}` : '',
  ].filter(Boolean)
  return parts.join(', ')
}

/** «Import lesson (JSON)»: the API format as a file, checked first (dry run), then saved as a private draft. */
export function ImportLessonButton() {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const [text, setText] = useState<string | null>(null)
  const [fileName, setFileName] = useState('')
  const [summary, setSummary] = useState<Summary | null>(null)
  const [errors, setErrors] = useState<ImportError[]>([])
  const [warnings, setWarnings] = useState<string[]>([])
  const [pending, start] = useTransition()

  function reset() {
    setText(null); setSummary(null); setErrors([]); setWarnings([]); setFileName('')
    if (input.current) input.current.value = ''
  }

  async function pick(file: File | undefined) {
    if (!file) return
    const content = await file.text()
    setFileName(file.name)
    setText(content)
    setSummary(null); setErrors([]); setWarnings([])
    start(async () => {
      const res = await importLessonFromJson(content, true)
      setWarnings(res.warnings ?? [])
      if (!res.ok) setErrors(res.errors ?? [])
      else setSummary(res.summary as Summary)
    })
  }

  function save() {
    if (!text) return
    start(async () => {
      const res = await importLessonFromJson(text, false)
      if (!res.ok || !res.lessonId) { setErrors(res.errors ?? []); setSummary(null); return }
      router.push(`/tutor/lessons/${res.lessonId}/edit`)
    })
  }

  return (
    <>
      <button
        type="button"
        onClick={() => input.current?.click()}
        className="flex items-center gap-2 border border-violet-200 text-violet-700 hover:bg-violet-50 font-semibold px-4 py-2.5 rounded-xl transition-colors text-sm"
      >
        <FileUp className="w-4 h-4" />Import lesson (JSON)
      </button>
      <input ref={input} type="file" accept="application/json,.json" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />

      {text !== null && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" onClick={reset}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[85vh] overflow-y-auto p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-800">Import lesson</h2>
                <p className="text-xs text-slate-400 break-all">{fileName}</p>
              </div>
              <button type="button" onClick={reset} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>

            {pending && !summary && errors.length === 0 && <p className="text-sm text-slate-500">Checking…</p>}

            {errors.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-semibold text-red-600">Nothing was imported. Fix these and try again:</p>
                <ul className="text-sm space-y-1">
                  {errors.map((e, i) => (
                    <li key={i} className="bg-red-50 rounded-lg px-3 py-2">
                      <span className="font-semibold text-slate-700">{where(e)}:</span> <span className="text-slate-600">{e.message}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {warnings.map((w, i) => (
              <p key={i} className="text-sm text-amber-700 bg-amber-50 rounded-lg px-3 py-2">{w}</p>
            ))}

            {summary && (
              <div className="space-y-3">
                <p className="text-sm text-slate-700">
                  <span className="font-semibold">{summary.title}</span>
                  {summary.level ? ` · ${summary.level}` : ''}
                  {summary.map_codes?.length ? ` · map codes ${summary.map_codes.join(', ')}` : ''}
                </p>
                <ol className="text-sm text-slate-600 space-y-1 list-decimal list-inside">
                  {summary.activities.map((a, i) => (
                    <li key={i}>{a.title} <span className="text-slate-400">— {a.mechanic}, {a.mode}, {a.items} item{a.items === 1 ? '' : 's'}</span></li>
                  ))}
                </ol>
                <p className="text-xs text-slate-400">The lesson is saved as a private draft.</p>
                <button
                  type="button"
                  onClick={save}
                  disabled={pending}
                  className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white font-semibold text-sm"
                >
                  {pending ? 'Importing…' : 'Import'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
