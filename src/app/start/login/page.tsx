import type { Metadata } from 'next'
import Link from 'next/link'
import { StudentLoginForm } from '@/components/student/student-login-form'
import { EdugineMark } from '@/components/brand/edugine-mark'

export const metadata: Metadata = {
  title: 'Повернутися до карти — EnGlobal',
  robots: { index: false, follow: false },
}

export default function StudentLoginPage() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-violet-500 via-purple-600 to-indigo-700 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2">
            <EdugineMark className="w-9 h-9" />
            <span className="text-2xl font-extrabold text-white tracking-tight">EnGlobal</span>
          </Link>
        </div>
        <div className="bg-white rounded-3xl shadow-2xl shadow-violet-900/30 p-8">
          <h1 className="text-2xl font-bold text-slate-800 mb-1">Повернутися до карти</h1>
          <p className="text-slate-500 text-sm mb-6">Вкажіть email, з яким проходили тест: надішлемо код для входу. Якщо встановили пароль, можна увійти ним.</p>
          <StudentLoginForm />
        </div>
        <p className="text-center text-sm text-violet-100 mt-6">
          Ще не проходили тест?{' '}
          <Link href="/start" className="font-semibold text-white hover:underline">Почати</Link>
        </p>
      </div>
    </main>
  )
}
