import type { Metadata } from 'next'
import Link from 'next/link'
import { StudentLoginForm } from '@/components/student/student-login-form'
import { EnGlobalMark } from '@/components/brand/englobal-mark'
import { isEmail } from '@/lib/school/add-student-core'

export const metadata: Metadata = {
  title: 'Повернутися до карти — EnGlobal',
  robots: { index: false, follow: false },
}

// ?email=… comes from the school's invitation (/school/students → «Add
// student»): it only fills the field in; nothing is sent until the student
// presses the button.
export default async function StudentLoginPage({ searchParams }: { searchParams: Promise<{ email?: string | string[] }> }) {
  const raw = (await searchParams).email
  const typed = (Array.isArray(raw) ? raw[0] : raw ?? '').trim().toLowerCase()
  const invitedEmail = isEmail(typed) ? typed : ''
  return (
    <main className="min-h-screen bg-gradient-to-br from-violet-500 via-purple-600 to-indigo-700 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2">
            <EnGlobalMark tile className="w-10 h-10" />
            <span className="text-2xl font-extrabold text-white tracking-tight">EnGlobal</span>
          </Link>
        </div>
        <div className="bg-white rounded-3xl shadow-2xl shadow-violet-900/30 p-8">
          {invitedEmail ? (
            <>
              <h1 className="text-2xl font-bold text-slate-800 mb-1">Вхід у кабінет</h1>
              <p className="text-slate-500 text-sm mb-6">Натисніть «Надіслати код»: на вашу пошту прийде код для входу. Після входу можна встановити пароль.</p>
            </>
          ) : (
            <>
              <h1 className="text-2xl font-bold text-slate-800 mb-1">Повернутися до карти</h1>
              <p className="text-slate-500 text-sm mb-6">Вкажіть email, з яким проходили тест: надішлемо код для входу. Якщо встановили пароль, можна увійти ним.</p>
            </>
          )}
          <StudentLoginForm defaultEmail={invitedEmail} />
        </div>
        {!invitedEmail && (
          <p className="text-center text-sm text-violet-100 mt-6">
            Ще не проходили тест?{' '}
            <Link href="/start" className="font-semibold text-white hover:underline">Почати</Link>
          </p>
        )}
      </div>
    </main>
  )
}
