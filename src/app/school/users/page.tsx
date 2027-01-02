import { redirect } from 'next/navigation'

// «Users» is now «Акаунти» (2027-01-02).
export default function SchoolUsersPage() {
  redirect('/school/accounts')
}
