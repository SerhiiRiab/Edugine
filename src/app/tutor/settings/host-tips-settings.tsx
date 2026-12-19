'use client'

// «Live lesson tips» (117): the tip card over the host panel when an
// activity starts. Every host's own setting; on by default.

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { resetHostTips, setHostTipsOff } from '@/lib/actions/host-tips'
import type { HostTipPrefs } from '@/lib/host-tips'

export function HostTipsSettings({ initial }: { initial: HostTipPrefs }) {
  const [prefs, setPrefs] = useState(initial)
  const [pending, start] = useTransition()

  function toggle(on: boolean) {
    const before = prefs
    setPrefs({ ...prefs, off: !on })
    start(async () => {
      const r = await setHostTipsOff(!on)
      if (r.ok) setPrefs(r.prefs)
      else { setPrefs(before); toast.error(r.error) }
    })
  }

  function showAll() {
    start(async () => {
      const r = await resetHostTips()
      if (r.ok) { setPrefs(r.prefs); toast.success('All tips will show again') }
      else toast.error(r.error)
    })
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-5">Live lesson tips</h2>
      <label className="flex items-start gap-3 cursor-pointer">
        <input type="checkbox" checked={!prefs.off} disabled={pending}
          onChange={e => toggle(e.target.checked)}
          className="mt-0.5 w-4 h-4 accent-violet-600" />
        <span>
          <span className="block text-sm font-semibold text-slate-800">Show tips when an activity starts</span>
          <span className="block text-xs text-slate-400 mt-0.5">
            A short card above the activity: what students see, what you see and when to move on. The «Tip» button in a live lesson opens it any time.
          </span>
        </span>
      </label>
      <div className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-3 flex-wrap">
        <button type="button" onClick={showAll} disabled={pending || (!prefs.off && prefs.hidden.length === 0)}
          className="text-sm font-semibold text-violet-600 hover:text-violet-800 disabled:text-slate-300 disabled:cursor-not-allowed">
          Show all tips again
        </button>
        {prefs.hidden.length > 0 && (
          <span className="text-xs text-slate-400">{prefs.hidden.length} hidden with «Don&apos;t show again»</span>
        )}
      </div>
    </div>
  )
}
