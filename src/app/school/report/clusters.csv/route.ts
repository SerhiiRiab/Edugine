import { NextResponse } from 'next/server'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { canUseSchoolCabinet } from '@/lib/auth/roles'
import { loadReport } from '@/lib/map/report'
import { clustersCsv } from '@/lib/map/report-core'

export const dynamic = 'force-dynamic'

// CSV export of the coordinator report (coordinators and admins only).
export async function GET() {
  const me = await getCurrentProfile()
  if (!me || !canUseSchoolCabinet(me.role)) return new NextResponse('Forbidden', { status: 403 })
  const report = await loadReport()
  if (!report) return new NextResponse('Report not available (apply migration 089).', { status: 503 })
  const date = new Date().toISOString().slice(0, 10)
  return new NextResponse(clustersCsv(report.clusters), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="map-clusters-${date}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}
