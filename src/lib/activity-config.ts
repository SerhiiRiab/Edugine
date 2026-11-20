// lesson_activities.config is NOT NULL DEFAULT '{}' and holds keys owned by
// different editors (timer, instructions, swipe labels, …). Writers send a
// patch rather than a whole object so one editor never wipes another's keys.
// A null/undefined value in the patch removes that key.
export type ConfigPatch = Record<string, unknown>

export function mergeActivityConfig(
  current: Record<string, unknown> | null | undefined,
  patch: ConfigPatch,
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...(current ?? {}) }
  for (const [key, value] of Object.entries(patch)) {
    if (value === null || value === undefined) delete next[key]
    else next[key] = value
  }
  return next
}
