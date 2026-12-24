// User story У2: one main action at the top of /student. Pure, tested.

export type NextAction =
  | { kind: 'live' }
  | { kind: 'result'; isNew: boolean }
  | { kind: 'homework'; id: string; title: string; dueAt: string | null; started: boolean; more: number }
  | { kind: 'continue_test'; slug: string; answered: number; total: number }
  | { kind: 'take_test'; slug: string }
  | { kind: 'trial_scheduled'; at: string }
  | { kind: 'trial_waiting' }
  | { kind: 'book_trial' }
  | { kind: 'open_map'; skill: string | null }
  | { kind: 'none' }

export function nextAction(s: {
  liveLessons: number
  result: { viewed: boolean; answered: boolean } | null
  /** Open homework, the one due first first. */
  homework?: { id: string; title: string; dueAt: string | null; started: boolean }[]
  tests: { slug: string; state: 'new' | 'in_progress' | 'finished'; answered: number; total: number }[]
  hasMap: boolean
  firstStepSkill: string | null
  trial: { status: string; scheduledAt: string | null } | null
  now: number
}): NextAction {
  if (s.liveLessons > 0) return { kind: 'live' }
  if (s.result && !s.result.answered) return { kind: 'result', isNew: !s.result.viewed }
  const hw = s.homework?.[0]
  if (hw) return { kind: 'homework', ...hw, more: (s.homework?.length ?? 1) - 1 }
  const open = s.tests.find(t => t.state === 'in_progress')
  if (open) return { kind: 'continue_test', slug: open.slug, answered: open.answered, total: open.total }
  if (!s.hasMap) {
    const fresh = s.tests.find(t => t.state === 'new')
    return fresh ? { kind: 'take_test', slug: fresh.slug } : { kind: 'none' }
  }
  if (s.trial?.status === 'scheduled' && s.trial.scheduledAt && Date.parse(s.trial.scheduledAt) > s.now - 2 * 3600_000) {
    return { kind: 'trial_scheduled', at: s.trial.scheduledAt }
  }
  if (s.trial && (s.trial.status === 'new' || s.trial.status === 'contacted' || s.trial.status === 'scheduled')) return { kind: 'trial_waiting' }
  if (!s.trial && !s.result) return { kind: 'book_trial' }
  return { kind: 'open_map', skill: s.firstStepSkill }
}
