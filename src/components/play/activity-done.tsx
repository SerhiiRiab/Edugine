'use client'

import { motion } from 'framer-motion'
import { Check, Sparkles } from 'lucide-react'
import { activityDoneSummary, type ActivityDoneInput } from '@/lib/play/activity-done'

/** Between activities in a lesson: the result as a ring (right out of
 *  total — no points), where the lesson is, and that the teacher moves on. */
export function ActivityDone({ result, mechanicId, activityIndex, totalActivities }: {
  result: ActivityDoneInput | null
  mechanicId: string | null
  activityIndex: number
  totalActivities: number
}) {
  const s = activityDoneSummary(result, mechanicId)
  const R = 52
  const C = 2 * Math.PI * R
  const ring = s.kind === 'scored' ? s.ratio : 1
  const tone = s.kind === 'scored' && s.ratio < 0.5 ? '#f59e0b' : '#10b981'

  return (
    <div className="flex-1 flex items-center justify-center p-6">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}
        className="w-full max-w-sm text-center space-y-6">
        <div className="relative mx-auto w-36 h-36">
          <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
            <circle cx="60" cy="60" r={R} fill="none" stroke="rgb(51 65 85 / 0.6)" strokeWidth="10" />
            <motion.circle cx="60" cy="60" r={R} fill="none" stroke={tone} strokeWidth="10" strokeLinecap="round"
              strokeDasharray={C} initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: C * (1 - ring) }}
              transition={{ duration: 0.9, ease: 'easeOut', delay: 0.15 }} />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            {s.kind === 'scored' ? (
              <>
                <span className="text-4xl font-bold text-white tabular-nums leading-none">{s.correct}</span>
                <span className="text-sm text-slate-400 mt-1">of {s.total}</span>
              </>
            ) : (
              <Check className="w-12 h-12 text-emerald-400" strokeWidth={2.5} />
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <h2 className="text-2xl font-bold text-white flex items-center justify-center gap-2">
            {s.headline}
            {s.kind === 'scored' && s.ratio >= 0.8 && <Sparkles className="w-5 h-5 text-amber-300" />}
          </h2>
          <p className="text-slate-300">{s.detail}</p>
        </div>

        {totalActivities > 1 && (
          <div className="space-y-2">
            <div className="flex gap-1.5 justify-center">
              {Array.from({ length: totalActivities }, (_, i) => (
                <div key={i} className={`h-1.5 rounded-full transition-all ${
                  i <= activityIndex ? 'w-6 bg-emerald-500' : 'w-3 bg-slate-700'
                }`} />
              ))}
            </div>
            <p className="text-xs text-slate-500">Activity {activityIndex + 1} of {totalActivities} done</p>
          </div>
        )}

        <p className="flex items-center justify-center gap-2 text-sm text-slate-400">
          <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse" />
          Your teacher will start the next activity.
        </p>
      </motion.div>
    </div>
  )
}
