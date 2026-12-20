// The «Бізнес» filter on the star map (owner, 2026-12-20): topics of work and
// business English, at every level. View only: states and next steps don't change.
export const BUSINESS_CLUSTERS: readonly string[] = [
  'L1', // робота і кар'єра (B1)
  'L10', 'L11', 'F11', 'W2', // ділова англійська B1–B2 (128)
  'L8', 'F7', 'F8', 'F9', 'W1', // C1: професійна лексика, презентації, переговори, наради, ділове письмо
]

const SET = new Set(BUSINESS_CLUSTERS)
export const isBusinessCluster = (code: string): boolean => SET.has(code)
