// Numbers on a slider.

export const round = (v: number, d = 4) => Math.round(v * 10 ** d) / 10 ** d

/** Which steps of a slider break a rule. Rules it can't fix, broken at every step, are left out: red always points at the control to move. */
export function bandOf({ min, max, step }: { min: number; max: number; step: number }, checksAt: (v: number) => { pass: boolean }[]): boolean[] {
  const steps = Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => checksAt(round(min + i * step, 2)))
  const fixable = steps[0].map((_, r) => steps.some((s) => s[r].pass))
  return steps.map((s) => s.every((c, r) => c.pass || !fixable[r]))
}
