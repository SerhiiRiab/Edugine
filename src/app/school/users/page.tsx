import { redirect } from 'next/navigation'

// «Users» is now the «All accounts» tab of Students (15ґ, 2027-01-02).
export default function SchoolUsersPage() {
  redirect('/school/students?tab=accounts')
}
