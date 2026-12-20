// «Три наступні кроки» (docs/karta/spec.md): clusters on the border whose
// firm prerequisites the student all knows. Order: the student's goal →
// clusters whose soft prerequisites are known too → clusters that the most
// other clusters depend on. Each step is shown as a skill.
// Pure: unit-tested in next-steps.test.ts.

import type { Goal } from '@/lib/auth/roles'
import type { MapEdge, MapState } from './engine'

export interface StepCluster { code: string; position: number }

export interface ClusterStateRow { state: MapState; provisional?: boolean }

export interface NextStepPick {
  code: string
  /** border: the next thing to learn; passive: turn recognition into use
   *  (only used to fill up when fewer than `count` clusters are on the border). */
  kind: 'border' | 'passive'
  forGoal: boolean
}

/** Student-facing skill wording per cluster (Ukrainian). */
export const CLUSTER_SKILLS: Record<string, string> = {
  G1: 'говорити про звички і про те, що відбувається зараз (Present Simple / Continuous)',
  G2: 'розповідати про минуле (Past Simple / Continuous, used to)',
  G3: 'розповідати про свій досвід (Present Perfect)',
  G4: 'говорити, як довго щось триває (Present Perfect Continuous)',
  G5: 'пояснювати, що сталося раніше за іншу подію (Past Perfect)',
  G6: 'говорити про плани й прогнози (will / going to)',
  G7: 'говорити про реальні й уявні умови (умовні 1 і 2 типу)',
  G8: 'говорити про те, що могло б статися, і про жалі (умовні 3 типу, wish)',
  G9: 'описувати події без того, хто їх робить (пасив)',
  G10: 'висловлювати обов’язок, можливість і припущення (модальні дієслова)',
  G11: 'переказувати чужі слова й питання (непряма мова)',
  G12: 'уточнювати, про кого чи що йдеться (who / which / that / whose)',
  G13: 'правильно поєднувати дієслова: enjoy doing, decide to do (герундій та інфінітив)',
  G14: 'порівнювати й говорити про кількість (cheaper, much / many)',
  G15: 'вживати артиклі й some / any, розрізняти злічуване й незлічуване',
  G16: 'вживати прийменники місця й часу (next to, on Monday, at 7)',
  G17: 'ставити наголос інверсією і cleft (Never have I…, What we need is…)',
  G18: 'говорити обережно й безособово (It is said that…, appears to)',
  G19: 'оцінювати минуле й умови з відтінками (may have done, Should you need…)',
  G20: 'писати й говорити стилістично точно (subjunctive, еліпсис, інверсія)',
  L1: 'говорити про роботу й кар’єру',
  L2: 'домовлятися в побуті, подорожах і сервісах',
  L3: 'вживати сталі вирази з make / do / take / have',
  L4: 'вживати побутові фразові дієслова (take off, run out of)',
  L5: 'утворювати слова: bore → boring, help → helpful',
  L6: 'зв’язувати думки: although, despite, however, so that',
  L7: 'обирати регістр і сильні колокації (raise concerns, meet a deadline)',
  L8: 'говорити про фінанси, стратегію, проєкти й людей на роботі',
  L9: 'вживати ідіоми і тонко розрізняти близькі слова',
  L10: 'говорити про маркетинг, продажі, гроші компанії й наради',
  L11: 'вести переговори: ставити умови, погоджуватися й відмовляти ввічливо',
  F1: 'розповідати про досвід і події',
  F2: 'висловлювати думку, погоджуватися й заперечувати',
  F3: 'порівнювати варіанти й обирати',
  F4: 'пояснювати проблему, скаржитися й просити',
  F5: 'говорити про уявні ситуації',
  F6: 'підтримувати розмову: реагувати й перепитувати',
  F7: 'презентувати й пояснювати цифри та складні речі',
  F8: 'переконувати й вести переговори',
  F9: 'вести наради й складні розмови дипломатично',
  F10: 'гнучко перемикати регістр і говорити переконливо без підготовки',
  F11: 'говорити на роботі: дзвінки, наради, коротка презентація, співбесіда',
  W1: 'писати ділові листи, звіти й пропозиції',
  W2: 'писати прості ділові листи: прохання, скаргу, лист після зустрічі',
  R1: 'розуміти суть і деталі тексту',
  R2: 'розуміти підтекст, тон і аргументацію',
  R3: 'читати складні й художні тексти з усіма відтінками',
}

/** Which clusters matter most for each goal. */
export const GOAL_CLUSTERS: Record<Goal, string[]> = {
  job: ['L1', 'F2', 'F4', 'G10', 'G9', 'G3'],
  relocation: ['L2', 'F4', 'L4', 'G10', 'G6'],
  exam: ['G8', 'G11', 'L5', 'L6', 'R1', 'G4', 'G5', 'G9'],
  travel: ['L2', 'L4', 'F4', 'G6', 'G14'],
  study: ['R1', 'L6', 'L5', 'G9', 'G12'],
  people: ['F1', 'F2', 'G2', 'G3', 'G6'],
  content: ['R1', 'L4', 'G2', 'G11'],
  self: [],
  other: [],
}

export function nextSteps(
  clusters: StepCluster[],
  edges: MapEdge[],
  states: Record<string, ClusterStateRow | undefined>,
  goals: Goal[],
  count = 3,
): NextStepPick[] {
  const knows = (c: string) => states[c]?.state === 'knows'
  const prereqs = (c: string, kind: 'firm' | 'soft') => edges.filter(e => e.to_code === c && e.kind === kind).map(e => e.from_code)

  // How many clusters depend on c, directly or through others (any edge).
  const dependents = new Map<string, number>()
  for (const { code } of clusters) {
    const seen = new Set<string>()
    const stack = [code]
    while (stack.length) {
      const cur = stack.pop()!
      for (const e of edges) if (e.from_code === cur && !seen.has(e.to_code)) { seen.add(e.to_code); stack.push(e.to_code) }
    }
    dependents.set(code, seen.size)
  }

  const goalSet = new Set(goals.flatMap(g => GOAL_CLUSTERS[g] ?? []))
  const rank = (a: StepCluster, b: StepCluster) => {
    const ga = goalSet.has(a.code) ? 0 : 1
    const gb = goalSet.has(b.code) ? 0 : 1
    if (ga !== gb) return ga - gb
    const sa = prereqs(a.code, 'soft').every(knows) ? 0 : 1
    const sb = prereqs(b.code, 'soft').every(knows) ? 0 : 1
    if (sa !== sb) return sa - sb
    const da = dependents.get(a.code) ?? 0
    const db = dependents.get(b.code) ?? 0
    if (da !== db) return db - da
    return a.position - b.position
  }

  const pick = (state: MapState) => clusters
    .filter(c => states[c.code]?.state === state && prereqs(c.code, 'firm').every(knows))
    .sort(rank)

  const out: NextStepPick[] = pick('border').map(c => ({ code: c.code, kind: 'border', forGoal: goalSet.has(c.code) }))
  if (out.length < count) {
    for (const c of pick('passive')) out.push({ code: c.code, kind: 'passive', forGoal: goalSet.has(c.code) })
  }
  return out.slice(0, count)
}
