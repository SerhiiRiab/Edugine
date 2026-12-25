'use client'

import { useEffect, useState } from 'react'
import { ChevronDown, ExternalLink, Video } from 'lucide-react'
import { sessionCallLinksForHost } from '@/lib/actions/call-links'
import type { HostCallLink } from '@/lib/call-links'

const BUTTON = 'flex items-center gap-1.5 text-sm font-semibold px-3 py-1.5 rounded-lg border transition-colors shrink-0 border-sky-200 bg-sky-50 text-sky-700 hover:border-sky-400'

/** «Join call ↗» in the live lesson's top bar: the call the host joins — this
 *  lesson's one-off link, else the invited students' / groups' links (one
 *  button, or a list when they differ). Re-read every 20 s: invites change
 *  in the waiting room. Nothing when there is no link. */
export function HostCallButton({ sessionId }: { sessionId: string }) {
  const [links, setLinks] = useState<HostCallLink[]>([])
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let alive = true
    const read = () => sessionCallLinksForHost(sessionId).then(l => { if (alive) setLinks(l) }).catch(() => undefined)
    read()
    const t = window.setInterval(read, 20000)
    return () => { alive = false; window.clearInterval(t) }
  }, [sessionId])

  if (links.length === 0) return null
  if (links.length === 1) {
    return (
      <a href={links[0].url} target="_blank" rel="noopener noreferrer" className={BUTTON} title={`Open the call for this lesson (${links[0].label})`}>
        <Video className="w-3.5 h-3.5" /> Join call <ExternalLink className="w-3 h-3" />
      </a>
    )
  }
  return (
    <div className="relative shrink-0">
      <button type="button" onClick={() => setOpen(o => !o)} className={BUTTON}>
        <Video className="w-3.5 h-3.5" /> Calls ({links.length})
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setOpen(false)} />
          <ul className="absolute right-0 top-full mt-1 w-72 bg-white rounded-xl border border-slate-200 shadow-xl z-30 overflow-hidden divide-y divide-slate-100">
            {links.map(l => (
              <li key={l.url}>
                <a href={l.url} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}
                  className="block px-3 py-2 hover:bg-slate-50">
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-sky-700">{l.label} <ExternalLink className="w-3 h-3" /></span>
                  {l.who.length > 0 && <span className="block text-xs text-slate-500 truncate">{l.who.join(', ')}</span>}
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
