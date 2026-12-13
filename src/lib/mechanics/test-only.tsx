'use client'

import { ClipboardCheck } from 'lucide-react'

// In a live session, the student-test-only exercise types
// (test-only-ids.ts) show this notice instead of a game.

export function TestOnlyNotice() {
  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2 max-w-sm">
        <ClipboardCheck className="w-10 h-10 inline text-slate-400" />
        <p className="font-semibold">This activity works in student tests only</p>
        <p className="text-sm text-slate-400">Skip to the next activity.</p>
      </div>
    </div>
  )
}
