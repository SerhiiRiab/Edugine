import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowRight, CalendarCheck, ClipboardCheck, GraduationCap, Map as MapIcon,
  MousePointerClick, SlidersHorizontal, Drama, Mic, TrendingUp, Shuffle, EyeOff, Route,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { SiteHeader } from '@/components/marketing/site-header'
import { LandingPhoto, hasLandingPhoto } from '@/components/marketing/landing-photo'
import { Door, SimulationGrid } from '@/components/marketing/landing-parts'
import { SCHOOL_NAME } from '@/lib/copy/positioning'
import { ENGLOBAL_ICONS } from '@/components/brand/englobal-mark'

// What a shared link shows (Telegram, Viber, Facebook…): Ukrainian, for students.
const TITLE = `${SCHOOL_NAME} — англійська за картою знань`
const DESCRIPTION = 'Живі уроки англійської з викладачем і карта ваших знань: що вже вмієте, що знаєте лише пасивно і що тримає вас на місці. Тест → карта → безкоштовний пробний урок.'
const OG_IMAGE = { url: 'https://www.edugine.app/og-englobal.jpg', width: 1200, height: 630, alt: TITLE }

export const metadata: Metadata = {
  icons: ENGLOBAL_ICONS,
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: 'https://www.edugine.app' },
  openGraph: {
    type: 'website', url: 'https://www.edugine.app', siteName: SCHOOL_NAME, locale: 'uk_UA',
    title: TITLE, description: DESCRIPTION, images: [OG_IMAGE],
  },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION, images: [OG_IMAGE.url] },
}

// The student landing (Ukrainian; owner, 2026-12-19: separate landings —
// teachers have /teachers, in English). Copy follows the owner's product
// description (docs/content/product-description.md) but promises only what
// is built. Screenshots in public/landing/ are rendered from the real components with
// demo data; photo slots: components/marketing/landing-photo.tsx.

