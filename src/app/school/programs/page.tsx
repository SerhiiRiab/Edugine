import { redirect } from 'next/navigation'

// Programs live on one page (owner, 2026-12-25): sharing with teachers is on
// each program's own page.
export default function SchoolProgramsPage() {
  redirect('/tutor/programs')
}
