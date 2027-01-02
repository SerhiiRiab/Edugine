import { requireRole } from '@/lib/auth/current-profile'
import { canManageSchoolTutors } from '@/lib/auth/roles'
import { loadPackages } from '@/lib/trial/result-server'
import { PackagesManager } from '@/components/school/packages-manager'

export const dynamic = 'force-dynamic'

// Stage 4: packages offered in the trial result. Admins only (prices).
export default async function SchoolPackagesPage() {
  await requireRole(canManageSchoolTutors)
  const packages = await loadPackages()
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-800">Packages</h1>
        <p className="text-sm text-slate-500 mt-1 max-w-2xl">
          What the trial lesson result offers. The tutor picks one when sending the result; the student sees the name, lessons, price and
          description as written here (in Ukrainian), with «Записатися» and «Хочу дзвінок». Payment stays outside EnGlobal.
        </p>
      </div>
      {packages === null ? (
        <p className="text-sm text-slate-500">Available once migration 135 has been run.</p>
      ) : (
        <PackagesManager packages={packages} />
      )}
    </div>
  )
}
