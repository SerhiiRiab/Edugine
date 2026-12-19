'use client'

// «Live lesson guide» (117): the «Now» block above every host panel — what is
// happening and what to press next. Every host's own setting; on by default.

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { setHostTipsOff } from '@/lib/actions/host-tips'
import type { HostTipPrefs } from '@/lib/host-tips'

export function HostTipsSettings({ initial }: { initial: HostTipPrefs }) {
  const [prefs, setPrefs] = useState(initial)
  const [pending, start] = useTransition()

  function toggle(on: boolean) {
    const before = prefs
    setPrefs({ off: !on })
    start(async () => {
      const r = await setHostTipsOff(!on)
      if (r.ok) setPrefs(r.prefs)
      else { setPrefs(before); toast.error(r.error) }
    })
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-5">Live lesson guide</h2>
      <label className="flex items-start gap-3 cursor-pointer">
        <input type="checkbox" checked={!prefs.off} disabled={pending}
          onChange={e => toggle(e.target.checked)}
          className="mt-0.5 w-4 h-4 accent-violet-600" />
        <span>
          <span className="block text-sm font-semibold text-slate-800">Show what to do in live lessons</span>
          <span className="block text-xs text-slate-400 mt-0.5">
            A short block above every activity: what is happening now and which button to press next. The «Tip» button in a live lesson always opens the full tip with every button explained.
          </span>
        </span>
      </label>
    </div>
  )
}
