// Ukrainian plural forms: 1 студент, 2 студенти, 5 студентів (11–14 → many).
export function ukForm(n: number, one: string, few: string, many: string): string {
  const a = Math.abs(n) % 100
  const b = a % 10
  if (a > 10 && a < 15) return many
  if (b === 1) return one
  if (b >= 2 && b <= 4) return few
  return many
}

export const UK = {
  student: ['студент', 'студенти', 'студентів'],
  group: ['група', 'групи', 'груп'],
  lesson: ['урок', 'уроки', 'уроків'],
  answer: ['відповідь', 'відповіді', 'відповідей'],
  account: ['акаунта', 'акаунтів', 'акаунтів'],
  tutor: ['новий викладач', 'нові викладачі', 'нових викладачів'],
  request: ['заявка', 'заявки', 'заявок'],
} as const

/** «3 студенти» */
export function ukCount(n: number, forms: readonly [string, string, string]): string {
  return `${n} ${ukForm(n, forms[0], forms[1], forms[2])}`
}
