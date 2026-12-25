import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import type { NextAction } from '@/lib/student/next-action'

// У2: the one main action at the top of /student (Ukrainian). A live lesson
// has its own card (LiveLessons), so 'live' and 'none' render nothing here.

function Card({ label, title, text, href, button }: { label: string; title: string; text?: string; href: string; button: string }) {
  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-violet-600 via-indigo-600 to-fuchsia-600 text-white p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center gap-5 shadow-xl shadow-violet-300/40">
      <span aria-hidden className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
      <span aria-hidden className="pointer-events-none absolute -left-8 -bottom-20 h-40 w-40 rounded-full bg-fuchsia-400/30 blur-2xl" />
      <div className="relative flex-1">
        <p className="inline-flex rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-white/90">{label}</p>
        <h2 className="text-2xl font-black tracking-tight mt-2">{title}</h2>
        {text && <p className="text-white/80 text-sm mt-1.5">{text}</p>}
      </div>
      <Link
        href={href}
        className="relative shrink-0 inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-6 py-3.5 font-semibold text-violet-700 shadow-lg shadow-violet-900/20 hover:bg-violet-50 transition-colors"
      >
        {button} <ArrowRight className="w-4 h-4" />
      </Link>
    </section>
  )
}

export function NextActionCard({ action }: { action: NextAction }) {
  switch (action.kind) {
    case 'result':
      return <Card label="Зараз" title={action.isNew ? 'Ваш результат пробного уроку готовий' : 'Результат пробного уроку'} text="Ваш рівень, що підтягнути насамперед і з чим продовжити." href="/student/result" button="Переглянути" />
    case 'homework':
      return (
        <Card
          label="Домашнє"
          title={action.title}
          text={[
            action.dueAt ? `До ${new Date(action.dueAt).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', timeZone: 'Europe/Kyiv' })}` : null,
            action.started ? 'Розпочато, можна продовжити з того самого місця.' : 'Домашнє до уроку на 10–15 хвилин.',
            action.more > 0 ? `І ще ${action.more} в «Домашньому».` : null,
          ].filter(Boolean).join(' ')}
          href={`/student/homework/${action.id}`}
          button={action.started ? 'Продовжити' : 'Почати'}
        />
      )
    case 'continue_test':
      return <Card label="Зараз" title="Продовжіть тест" text={`Виконано ${action.answered} з ${action.total}. Можна продовжити з того самого місця.`} href={`/test/${encodeURIComponent(action.slug)}/start`} button="Продовжити" />
    case 'take_test':
      return <Card label="Почніть звідси" title="Пройдіть тест і отримайте свою карту" text="Короткий письмовий тест. Відповіді зберігаються одразу, можна робити паузу." href={`/test/${encodeURIComponent(action.slug)}/start`} button="Пройти тест" />
    case 'trial_scheduled':
      return (
        <Card
          label="Наступний урок"
          title={`Пробний урок ${new Date(action.at).toLocaleString('uk-UA', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' })}`}
          text="Коли викладач почне урок, тут з’явиться кнопка «Увійти на урок». А поки можна подивитися свою карту."
          href="/student/map"
          button="Відкрити карту"
        />
      )
    case 'trial_waiting':
      return <Card label="Пробний урок" title="Ми отримали вашу заявку" text="Координатор зв’яжеться з вами, щоб домовитися про час. А поки можна подивитися свою карту." href="/student/map" button="Відкрити карту" />
    case 'book_trial':
      return <Card label="Наступний крок" title="Запишіться на безкоштовний пробний урок" text="Викладач перевірить вашу розмовну англійську і уточнить карту." href="/student/map#trial" button="Записатися" />
    case 'open_map':
      return <Card label="Наступний крок" title={action.skill ? `Далі: ${action.skill}` : 'Ваша карта'} text="Подивіться, що вже вмієте і що вчити далі." href="/student/map" button="Відкрити карту" />
    default:
      return null
  }
}
