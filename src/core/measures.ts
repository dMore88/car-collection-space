// Old measures, in real meters. New code uses pixels.ts. These stay until both labs stop using them.

/** 1 wheel unit = one whole 15" wheel with tire, in real meters. Never changes. */
export const UNIT_M = 0.63

/** v1 scale: 1:64. */
export const SCALE = 64

/** Box limit at scale, in cm. */
export const BOX_CM = { length: 8, width: 5 } as const

/** Whole-wheel diameters (real meters) by rim size in inches. */
export const WHEEL_PRESETS_M = { 13: 0.57, 16: 0.65, 20: 0.74 } as const
export type RimInches = keyof typeof WHEEL_PRESETS_M

export const mToUnits = (m: number) => m / UNIT_M
export const unitsToM = (u: number) => u * UNIT_M
export const mToScaleCm = (m: number) => (m * 100) / SCALE
export const scaleCmToM = (cm: number) => (cm * SCALE) / 100

/** Max real size allowed by the box, in meters. */
export const BOX_MAX_M = {
  length: scaleCmToM(BOX_CM.length),
  width: scaleCmToM(BOX_CM.width),
} as const

export const fitsBox = (lengthM: number, widthM: number) =>
  lengthM <= BOX_MAX_M.length && widthM <= BOX_MAX_M.width
