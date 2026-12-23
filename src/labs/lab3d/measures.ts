// TEMPORARY mirror of src/core (coordinator's draft, same names).
// Delete this file and import from src/core once that PR merges.

export const SCALE = 64
/** One wheel unit: whole 15" wheel with tire, real meters. */
export const UNIT_M = 0.63
/** Box limit at 1:64, cm. */
export const BOX_CM = { length: 8, width: 5 } as const
/** Box limit in real meters. */
export const BOX_MAX_M = { length: scaleCmToM(BOX_CM.length), width: scaleCmToM(BOX_CM.width) } as const
/** Whole wheel diameter by rim size, real meters. 15" is UNIT_M. */
export const WHEEL_PRESETS_M = { 13: 0.57, 16: 0.65, 20: 0.74 } as const

export function mToUnits(m: number) {
  return m / UNIT_M
}
export function unitsToM(u: number) {
  return u * UNIT_M
}
export function mToScaleCm(m: number) {
  return (m / SCALE) * 100
}
export function scaleCmToM(cm: number) {
  return (cm / 100) * SCALE
}
export function fitsBox(lengthM: number, widthM: number) {
  return lengthM <= BOX_MAX_M.length && widthM <= BOX_MAX_M.width
}

export type ArchetypeId = 'coupe' | 'muscle' | 'suv'
export type LimitParam =
  | 'wheelbase'
  | 'frontOverhang'
  | 'rearOverhang'
  | 'width'
  | 'rideHeight'
  | 'beltHeight'
  | 'roofHeight'
  | 'cowl'
  | 'roofLength'
  | 'wheelDiameter'
export type LimitRange = { min: number; max: number; default: number }
export type LimitsFile = {
  schema: 1
  archetype: ArchetypeId
  scale: typeof SCALE
  box: { lengthM: number; widthM: number }
  params: Record<LimitParam, LimitRange>
  clamped: string[]
}
