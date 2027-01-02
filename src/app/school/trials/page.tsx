import { redirect } from 'next/navigation'

// Trial requests and results live in «Воронка» since 2027-01-02.
export default function SchoolTrialsPage() {
  redirect('/school/funnel#trials')
}
