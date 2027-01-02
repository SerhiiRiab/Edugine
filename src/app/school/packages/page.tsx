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
        <h1 className="text-xl font-semibold text-slate-800">Пакети</h1>
        <p className="text-sm text-slate-500 mt-1 max-w-2xl">
          Що пропонує результат пробного уроку. Викладач обирає пакет, надсилаючи результат; студент бачить назву, кількість уроків, ціну й опис так, як вони написані тут, із кнопками «Записатися» і «Хочу дзвінок». Оплата — поза платформою.
        </p>
      </div>
      {packages === null ? (
        <p className="text-sm text-slate-500">Стане доступним після міграції 135.</p>
      ) : (
        <PackagesManager packages={packages} />
      )}
    </div>
  )
}
