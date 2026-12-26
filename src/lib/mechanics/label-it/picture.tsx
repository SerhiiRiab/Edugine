'use client'

import type { MouseEvent } from 'react'
import { ImageOff } from 'lucide-react'

export interface LabelPoint { x: number; y: number }

/**
 * The picture with its numbered points (number = position + 1). `current`
 * pulses; `marks` colour points already answered (true green, false red);
 * `onPick` (editor) gets a click position in %; `onPoint` a click on a point.
 */
export function LabelPicture({
  imageUrl, points, current, marks, onPick, onPoint, dark = true, labels,
}: {
  imageUrl?: string
  points: LabelPoint[]
  current?: number
  marks?: Record<number, boolean | undefined>
  onPick?: (x: number, y: number) => void
  onPoint?: (index: number) => void
  dark?: boolean
  /** Shown next to each point (host / editor / preview with answers). */
  labels?: string[]
}) {
  function click(e: MouseEvent<HTMLDivElement>) {
    if (!onPick) return
    const r = e.currentTarget.getBoundingClientRect()
    const round = (v: number) => Math.round(Math.min(100, Math.max(0, v)) * 10) / 10
    onPick(round(((e.clientX - r.left) / r.width) * 100), round(((e.clientY - r.top) / r.height) * 100))
  }
  return (
    <div
      onClick={click}
      className={`relative w-full overflow-hidden rounded-2xl border select-none ${dark ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-slate-100'} ${onPick ? 'cursor-crosshair' : ''}`}
    >
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt="" draggable={false} className="block w-full h-auto" />
      ) : (
        <div className={`aspect-[4/3] flex flex-col items-center justify-center gap-2 text-sm ${dark ? 'text-slate-500' : 'text-slate-400'}`}>
          <ImageOff className="w-6 h-6" /> No picture yet
        </div>
      )}
      {points.map((p, i) => {
        const mark = marks?.[i]
        const isCurrent = current === i
        const color = isCurrent
          ? 'bg-violet-600 text-white ring-4 ring-violet-300/70 scale-125 animate-pulse'
          : mark === true ? 'bg-emerald-500 text-white'
          : mark === false ? 'bg-red-500 text-white'
          : 'bg-white text-slate-800'
        return (
          <div key={i} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${p.x}%`, top: `${p.y}%` }}>
            <button
              type="button"
              tabIndex={onPoint ? 0 : -1}
              onClick={e => { if (onPoint) { e.stopPropagation(); onPoint(i) } }}
              className={`w-7 h-7 rounded-full border-2 border-slate-900/40 shadow-md text-xs font-bold flex items-center justify-center transition-transform ${color} ${onPoint ? '' : 'pointer-events-none'}`}
              aria-label={`Point ${i + 1}`}
            >
              {i + 1}
            </button>
            {labels?.[i] && (
              <span className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-1 whitespace-nowrap rounded-md bg-slate-900/80 px-1.5 py-0.5 text-[11px] font-semibold text-white">{labels[i]}</span>
            )}
          </div>
        )
      })}
    </div>
  )
}
