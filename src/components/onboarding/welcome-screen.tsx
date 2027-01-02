'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Library, GraduationCap } from 'lucide-react'
import { markOnboardingWelcomed, completeOnboarding } from '@/lib/actions/onboarding'
import { EnGlobalMark } from '@/components/brand/englobal-mark'

interface Props {
  onDone: () => void
}

export function WelcomeScreen({ onDone }: Props) {
  const router = useRouter()
  const [, startTransition] = useTransition()
  const [closing, setClosing] = useState(false)

  function goTo(href: string) {
    setClosing(true)
    startTransition(() => { markOnboardingWelcomed() })
    router.push(href)
    onDone()
  }

  function handleSkip() {
    setClosing(true)
    startTransition(() => { completeOnboarding() })
    onDone()
  }

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm transition-opacity duration-150 ${
        closing ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-8 text-center">
        <EnGlobalMark className="w-14 h-14 mx-auto mb-6 rounded-2xl" />

        <h1 className="text-2xl font-extrabold text-slate-800 tracking-tight">Welcome to EnGlobal</h1>
        <p className="text-slate-400 mt-2 text-sm leading-relaxed">
          The interactive lesson builder for language tutors and corporate trainers
        </p>

        <div className="mt-8 space-y-3">
          <button
            onClick={() => goTo('/public-lessons')}
            className="w-full flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-700
              text-white font-semibold px-5 py-3.5 rounded-xl text-sm transition-colors"
          >
            <Library className="w-4 h-4" />
            Explore Public Lessons →
          </button>
          <button
            onClick={() => goTo('/tutor/lessons/new')}
            className="w-full flex items-center justify-center gap-2 border-2 border-slate-200 hover:border-brand-300
              hover:bg-brand-50 text-slate-700 font-semibold px-5 py-3.5 rounded-xl text-sm transition-colors"
          >
            <GraduationCap className="w-4 h-4" />
            Create my first lesson →
          </button>
        </div>

        <button
          onClick={handleSkip}
          className="mt-6 text-xs text-slate-400 hover:text-slate-600 font-medium transition-colors"
        >
          Skip for now
        </button>
      </div>
    </div>
  )
}
