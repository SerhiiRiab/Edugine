'use client'

import { useState } from 'react'
import { PlayCircle, ChevronUp } from 'lucide-react'
import { buildYouTubeEmbedUrl } from '@/lib/mechanics/content-block/youtube'

/**
 * «▶ Watch again» (owner, 2026-12-29): a folded video above an exercise or a
 * discussion, so each student can watch / listen again at their own pace.
 * Closed by default; the video loads only when opened.
 */
export function WatchAgain({
  url,
  start,
  end,
  tone = 'dark',
  openLabel = 'Watch again',
  closeLabel = 'Hide video',
  className = '',
}: {
  url: string | undefined
  start?: string
  end?: string
  tone?: 'dark' | 'light'
  openLabel?: string
  closeLabel?: string
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const embed = url ? buildYouTubeEmbedUrl(url, { start, end }) : null
  if (!embed) return null
  const dark = tone === 'dark'
  return (
    <div className={className}>
      <div className="max-w-xl mx-auto">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
            dark
              ? 'bg-slate-800 border border-slate-700 text-orange-300 hover:border-orange-400'
              : 'bg-white border border-slate-200 text-violet-700 hover:border-violet-400'
          }`}
        >
          {open ? <ChevronUp className="w-3.5 h-3.5" /> : <PlayCircle className="w-3.5 h-3.5" />}
          {open ? closeLabel : openLabel}
        </button>
        {open && (
          <div className={`mt-2 rounded-xl overflow-hidden aspect-video ${dark ? 'border border-slate-700 bg-black' : 'border border-slate-200 bg-slate-100'}`}>
            <iframe
              src={embed}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="w-full h-full"
              title="Video"
            />
          </div>
        )}
      </div>
    </div>
  )
}
