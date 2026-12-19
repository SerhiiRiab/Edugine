'use client'

// The live lesson tip (lib/host-tips.ts) over the host panel: not modal, it
// never covers the navigation. «Got it» hides it until the next activity,
// «Don't show again» hides this tip for good (117). Under the three lines,
// the panel's buttons and what each one does.

import { Lightbulb, X } from 'lucide-react'
import type { HostTip } from '@/lib/host-tips'

export function HostTipCard({ tip, busy, onGotIt, onHide }: {
  tip: HostTip
  busy?: boolean
  onGotIt: () => void
  onHide: () => void
}) {
  const rows: [string, string][] = [
    ['Students see', tip.students],
    ['You see', tip.you],
    ['What to do', tip.next],
  ]
  return (
    <div role="note" aria-label={`Tip: ${tip.title}`}
      className="relative rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 shadow-sm">
      <button type="button" onClick={onGotIt} aria-label="Close tip"
        className="absolute top-2 right-2 w-7 h-7 rounded-lg flex items-center justify-center text-amber-400 hover:text-amber-700 hover:bg-amber-100">
        <X className="w-4 h-4" />
      </button>
      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-700 pr-8">
        <Lightbulb className="w-3.5 h-3.5" />Tip · {tip.title}
      </p>
      <dl className="mt-2 grid gap-1.5 text-sm">
        {rows.map(([label, text]) => (
          <div key={label} className="sm:flex sm:gap-3">
            <dt className="shrink-0 sm:w-28 text-xs font-semibold text-amber-600 sm:pt-0.5">{label}</dt>
            <dd className="text-slate-700">{text}</dd>
          </div>
        ))}
      </dl>
      {tip.buttons.length > 0 && (
        <div className="mt-3 pt-2.5 border-t border-amber-200/70">
          <p className="text-xs font-semibold text-amber-600 mb-1.5">Buttons</p>
          <ul className="grid gap-1 text-sm">
            {tip.buttons.map(([label, what]) => (
              <li key={label} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className={/^[a-z]/.test(label)
                  ? 'text-xs italic text-slate-500'
                  : 'shrink-0 px-2 py-0.5 rounded-md border border-amber-300 bg-white text-xs font-semibold text-slate-700'}>
                  {label}
                </span>
                <span className="text-slate-600">— {what}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={onGotIt}
          className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold">
          Got it
        </button>
        <button type="button" onClick={onHide} disabled={busy}
          className="px-3 py-1.5 rounded-lg text-amber-700 hover:bg-amber-100 text-xs font-semibold disabled:opacity-50">
          Don&apos;t show again
        </button>
      </div>
    </div>
  )
}
