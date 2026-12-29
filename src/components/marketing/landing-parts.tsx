import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, type LucideIcon } from 'lucide-react'

// Shared by the student landing (/) and the teacher landing (/teachers).

const COVERS = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/lesson-images/39900a2f-4dac-42c5-8c5b-17ba73effa0e/`
/** Public simulation lessons shown on the landings (covers from the library;
 *  labels checked against each lesson's real mechanics). */
export const SIMULATIONS = [
  { title: 'Cyber Attack: 60 Minutes to Respond', kind: 'Crisis event', cover: COVERS + '6ef911c2-ab9c-45f2-a4d6-0e1791a972b5.webp' },
  { title: 'Solve the Crime: Mystery Investigation', kind: 'Hidden roles', cover: COVERS + 'ef2b80bd-21c7-4c74-ac13-0528c3ed7893.webp' },
  { title: 'Shark Tank: Build and Pitch a Business', kind: 'Mission', cover: COVERS + '71bdcd35-e491-45b5-822a-aee3d3718f66.webp' },
  { title: 'Hotel Check-In: This Isn’t the Room I Booked', kind: 'Role-play', cover: COVERS + '330fa04b-c3d0-42c8-9a68-bc231b73ddca.webp' },
]

/** The four simulation covers in a grid, each linking to the public library. */
export function SimulationGrid({ heading, more }: { heading: string; more: string }) {
  return (
    <div className="mt-14">
      <div className="flex items-end justify-between gap-4">
        <p className="font-bold text-ink">{heading}</p>
        <Link href="/public-lessons" className="text-sm font-semibold text-brand-700 hover:text-brand-900">{more} →</Link>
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
  )
}

/** A big entry link + a small «already have an account» link. */
export function Door({ href, Icon, title, text, secondaryHref, secondary, accent = false }: {
  href: string
  Icon: LucideIcon
  title: string
  text: string
  secondaryHref: string
  secondary: string
  accent?: boolean
}) {
  return (
    <div className={`rounded-2xl p-5 flex flex-col gap-3 ${accent ? 'bg-white border border-slate-200 shadow-xl shadow-slate-900/10' : 'bg-white/10 border border-white/25 backdrop-blur'}`}>
      <Link href={href} className="group flex items-center gap-3">
        <span className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${accent ? 'bg-brand-600 text-white' : 'bg-white text-brand-700'}`}>
          <Icon className="w-5 h-5" />
        </span>
        <span className="flex-1">
          <span className={`flex items-center gap-1.5 text-lg font-extrabold ${accent ? 'text-ink' : 'text-white'}`}>
            {title}<ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </span>
          <span className={`block text-sm ${accent ? 'text-ink-soft' : 'text-slate-200'}`}>{text}</span>
        </span>
      </Link>
      <Link href={secondaryHref} className={`text-sm font-semibold ${accent ? 'text-brand-700 hover:text-brand-900' : 'text-white/85 hover:text-white'}`}>
        {secondary} →
      </Link>
    </div>
  )
}
