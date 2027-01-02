import { requireRole } from '@/lib/auth/current-profile'
import { canUseSchoolCabinet } from '@/lib/auth/roles'
import { AllAccounts } from '@/components/school/all-accounts'

export const dynamic = 'force-dynamic'

// «Акаунти» (owner, 2027-01-02): every account with its role — students,
// teachers, coordinators, HR — and the public tests. Under «Ще».
export default async function SchoolAccountsPage() {
  await requireRole(canUseSchoolCabinet)
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Акаунти</h1>
        <p className="text-sm text-slate-500 mt-1">Усі акаунти платформи з ролями. Хто навчається — у «Студентах», нові люди — у «Воронці».</p>
      </div>
      <AllAccounts />
    </div>
  )
}
