import { redirect } from 'next/navigation'
import { requireRole } from '@/lib/auth/current-profile'
import { GoalsForm } from '@/components/student/goals-form'

interface Props {
  searchParams: Promise<{ next?: string; email?: string }>
}

// Internal paths only — never redirect off-site from a query parameter.
function safeNext(next: string | undefined): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/student'
}

export default async function StudentGoalsPage({ searchParams }: Props) {
  const profile = await requireRole((r) => r === 'student', '/start/login')
  if (!profile.fullName) redirect('/start')

  const { next, email } = await searchParams
  // Right after registration the form sends ?next=…; from the cabinet there is none.
  const firstTime = next !== undefined
  let target = safeNext(next)
  if (email) target += (target.includes('?') ? '&' : '?') + `email=${encodeURIComponent(email)}`

  return (
    <div className="max-w-xl mx-auto">
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Навіщо вам англійська?</h1>
          <p className="text-slate-500 text-sm mt-1">
            Можна вибрати кілька варіантів — так викладач краще підготується до пробного уроку.
            {firstTime && ' Або пропустіть цей крок.'}
          </p>
        </div>
        <GoalsForm initialGoals={profile.goals} initialNote={profile.goalNote} next={target} firstTime={firstTime} />
      </div>
    </div>
  )
}
