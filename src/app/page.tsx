import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowRight, CalendarCheck, ClipboardCheck, GraduationCap, Map as MapIcon, MonitorPlay,
  Presentation, Sparkles, Zap, MessagesSquare, MousePointerClick, SlidersHorizontal, Drama, Mic,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { SiteHeader } from '@/components/marketing/site-header'
import { LandingPhoto, hasLandingPhoto } from '@/components/marketing/landing-photo'
import { SIGNUP_CTA } from '@/lib/copy/positioning'

export const metadata: Metadata = {
  alternates: { canonical: 'https://edugine.app' },
}

// Two equal doors (owner's choice, 2026-12-19): students (Ukrainian — test →
// map → trial lesson) and teachers (English — live interactive lessons).
// Screenshots in public/landing/ are rendered from the real components with
// demo data; photo slots: components/marketing/landing-photo.tsx.

const COVERS = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/lesson-images/39900a2f-4dac-42c5-8c5b-17ba73effa0e/`
/** Public simulation lessons shown on the landing (covers from the library). */
const SIMULATIONS = [
  { title: 'Cyber Attack: 60 Minutes to Respond', kind: 'Crisis event', cover: COVERS + '6ef911c2-ab9c-45f2-a4d6-0e1791a972b5.webp' },
  { title: 'Solve the Crime: Mystery Investigation', kind: 'Hidden roles', cover: COVERS + 'ef2b80bd-21c7-4c74-ac13-0528c3ed7893.webp' },
  { title: 'Shark Tank: Build and Pitch a Business', kind: 'Mission', cover: COVERS + '71bdcd35-e491-45b5-822a-aee3d3718f66.webp' },
  { title: 'Hotel Check-In: This Isn’t the Room I Booked', kind: 'Role-play', cover: COVERS + '330fa04b-c3d0-42c8-9a68-bc231b73ddca.webp' },
]

export default async function Home() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  return (
    <main className="min-h-screen bg-slate-50">

      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <div className="relative overflow-hidden bg-gradient-to-br from-violet-600 via-purple-600 to-indigo-700">
        <div aria-hidden className="pointer-events-none absolute -top-32 -left-24 w-[32rem] h-[32rem] rounded-full bg-fuchsia-400/30 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-40 right-0 w-[36rem] h-[36rem] rounded-full bg-indigo-400/30 blur-3xl" />
        <SiteHeader user={user} variant="dark" />

        <section className="relative max-w-6xl mx-auto px-6 pt-10 pb-24 grid lg:grid-cols-[1.05fr_1fr] gap-12 items-center">
          <div>
            <p className="inline-flex items-center gap-2 bg-white/10 border border-white/20 rounded-full px-4 py-1.5 text-white/85 text-sm font-medium mb-6">
              <Sparkles className="w-4 h-4" />Live English lessons · Живі уроки англійської
            </p>
            <h1 className="text-4xl md:text-6xl font-extrabold text-white tracking-tight leading-[1.05]">
              Англійська, яку видно
            </h1>
            <p className="mt-5 text-violet-100 text-lg md:text-xl leading-relaxed max-w-xl">
              Інтерактивні уроки наживо і карта вашої англійської: що вже вмієте і куди рухатися далі.
            </p>
            <p className="mt-2 text-violet-200/80 text-base max-w-xl">
              Interactive live lessons for small groups — and a map of every student&apos;s progress.
            </p>

            {user ? (
              <Link href="/go"
                className="mt-10 inline-flex items-center gap-2 px-7 py-4 bg-white text-violet-700 font-bold text-lg rounded-2xl hover:bg-white/90 transition-colors shadow-xl shadow-violet-950/30">
                До мого кабінету <ArrowRight className="w-5 h-5" />
              </Link>
            ) : (
              <div className="mt-10 grid sm:grid-cols-2 gap-4 max-w-xl">
                <Door
                  href="/start"
                  Icon={GraduationCap}
                  title="Я учень"
                  text="Тест → ваша карта → пробний урок"
                  secondaryHref="/start/login"
                  secondary="Уже маю акаунт"
                  accent
                />
                <Door
                  href="/signup"
                  Icon={Presentation}
                  title="I'm a teacher"
                  text="Run live interactive lessons"
                  secondaryHref="/login"
                  secondary="Sign in"
                />
              </div>
            )}
          </div>

          {/* The real map screen, with a photo over its corner once there is one */}
          <div className="relative">
            <div aria-hidden className="absolute -inset-6 rounded-[2.5rem] bg-white/10 blur-2xl" />
            <Image src="/landing/map.webp" alt="My English Map — карта англійської учня" width={1600} height={1097} priority
              className="relative w-full h-auto rounded-2xl shadow-2xl shadow-indigo-950/50 ring-1 ring-white/20 lg:rotate-[1.5deg]" />
            <LandingPhoto slot="hero" alt="Онлайн-урок англійської" priority sizes="(min-width: 1024px) 18rem, 40vw"
              className="absolute -bottom-10 -left-6 w-[42%] aspect-[4/5] rounded-2xl ring-4 ring-white shadow-2xl shadow-indigo-950/40 rotate-[-4deg]" />
          </div>
        </section>
      </div>

      {/* ── For students (Ukrainian) ─────────────────────────────────── */}
      <section id="students" className="max-w-6xl mx-auto px-6 py-24">
        <div className="max-w-2xl">
          <p className="text-sm font-bold uppercase tracking-wide text-violet-600">Для учнів</p>
          <h2 className="mt-2 text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight">
            Дізнайтеся, що вже вмієте
          </h2>
          <p className="mt-4 text-slate-600 text-lg leading-relaxed">
            Короткий письмовий тест будує вашу <b>My English Map</b>: кожна зірка — вміння,
            колір — наскільки впевнено ви ним користуєтеся. Без оцінок і без стресу.
          </p>
        </div>

        <div className="mt-12 grid lg:grid-cols-[1fr_1.1fr] gap-10 items-center">
          <ol className="space-y-5">
            {([
              { Icon: ClipboardCheck, title: 'Тест', text: 'Відповідаєте у своєму темпі, можна зробити паузу — усе зберігається.' },
              { Icon: MapIcon, title: 'Карта', text: 'Одразу бачите свою карту і три наступні кроки, з яких варто почати.' },
              { Icon: CalendarCheck, title: 'Пробний урок', text: 'Записуєтеся на безкоштовний пробний урок — викладач уже знає вашу карту.' },
            ] as const).map((s, i) => (
              <li key={s.title} className="flex gap-4 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <span className="shrink-0 w-11 h-11 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center">
                  <s.Icon className="w-5 h-5" />
                </span>
                <span>
                  <span className="block font-bold text-slate-900">{i + 1}. {s.title}</span>
                  <span className="block text-slate-600 text-sm mt-0.5 leading-relaxed">{s.text}</span>
                </span>
              </li>
            ))}
            {!user && (
              <li className="pt-2">
                <Link href="/start"
                  className="inline-flex items-center gap-2 px-6 py-3.5 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl shadow-lg shadow-violet-600/25 transition-colors">
                  Пройти тест <ArrowRight className="w-4 h-4" />
                </Link>
              </li>
            )}
          </ol>
          <div className="relative">
            <div aria-hidden className="absolute -inset-4 rounded-[2rem] bg-gradient-to-br from-violet-200 to-indigo-200 blur-2xl opacity-60" />
            <Image src="/landing/next-steps.webp" alt="Три наступні кроки з карти і запис на безкоштовний пробний урок" width={1200} height={944}
              className="relative w-full h-auto rounded-2xl shadow-2xl shadow-indigo-900/20 ring-1 ring-slate-900/5" />
          </div>
        </div>
      </section>

      {/* ── Why it's engaging (owner, 2026-12-19): interactive, adaptive, simulations ── */}
      <section className="bg-gradient-to-b from-white to-violet-50/60 border-y border-slate-100">
        <div className="max-w-6xl mx-auto px-6 py-24">
          <div className="max-w-2xl">
            <p className="text-sm font-bold uppercase tracking-wide text-violet-600">Чому цікаво · Why it&apos;s different</p>
            <h2 className="mt-2 text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight">
              Урок, у якому ви не глядач
            </h2>
            <p className="mt-4 text-slate-600 text-lg leading-relaxed">
              Кожна вправа йде на вашому екрані: ви відповідаєте, сперечаєтеся, граєте роль — а викладач бачить усе наживо.
            </p>
          </div>

          <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {([
              { Icon: MousePointerClick, title: 'Інтерактивно', en: 'Interactive', text: 'Ігри зі словами, вікторини, дебати, спільна дошка — кожен відповідає зі свого телефона чи ноутбука.', tone: 'bg-violet-100 text-violet-700' },
              { Icon: SlidersHorizontal, title: 'Адаптивно', en: 'Adaptive', text: 'Тест підлаштовується під ваші відповіді, а викладач підбирає уроки під вашу карту — без зайвого і без нудного.', tone: 'bg-sky-100 text-sky-700' },
              { Icon: Drama, title: 'Симуляції', en: 'Simulations', text: 'Кібератака, кризова команда, розслідування, пітч інвесторам: у кожного своя роль, і розв\'язати ситуацію можна лише англійською.', tone: 'bg-amber-100 text-amber-700' },
              { Icon: Mic, title: 'Більше говоріння', en: 'More speaking', text: 'Ролі, пари, таймери і дебати: говорите ви, а не викладач. Саме так зникає мовний бар\'єр.', tone: 'bg-emerald-100 text-emerald-700' },
            ] as const).map(f => (
              <div key={f.title} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm hover:shadow-md transition-shadow">
                <span className={`w-11 h-11 rounded-xl flex items-center justify-center ${f.tone}`}><f.Icon className="w-5 h-5" /></span>
                <p className="mt-4 font-extrabold text-slate-900 text-lg">{f.title}</p>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{f.en}</p>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{f.text}</p>
              </div>
            ))}
          </div>

          {/* Real simulation lessons from the library */}
          <div className="mt-14">
            <div className="flex items-end justify-between gap-4">
              <p className="font-bold text-slate-900">Симуляції з нашої бібліотеки</p>
              <Link href="/public-lessons" className="text-sm font-semibold text-violet-700 hover:text-violet-900">Усі уроки →</Link>
            </div>
            <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-4">
              {SIMULATIONS.map(sim => (
                <Link key={sim.title} href="/public-lessons" className="group relative aspect-[4/3] rounded-2xl overflow-hidden shadow-sm">
                  <Image src={sim.cover} alt={sim.title} fill sizes="(min-width: 1024px) 18rem, 50vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />
                  <span className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />
                  <span className="absolute left-3 right-3 bottom-3">
                    <span className="inline-block text-[10px] font-bold uppercase tracking-wide text-amber-300">{sim.kind}</span>
                    <span className="block text-sm font-bold text-white leading-snug">{sim.title}</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Photo strip (only once the photos are added) ───────────────── */}
      {(hasLandingPhoto('student') || hasLandingPhoto('group') || hasLandingPhoto('words')) && (
        <section className="max-w-6xl mx-auto px-6 pb-24">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <LandingPhoto slot="student" alt="Учень на онлайн-уроці" className="col-span-2 aspect-[16/10] rounded-3xl" />
            <LandingPhoto slot="group" alt="Урок у маленькій групі" className="aspect-square md:aspect-auto rounded-3xl" />
            <LandingPhoto slot="words" alt="Слова уроку на телефоні" className="aspect-square md:aspect-auto rounded-3xl" />
          </div>
        </section>
      )}

      {/* ── For teachers (English) ───────────────────────────────────── */}
      <section id="teachers" className="bg-slate-900 text-white">
        <div className="max-w-6xl mx-auto px-6 py-24 grid lg:grid-cols-[1.35fr_1fr] gap-12 items-center">
          <div className="relative order-2 lg:order-1">
            <div aria-hidden className="absolute -inset-4 rounded-[2rem] bg-violet-500/30 blur-3xl" />
            <Image src="/landing/live-lesson.webp" alt="The teacher's screen in a live lesson: what each student sees and does" width={1400} height={994}
              className="relative w-full h-auto rounded-2xl shadow-2xl ring-1 ring-white/10" />
            <LandingPhoto slot="teacher" alt="A teacher running an online lesson" sizes="12rem"
              className="hidden sm:block absolute -bottom-8 -right-6 w-44 aspect-square rounded-2xl ring-4 ring-slate-900 shadow-xl" />
          </div>
          <div className="order-1 lg:order-2">
            <p className="text-sm font-bold uppercase tracking-wide text-violet-300">For teachers</p>
            <h2 className="mt-2 text-3xl md:text-4xl font-extrabold tracking-tight">
              See what every student is doing — live
            </h2>
            <p className="mt-4 text-slate-300 text-lg leading-relaxed">
              Launch a lesson, students join with a code, and every activity runs on their screens while you see
              each answer as it happens.
            </p>
            <ul className="mt-8 space-y-4">
              {([
                { Icon: Zap, title: '25+ activities', text: 'Word games, debates, role-plays, reading, a shared board.' },
                { Icon: MonitorPlay, title: 'A guide for every step', text: 'What is happening now and which button to press next.' },
                { Icon: MessagesSquare, title: 'Built for small groups', text: '1-on-1, pairs or groups — everyone takes part.' },
              ] as const).map(f => (
                <li key={f.title} className="flex gap-3">
                  <span className="shrink-0 w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-violet-200">
                    <f.Icon className="w-5 h-5" />
                  </span>
                  <span>
                    <span className="block font-bold">{f.title}</span>
                    <span className="block text-slate-400 text-sm mt-0.5">{f.text}</span>
                  </span>
                </li>
              ))}
            </ul>
            {!user && (
              <div className="mt-10 flex flex-wrap gap-3">
                <Link href="/signup" className="px-6 py-3.5 bg-white text-slate-900 font-bold rounded-xl hover:bg-violet-50 transition-colors">
                  {SIGNUP_CTA}
                </Link>
                <Link href="/login" className="px-6 py-3.5 border border-white/25 text-white font-bold rounded-xl hover:bg-white/10 transition-colors">
                  Sign in
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── Closing doors ────────────────────────────────────────────── */}
      {!user && (
        <section className="max-w-6xl mx-auto px-6 py-20">
          <div className="rounded-[2rem] bg-gradient-to-br from-violet-600 to-indigo-700 px-6 py-12 md:px-12 text-center shadow-xl shadow-violet-600/20">
            <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">З чого почнемо? · Where do we start?</h2>
            <div className="mt-8 grid sm:grid-cols-2 gap-4 max-w-2xl mx-auto text-left">
              <Door href="/start" Icon={GraduationCap} title="Я учень" text="Пройти тест і отримати карту"
                secondaryHref="/start/login" secondary="Уже маю акаунт" accent />
              <Door href="/signup" Icon={Presentation} title="I'm a teacher" text="Create a free account"
                secondaryHref="/login" secondary="Sign in" />
            </div>
          </div>
        </section>
      )}
    </main>
  )
}

/** One of the two equal entry doors: a big link + a small «already have an account» link. */
function Door({ href, Icon, title, text, secondaryHref, secondary, accent = false }: {
  href: string
  Icon: typeof GraduationCap
  title: string
  text: string
  secondaryHref: string
  secondary: string
  accent?: boolean
}) {
  return (
    <div className={`rounded-2xl p-5 flex flex-col gap-3 ${accent ? 'bg-white shadow-xl shadow-violet-950/25' : 'bg-white/10 border border-white/25 backdrop-blur'}`}>
      <Link href={href} className="group flex items-center gap-3">
        <span className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${accent ? 'bg-violet-600 text-white' : 'bg-white text-violet-700'}`}>
          <Icon className="w-5 h-5" />
        </span>
        <span className="flex-1">
          <span className={`flex items-center gap-1.5 text-lg font-extrabold ${accent ? 'text-slate-900' : 'text-white'}`}>
            {title}<ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </span>
          <span className={`block text-sm ${accent ? 'text-slate-500' : 'text-violet-100'}`}>{text}</span>
        </span>
      </Link>
      <Link href={secondaryHref} className={`text-sm font-semibold ${accent ? 'text-violet-700 hover:text-violet-900' : 'text-white/85 hover:text-white'}`}>
        {secondary} →
      </Link>
    </div>
  )
}
