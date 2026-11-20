'use client'

import { useEffect, useTransition } from 'react'
import { createPortal } from 'react-dom'
import { Loader2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { deleteProgram } from '@/lib/actions/programs'

interface Props {
  programId: string
  programTitle: string
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Runs after a successful delete (e.g. navigate back to the list). */
  onDeleted: () => void
}

// Deleting a program removes only the program row; its modules and
// program_lessons link rows go with it via ON DELETE CASCADE. Lessons
// themselves are never touched, and the share_token lives on the program row,
// so share links 404 afterwards.
export function DeleteProgramDialog({ programId, programTitle, open, onOpenChange, onDeleted }: Props) {
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !isPending) onOpenChange(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, isPending, onOpenChange])

  if (!open) return null

  function handleDelete() {
    startTransition(async () => {
      try {
        await deleteProgram(programId)
        toast.success('Program deleted')
        onOpenChange(false)
        onDeleted()
      } catch {
        toast.error('Failed to delete program')
      }
    })
  }

  // Portal to <body> so a transformed ancestor (e.g. a hover-scaled card)
  // can't become the containing block for this fixed overlay.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true"
      aria-labelledby="delete-program-title">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={() => { if (!isPending) onOpenChange(false) }}
      />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center shrink-0">
            <Trash2 className="w-5 h-5 text-red-500" />
          </div>
          <div className="min-w-0">
            <h3 id="delete-program-title" className="font-bold text-slate-800 text-base break-words">
              Delete program &lsquo;{programTitle}&rsquo;?
            </h3>
            <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
              Modules will be removed. Your lessons will not be deleted. Share links to this program will
              stop working.
            </p>
          </div>
        </div>

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            autoFocus
            onClick={() => onOpenChange(false)}
            disabled={isPending}
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-500
              hover:bg-slate-50 font-medium transition-colors disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={isPending}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-600
              hover:bg-red-700 text-white text-sm font-semibold disabled:opacity-50 transition-colors"
          >
            {isPending ? <><Loader2 className="w-4 h-4 animate-spin" />Deleting…</> : 'Delete'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
