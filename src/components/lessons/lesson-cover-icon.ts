import type { ComponentType } from 'react'
import { GraduationCap } from 'lucide-react'
import { SKILL_CATEGORIES, type SkillCategoryId } from '@/lib/mechanics/skill-categories'

type IconType = ComponentType<{ className?: string }>

// Content a lesson is wrapped around rather than what it's about.
const SUPPORTING_MECHANICS = new Set(['content_block', 'lesson_board'])

/** The mechanic a lesson uses most (first one wins a tie), ignoring content
 *  blocks and boards unless there's nothing else. */
export function mainMechanic(mechanicIds: string[]): string | null {
  const core = mechanicIds.filter((id) => !SUPPORTING_MECHANICS.has(id))
  const counts = new Map<string, number>()
  for (const id of core.length > 0 ? core : mechanicIds) counts.set(id, (counts.get(id) ?? 0) + 1)
  let best: string | null = null
  for (const [id, n] of counts) if (best === null || n > counts.get(best)!) best = id
  return best
}

const TAG_TO_CATEGORY: Record<string, SkillCategoryId> = {
  simulation: 'simulations', simulations: 'simulations', roleplay: 'simulations', 'role-play': 'simulations',
  storytelling: 'simulations',
  speaking: 'discussion-speaking', discussion: 'discussion-speaking', conversation: 'discussion-speaking',
  debate: 'discussion-speaking', pronunciation: 'discussion-speaking',
  grammar: 'knowledge-check', vocabulary: 'knowledge-check', vocab: 'knowledge-check', quiz: 'knowledge-check',
  reading: 'text-reading', listening: 'text-reading', video: 'text-reading', writing: 'text-reading',
}

/** Placeholder icon for lists that load a lesson's tags but not its mechanics. */
export function lessonIconFromTags(tags: string[] | null | undefined): IconType {
  for (const tag of tags ?? []) {
    const id = TAG_TO_CATEGORY[tag.toLowerCase()]
    const category = id && SKILL_CATEGORIES.find((c) => c.id === id)
    if (category) return category.Icon
  }
  return GraduationCap
}
