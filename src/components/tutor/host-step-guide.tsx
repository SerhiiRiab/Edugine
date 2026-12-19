'use client'

// «Now» guide above every host panel (lib/host-steps.ts): the step the class
// is on («Now» in a one-step activity), what is happening, the button that
// moves on and the optional ones.
// NextStepLabel marks that button in the panel itself.

import { ArrowDown, Footprints } from 'lucide-react'
import type { HostStepView } from '@/lib/host-steps'

export function HostStepGuide({ step }: { step: HostStepView }) {
  const label = step.total > 1 ? `Step ${step.index} of ${step.total}` : 'Now'
  return (
    <div role="status" aria-label={`${label}: ${step.title}`}
      className="rounded-2xl border border-violet-200 bg-violet-50/70 px-4 py-3">
      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-violet-700">
        <Footprints className="w-3.5 h-3.5" />
        {label} · {step.title}
      </p>
      <p className="mt-1 text-sm text-slate-700">{step.now}</p>
      <p className="mt-1.5 text-sm font-semibold text-violet-800">Next: {step.next}</p>
      {step.optional && (
        <p className="mt-1 text-xs text-slate-500"><span className="font-semibold">Optional:</span> {step.optional}</p>
      )}
    </div>
  )
}

/** Over the button that moves the activity on. */
export function NextStepLabel({ text = 'Next step' }: { text?: string }) {
  return (
    <p className="flex items-center justify-center gap-1 text-xs font-bold text-violet-700 pt-1">
      <ArrowDown className="w-3.5 h-3.5 animate-bounce [animation-iteration-count:4]" />{text}
    </p>
  )
}

/** A timer button that only counts down: outlined, so it never looks like the next step. */
export const OPTIONAL_TIMER_BUTTON =
  'w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 font-semibold text-sm transition-colors disabled:opacity-40'
