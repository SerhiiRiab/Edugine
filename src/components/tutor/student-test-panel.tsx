'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { Check, ClipboardCheck, Copy, Loader2 } from 'lucide-react'
import { setLessonStudentTest } from '@/lib/actions/lessons'
import { RECORDED_MECHANICS, SELF_TEST_CONTENT_MECHANICS } from '@/lib/self-test/grading'

// Coordinator/admin only (the editor doesn't render this for tutors).
// Makes the lesson a self-paced student test at /test/<slug>; visibility is a
// separate setting and stays as it is.

interface Props {
  lessonId: string
  initialEnabled: boolean
  initialSlug: string
  /** A public lesson's address is its public slug and can't be changed here. */
  isPublic: boolean
  publicSlug: string | null
  mechanicIds: string[]
  mechanicName: (id: string) => string
}

function cleanSlug(v: string): string {
  return v.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-/, '').slice(0, 60)
}

export function StudentTestPanel({ lessonId, initialEnabled, initialSlug, isPublic, publicSlug, mechanicIds, mechanicName }: Props) {
  const [enabled, setEnabled] = useState(initialEnabled)
  const [slug, setSlug] = useState(initialSlug)
  const [savedSlug, setSavedSlug] = useState(initialEnabled ? initialSlug : '')
  const [copied, setCopied] = useState(false)
  const [pending, start] = useTransition()

  const effectiveSlug = isPublic && publicSlug ? publicSlug : slug
  const url = typeof window !== 'undefined' && savedSlug ? `${window.location.origin}/test/${savedSlug}` : ''
  const skipped = [...new Set(mechanicIds.filter(m => !RECORDED_MECHANICS.has(m) && !SELF_TEST_CONTENT_MECHANICS.has(m)))]

  function save(nextEnabled: boolean) {
    start(async () => {
      const res = await setLessonStudentTest(lessonId, nextEnabled, effectiveSlug.replace(/-$/, ''))
      if (res.error) { toast.error(res.error); return }
      setEnabled(nextEnabled)
      if (nextEnabled && res.slug) { setSavedSlug(res.slug); setSlug(res.slug); toast.success('Student test is on') }
      if (!nextEnabled) { setSavedSlug(''); toast.success('Student test is off') }
    })
  }

  async function copy() {
    if (!url) return
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* ignore */ }
  }

  return (
    <div className="mb-8 p-4 rounded-2xl border border-slate-100 bg-white space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide inline-flex items-center gap-1.5">
            <ClipboardCheck className="w-3.5 h-3.5" /> Student test
          </p>
          <p className="text-xs text-slate-500 max-w-prose">
            Registered students take this lesson alone from a link, with no teacher. They see no correct answers or scores;
            every answer is stored for the competency map. Visibility above doesn&apos;t change: a private lesson stays private.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          onClick={() => save(!enabled)}
          disabled={pending}
          className={`relative shrink-0 w-11 h-6 rounded-full transition-colors disabled:opacity-50 ${enabled ? 'bg-violet-600' : 'bg-slate-200'}`}
        >
          <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${enabled ? 'translate-x-5' : ''}`} />
        </button>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-slate-600 block" htmlFor="student-test-slug">Address</label>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400 font-mono shrink-0">/test/</span>
          <input
            id="student-test-slug"
            value={effectiveSlug}
            onChange={e => setSlug(cleanSlug(e.target.value))}
            disabled={isPublic && !!publicSlug}
            placeholder="karta-diagnostyka"
            className="flex-1 min-w-0 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono
              focus:outline-none focus:ring-2 focus:ring-violet-300 focus:border-violet-400 disabled:text-slate-400"
          />
          {enabled && effectiveSlug !== savedSlug && (
            <button
              type="button"
              onClick={() => save(true)}
              disabled={pending}
              className="px-3 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              {pending && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Save
            </button>
          )}
        </div>
        {isPublic && publicSlug && <p className="text-xs text-slate-400">A public lesson uses its public address.</p>}
      </div>

      {enabled && url && (
        <div className="flex items-center gap-2">
          <div className="flex-1 min-w-0 bg-violet-50 border border-violet-200 rounded-lg px-3 py-2 text-xs text-violet-700 truncate font-mono">{url}</div>
          <button
            type="button"
            onClick={copy}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied!' : 'Copy'}
          </button>
        </div>
      )}

      {skipped.length > 0 && (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          Skipped in the student test (only Fill the Gap, Word Choice, Correct the Mistake and Reading are used):{' '}
          {skipped.map(mechanicName).join(', ')}
        </p>
      )}
    </div>
  )
}
