// TEMPORARY mirror of the shared measures requested for src/core/.
// Swap these imports to src/core once the coordinator lands them.

export const SCALE = 64
/** One wheel unit: whole 15" wheel with tire, real meters. */
export const WHEEL_UNIT_M = 0.63
/** Box limit at 1:64, in meters. */
export const BOX_SCALE_M = { length: 0.08, width: 0.05 } as const
/** Box limit in real meters (box × scale). */
export const BOX_REAL_M = { length: BOX_SCALE_M.length * SCALE, width: BOX_SCALE_M.width * SCALE } as const
/** Whole wheel diameter by rim size, real meters. */
export const RIM_WHEEL_M = { 13: 0.57, 15: 0.63, 16: 0.65, 20: 0.74 } as const

export const toScaleCm = (m: number) => (m / SCALE) * 100
export const toUnits = (m: number) => m / WHEEL_UNIT_M

export type Archetype = 'coupe' | 'muscle' | 'suv'
export type ParamRange = { min: number; max: number; default: number }
export type LimitsFile = {
  schema: 1
  archetype: Archetype
  scale: typeof SCALE
  box: { lengthM: number; widthM: number }
  params: Record<string, ParamRange>
  clamped: string[]
}
