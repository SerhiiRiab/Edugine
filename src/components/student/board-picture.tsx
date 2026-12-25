'use client'

import { useEffect, useState } from 'react'
import type { LessonBoardSnapshot } from '@/lib/mechanics/lesson-board/types'

// The prepared Lesson Board as a picture (read-only), for «Матеріали уроку».
// Tap → full screen.
export function BoardPicture({ snapshot }: { snapshot: LessonBoardSnapshot }) {
  const [svg, setSvg] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [full, setFull] = useState(false)
  useEffect(() => {
    let cancelled = false
    import('@excalidraw/excalidraw').then(({ exportToSvg }) => exportToSvg({
      elements: snapshot.elements as never,
      files: snapshot.files as never,
      appState: { exportBackground: true, viewBackgroundColor: '#ffffff' },
    })).then(el => {
      if (cancelled) return
      el.removeAttribute('width')
      el.removeAttribute('height')
      el.setAttribute('preserveAspectRatio', 'xMidYMid meet')
      el.style.width = '100%'
      el.style.height = '100%'
      setSvg(el.outerHTML)
    }).catch(() => { if (!cancelled) setFailed(true) })
    return () => { cancelled = true }
  }, [snapshot])

  if (failed) return <p className="text-sm text-slate-500">Не вдалося показати дошку.</p>
  if (!svg) return <div className="h-48 rounded-xl bg-slate-50 animate-pulse" />
  return (
    <>
      <button type="button" onClick={() => setFull(true)} className="block w-full rounded-xl border border-slate-100 overflow-hidden" aria-label="Відкрити дошку на весь екран">
        <div className="w-full max-h-[60vh] aspect-[4/3]" dangerouslySetInnerHTML={{ __html: svg }} />
      </button>
      {full && (
        <div className="fixed inset-0 z-50 bg-white p-3 flex flex-col">
          <button type="button" onClick={() => setFull(false)} className="self-end text-sm font-medium text-violet-700 px-3 py-1.5">Закрити ✕</button>
          <div className="flex-1 min-h-0" dangerouslySetInnerHTML={{ __html: svg }} />
        </div>
      )}
    </>
  )
}
