import Link from 'next/link'
import { ArrowRight, CheckCircle2, ClipboardCheck, Languages, Map } from 'lucide-react'

// Tiles on the student home (2026-12-25 redesign): one look for every block.

export function Tile({ href, icon, tint, title, children, cta }: {
  href: string
  icon: React.ReactNode
  tint: string
  title: string
  children: React.ReactNode
  cta: string
}) {
  return (
    <Link href={href} className="group flex flex-col rounded-3xl bg-white p-5 ring-1 ring-slate-200/80 shadow-sm hover:shadow-md hover:ring-violet-200 transition-all">
      <div className="flex items-center gap-3">
        <span className={`flex h-10 w-10 items-center justify-center rounded-2xl ${tint}`}>{icon}</span>
        <h2 className="font-semibold text-slate-800">{title}</h2>
      </div>
      <div className="flex-1 mt-4">{children}</div>
      <p className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-violet-700">
        {cta} <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
      </p>
    </Link>
  )
}

export function HomeworkTile({ open, done }: { open: number; done: number }) {
  return (
    <Tile href="/student/homework" icon={<ClipboardCheck className="w-5 h-5" />} tint="bg-amber-100 text-amber-700" title="Домашнє" cta={open ? 'Зробити' : 'Переглянути'}>
      {open > 0 ? (
        <>
          <p className="text-4xl font-black tracking-tight text-slate-900 tabular-nums">{open}</p>
          <p className="text-sm text-slate-500">{open === 1 ? 'завдання чекає' : 'завдання чекають'}{done ? ` · зроблено ${done}` : ''}</p>
        </>
      ) : done > 0 ? (
        <p className="flex items-center gap-2 text-sm text-emerald-700"><CheckCircle2 className="w-5 h-5" />Усе зроблено ({done})</p>
      ) : (
        <p className="text-sm text-slate-500">З’явиться після уроку з викладачем.</p>
      )}
    </Tile>
  )
}

export function WordsTile({ total, known, due = 0 }: { total: number; known: number; due?: number }) {
  const pct = total ? Math.round((known / total) * 100) : 0
  return (
    <Tile href={due > 0 ? '/student/words/train' : '/student/words'} icon={<Languages className="w-5 h-5" />} tint="bg-sky-100 text-sky-700" title="My Vocabulary" cta={due > 0 ? 'Тренувати' : 'Відкрити словник'}>
      {total > 0 ? (
        <>
          <p className="text-4xl font-black tracking-tight text-slate-900 tabular-nums">{total}</p>
          <p className="text-sm text-slate-500">слів · знаю {known}</p>
          {due > 0 && <p className="mt-2 text-sm font-semibold text-violet-700">На сьогодні {due} {wordsUk(due)}</p>}
          <div className="mt-3 h-1.5 rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400" style={{ width: `${pct}%` }} />
          </div>
        </>
      ) : (
        <p className="text-sm text-slate-500">Зберігайте слова з уроків і додавайте свої.</p>
      )}
    </Tile>
  )
}

export function MapTileFrame({ children, nextSkill }: { children: React.ReactNode; nextSkill: string | null }) {
  return (
    <Tile href="/student/map" icon={<Map className="w-5 h-5" />} tint="bg-violet-100 text-violet-700" title="My English Map" cta="Відкрити карту">
      {nextSkill && <p className="text-sm text-slate-500 mb-3">Наступний крок: <span className="font-medium text-slate-800">{nextSkill}</span></p>}
      {children}
    </Tile>
  )
}

/** «1 слово», «3 слова», «7 слів». */
export function wordsUk(n: number): string {
  const m10 = n % 10, m100 = n % 100
  return m10 === 1 && m100 !== 11 ? 'слово' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'слова' : 'слів'
}
