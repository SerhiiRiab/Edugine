'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { DeleteProgramDialog } from '@/components/tutor/delete-program-dialog'

export function DeleteProgramButton({ programId, programTitle }: { programId: string; programTitle: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200
          text-slate-400 hover:text-red-500 hover:border-red-200 hover:bg-red-50
          text-xs font-semibold transition-colors"
      >
        <Trash2 className="w-3.5 h-3.5" />
        Delete program
      </button>
      <DeleteProgramDialog
        programId={programId}
        programTitle={programTitle}
        open={open}
        onOpenChange={setOpen}
        onDeleted={() => router.push('/tutor/programs')}
      />
    </>
  )
}
