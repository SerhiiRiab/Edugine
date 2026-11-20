'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { MoreHorizontal, Trash2 } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { DeleteProgramDialog } from '@/components/tutor/delete-program-dialog'

export function ProgramCardMenu({ programId, programTitle }: { programId: string; programTitle: string }) {
  const router = useRouter()
  const [confirmOpen, setConfirmOpen] = useState(false)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`Program options for ${programTitle}`}
            className="w-8 h-8 rounded-lg flex items-center justify-center bg-white/80 hover:bg-slate-100
              transition-colors"
          >
            <MoreHorizontal className="w-4 h-4 text-slate-500" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem
            onClick={() => setConfirmOpen(true)}
            className="flex items-center gap-2 cursor-pointer text-red-600 focus:text-red-600 focus:bg-red-50"
          >
            <Trash2 className="w-4 h-4" />
            Delete program
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <DeleteProgramDialog
        programId={programId}
        programTitle={programTitle}
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        onDeleted={() => router.refresh()}
      />
    </>
  )
}
