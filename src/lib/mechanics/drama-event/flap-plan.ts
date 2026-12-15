// Timing for the split-flap event board (EventWheel). Pure, tested.

/**
 * Indices the board shows on its way to `target`, one flip each: `rounds - 1`
 * full rounds through all `n` types, then on to `target` (where it ends). `from` is
 * what is showing now (-1 = the "ready" card, before the first type).
 */
export function flapSequence(from: number, target: number, n: number, rounds = 3): number[] {
  const start = from < 0 ? -1 : from
  const offset = ((target - start) % n + n) % n || n
  const steps = (rounds - 1) * n + offset
  const seq: number[] = []
  for (let k = 1; k <= steps; k++) seq.push((((start + k) % n) + n) % n)
  return seq
}

/** Flip durations (ms): fast, then slowing down, scaled to `total` ms. */
export function flapDurations(steps: number, total = 3200): number[] {
  const raw = Array.from({ length: steps }, (_, k) => 50 + 260 * Math.pow(k / Math.max(steps - 1, 1), 3))
  const sum = raw.reduce((a, b) => a + b, 0)
  return raw.map(d => (d * total) / sum)
}