export default async function Home() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  return (
    <main className="min-h-screen bg-slate-50">

      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <div className="relative overflow-hidden bg-gradient-to-br from-violet-600 via-purple-600 to-indigo-700">
        <div aria-hidden className="pointer-events-none absolute -top-32 -left-24 w-[32rem] h-[32rem] rounded-full bg-fuchsia-400/30 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-40 right-0 w-[36rem] h-[36rem] rounded-full bg-indigo-400/30 blur-3xl" />
        <SiteHeader user={user} variant="dark" signupHref="/start" brand={SCHOOL_NAME} />

        <section className="relative max-w-6xl mx-auto px-6 pt-10 pb-24 grid lg:grid-cols-[1.05fr_1fr] gap-12 items-center">
          <div>
            <p className="inline-flex items-center gap-2 bg-white/10 border border-white/20 rounded-full px-4 py-1.5 text-white/85 text-sm font-medium mb-6">
              <span aria-hidden className="relative flex w-2.5 h-2.5">
                <span className="absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75 animate-ping" />
                <span className="relative inline-flex w-2.5 h-2.5 rounded-full bg-rose-500" />
              </span>
              Живі уроки англійської з викладачем
            </p>
            <h1 className="text-4xl md:text-6xl font-extrabold text-white tracking-tight leading-[1.05]">
              Англійська за картою знань
            </h1>
            <p className="mt-5 text-violet-100 text-lg md:text-xl leading-relaxed max-w-xl">
              Ви і викладач бачите вашу карту: що вже вмієте, що знаєте лише пасивно, що забуваєте
              і що тримає вас на місці. З неї будуються уроки.
            </p>

            {user ? (
              <Link href="/go"
                className="mt-10 inline-flex items-center gap-2 px-7 py-4 bg-white text-violet-700 font-bold text-lg rounded-2xl hover:bg-white/90 transition-colors shadow-xl shadow-violet-950/30">
                До мого кабінету <ArrowRight className="w-5 h-5" />
              </Link>
            ) : (
              <div className="mt-10 max-w-md">
                <Door
                  href="/start"
                  Icon={GraduationCap}
                  title="Отримати свою карту"
                  text="Короткий тест → ваша карта → безкоштовний пробний урок"
                  secondaryHref="/start/login"
                  secondary="Уже маю акаунт"
                  accent
                />
                <p className="mt-5 text-sm text-violet-200">
                  Ви викладач? <Link href="/teachers" className="font-semibold text-white hover:underline">For teachers →</Link>
                </p>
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

      {/* ── The problem (owner's product description, 2026-12-07) ───────── */}
      <section className="max-w-6xl mx-auto px-6 pt-24">
        <div className="max-w-2xl">
          <p className="text-sm font-bold uppercase tracking-wide text-violet-600">Знайомо?</p>
          <h2 className="mt-2 text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight">
            Вчите англійську роками, а прогресу не видно
          </h2>
        </div>
        <div className="mt-10 grid md:grid-cols-3 gap-4">
          {([
            { Icon: TrendingUp, title: 'Плато', quote: 'Вчу англійську з п’ятого класу…', text: 'Роки уроків, курсів і застосунків — а відчуття, що стоїте на місці.' },
            { Icon: Shuffle, title: 'Пасивні знання', quote: 'Серіали дивлюся з субтитрами, майже все розумію. А сказати не можу.', text: 'Більшість знань пасивні: ви впізнаєте, але не вживаєте самі.' },
            { Icon: EyeOff, title: 'Невидимість', quote: 'Тест каже B1, а відчуття, що десь A2.', text: 'Рівень однією літерою не пояснює, що ви вже знаєте і що робити далі.' },
          ] as const).map(p => (
            <figure key={p.title} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <span className="w-10 h-10 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center"><p.Icon className="w-5 h-5" /></span>
              <p className="mt-4 font-extrabold text-slate-900">{p.title}</p>
              <blockquote className="mt-2 text-slate-700 italic leading-relaxed">«{p.quote}»</blockquote>
              <figcaption className="mt-3 text-sm text-slate-500 leading-relaxed">{p.text}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* ── For students (Ukrainian) ─────────────────────────────────── */}
      <section id="students" className="max-w-6xl mx-auto px-6 py-24">
        <div className="max-w-2xl">
          <p className="text-sm font-bold uppercase tracking-wide text-violet-600">Рішення</p>
          <h2 className="mt-2 text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight">
            Карта вашої англійської
          </h2>
          <p className="mt-4 text-slate-600 text-lg leading-relaxed">
            Замість однієї літери рівня — <b>My English Map</b>: кожна зірка — вміння, колір — як впевнено ви ним користуєтеся.
          </p>
        </div>

        <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {([
            { dot: 'bg-emerald-400', title: 'Знаєте', text: 'чим упевнено користуєтеся' },
            { dot: 'bg-sky-400', title: 'Впізнаєте', text: 'розумієте, але не вживаєте — найчастіше це і є плато' },
            { dot: 'bg-rose-400', title: 'Забувається', text: 'що колись знали, а тепер згасає' },
            { dot: 'bg-amber-400', title: 'Ростете', text: 'одразу за тим, що знаєте: ваш наступний крок' },
          ] as const).map(st => (
            <div key={st.title} className="flex gap-3 items-start bg-slate-900 rounded-2xl px-4 py-3.5">
              <span className={`mt-1.5 w-3 h-3 rounded-full shrink-0 ${st.dot} shadow-[0_0_12px_currentColor]`} />
              <span>
                <span className="block font-bold text-white">{st.title}</span>
                <span className="block text-sm text-slate-400 leading-snug">{st.text}</span>
              </span>
            </div>
          ))}
        </div>

        <div className="mt-14 grid lg:grid-cols-[1fr_1.1fr] gap-10 items-center">
          <ol className="space-y-4">
            {([
              { Icon: ClipboardCheck, title: 'Короткий тест', text: 'У своєму темпі, можна зробити паузу — усе зберігається. Без оцінок і без стресу.' },
              { Icon: MapIcon, title: 'Ваша карта', text: 'Одразу бачите, що вже вмієте (зазвичай більше, ніж думали), і три наступні кроки.' },
              { Icon: CalendarCheck, title: 'Безкоштовний пробний урок', text: 'Викладач уже бачить вашу карту і перевіряє те, чого не бачить тест, — мовлення.' },
              { Icon: Route, title: 'Уроки за картою', text: 'Не повторюєте те, що вже знаєте: працюєте з тим, що справді тримає. Карта оновлюється після уроків.' },
            ] as const).map((st, i) => (
              <li key={st.title} className="flex gap-4 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <span className="shrink-0 w-11 h-11 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center">
                  <st.Icon className="w-5 h-5" />
                </span>
                <span>
                  <span className="block font-bold text-slate-900">{i + 1}. {st.title}</span>
                  <span className="block text-slate-600 text-sm mt-0.5 leading-relaxed">{st.text}</span>
                </span>
              </li>
            ))}
            {!user && (
              <li className="pt-2">
                <Link href="/start"
                  className="inline-flex items-center gap-2 px-6 py-3.5 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl shadow-lg shadow-violet-600/25 transition-colors">
                  Отримати свою карту <ArrowRight className="w-4 h-4" />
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

        {/* Ordinary lessons vs lessons by the map */}
        <div className="mt-20 rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-sm">
          <div className="grid grid-cols-2 text-sm font-bold">
            <div className="px-5 py-4 bg-slate-50 text-slate-500">Звичайні уроки</div>
            <div className="px-5 py-4 bg-violet-600 text-white">Уроки за картою знань</div>
          </div>
          {([
            ['Рівень — одна літера: «B1»', 'Детальна картина: знаєте / впізнаєте / забувається / ростете'],
            ['Програма за підручником, підлаштована «на око»', 'Викладач будує урок з вашої карти'],
            ['Повторюєте те, що вже знаєте', 'Урок про те, що справді тримає вас на місці'],
            ['Персоналізацію неможливо перевірити', 'Ви бачите на карті, чому урок саме такий'],
            ['Прогрес — відчуття або тест раз на семестр', 'Прогрес видно на карті'],
          ] as const).map(([old, now]) => (
            <div key={old} className="grid grid-cols-2 text-sm border-t border-slate-100">
              <div className="px-5 py-3.5 text-slate-500">{old}</div>
              <div className="px-5 py-3.5 text-slate-800 font-medium bg-violet-50/50">{now}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Why it's engaging (owner, 2026-12-19): interactive, adaptive, simulations ── */}
      <section className="bg-gradient-to-b from-white to-violet-50/60 border-y border-slate-100">
        <div className="max-w-6xl mx-auto px-6 py-24">
          <div className="max-w-2xl">
            <p className="text-sm font-bold uppercase tracking-wide text-violet-600">Чому цікаво</p>
            <h2 className="mt-2 text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight">
              Урок, у якому ви не глядач
            </h2>
            <p className="mt-4 text-slate-600 text-lg leading-relaxed">
              Кожне завдання йде на вашому екрані: ви відповідаєте, сперечаєтеся, граєте роль — а викладач бачить усе наживо.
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
          <SimulationGrid heading="Уроки, де ви граєте роль" more="Більше уроків" />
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

      {/* ── Closing ──────────────────────────────────────────────────── */}
      {!user && (
        <section className="max-w-6xl mx-auto px-6 py-20">
          <div className="rounded-[2rem] bg-gradient-to-br from-violet-600 to-indigo-700 px-6 py-12 md:px-12 text-center shadow-xl shadow-violet-600/20">
            <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">Подивіться на свою англійську по-новому</h2>
            <p className="mt-3 text-violet-100">Тест без оцінок, у своєму темпі. Карта — одразу після нього.</p>
            <div className="mt-8 max-w-md mx-auto text-left">
              <Door href="/start" Icon={GraduationCap} title="Отримати свою карту" text="Пройти тест і записатися на пробний урок"
                secondaryHref="/start/login" secondary="Уже маю акаунт" accent />
            </div>
            <p className="mt-8 text-sm text-violet-200">
              Ви викладач? <Link href="/teachers" className="font-semibold text-white hover:underline">For teachers →</Link>
            </p>
          </div>
        </section>
      )}
      <footer className="border-t border-slate-200">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-500">
          <span><b className="text-slate-700">{SCHOOL_NAME}</b> · уроки проходять на платформі Edugine</span>
          <Link href="/teachers" className="font-semibold text-violet-700 hover:text-violet-900">For teachers →</Link>
        </div>
      </footer>
    </main>
  )
}
