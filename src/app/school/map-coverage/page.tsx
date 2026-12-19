import Link from 'next/link'
import { requireRole } from '@/lib/auth/current-profile'
import { canManageMapCodes } from '@/lib/auth/roles'
import { loadMapCoverage } from '@/lib/map/coverage-server'

export const dynamic = 'force-dynamic'

// Plan К5: a lesson for every map node. Admin only, like the Map codes field.
export default async function MapCoveragePage() {
  await requireRole(canManageMapCodes)
  const cov = await loadMapCoverage()

  if (!cov) {
    return <p className="text-sm text-slate-500">Map coverage is not available right now.</p>
  }

  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0)
  const missingByLevel = cov.levels
    .map(l => ({ level: l.level, nodes: cov.missing.filter(n => n.level === l.level) }))
    .filter(g => g.nodes.length)

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold text-slate-800">Map coverage</h1>
        <p className="text-sm text-slate-500 mt-1 max-w-3xl">
          Which map skills the school&apos;s lessons train, read from each lesson&apos;s <b>Map codes</b>. A skill counts as
          covered when a lesson names it (<code>G12.1</code>) or its whole topic (<code>G12</code>). Lessons of admins,
          coordinators and Englobal tutors; student tests and lesson copies are left out.
        </p>
      </div>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-slate-800">
          {cov.covered} of {cov.total} skills have a lesson ({pct(cov.covered, cov.total)}%)
        </h2>
        <table className="text-sm bg-white border border-slate-200 rounded-lg overflow-hidden">
          <thead className="bg-slate-50 text-slate-500">
            <tr>
              <th className="text-left px-3 py-2 font-medium">Level</th>
              <th className="text-right px-3 py-2 font-medium">Skills</th>
              <th className="text-right px-3 py-2 font-medium">With a lesson</th>
              <th className="text-right px-3 py-2 font-medium">Missing</th>
              <th className="px-3 py-2 w-48"></th>
            </tr>
          </thead>
          <tbody>
            {cov.levels.map(l => (
              <tr key={l.level} className="border-t border-slate-100">
                <td className="px-3 py-2 font-medium text-slate-700">{l.level}</td>
                <td className="px-3 py-2 text-right">{l.total}</td>
                <td className="px-3 py-2 text-right">{l.covered}</td>
                <td className="px-3 py-2 text-right">{l.total - l.covered || '—'}</td>
                <td className="px-3 py-2">
                  <div className="h-2 bg-slate-100 rounded">
                    <div className="h-2 bg-emerald-500 rounded" style={{ width: `${pct(l.covered, l.total)}%` }} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-slate-800">Lessons without map codes ({cov.lessonsWithoutCodes.length})</h2>
        {cov.lessonsWithoutCodes.length === 0 ? (
          <p className="text-sm text-slate-500">Every lesson has map codes.</p>
        ) : (
          <ul className="text-sm bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
            {cov.lessonsWithoutCodes.map(l => (
              <li key={l.id} className="px-3 py-2 flex items-center justify-between gap-4">
                <span className="text-slate-700">
                  {l.title} {l.level && <span className="text-slate-400">· {l.level}</span>}
                </span>
                <Link href={`/tutor/lessons/${l.id}/edit`} className="text-violet-700 hover:underline shrink-0">
                  Add codes →
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-800">Skills without a lesson ({cov.missing.length})</h2>
        {missingByLevel.length === 0 && <p className="text-sm text-slate-500">Every skill has a lesson.</p>}
        {missingByLevel.map(g => (
          <div key={g.level} className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-600">
              {g.level} · {g.nodes.length}
            </h3>
            <ul className="text-sm bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
              {g.nodes.map(n => (
                <li key={n.code} className="px-3 py-1.5 flex gap-3">
                  <code className="text-slate-500 w-14 shrink-0">{n.code}</code>
                  <span className="text-slate-700">{n.can_do}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </div>
  )
}
