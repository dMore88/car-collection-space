// TEMPORARY local copies of the shared measures. Requested from the coordinator
// for src/core/; swap these for imports from '../../core' once they land.

/** 1 unit = one whole 15" wheel with tire, real meters. Never changes. */
export const UNIT_M = 0.63
/** v1 has one scale: 1:64. */
export const SCALE = 64
/** Box limit at 1:64, in cm. */
export const BOX_CM = { length: 8, width: 5 } as const

export const mToUnits = (m: number) => m / UNIT_M
export const unitsToM = (u: number) => u * UNIT_M
/** Real meters → cm on the desk at 1:64. */
export const mToScaleCm = (m: number) => (m * 100) / SCALE

/** Box limit converted to real meters (8 cm → 5.12 m, 5 cm → 3.2 m). */
export const BOX_M = { length: (BOX_CM.length * SCALE) / 100, width: (BOX_CM.width * SCALE) / 100 } as const

/** Whole wheel diameter (rim + tire), real meters. 33" = large off-road test size. */
export const WHEEL_PRESETS_M = { '13"': 0.57, '16"': 0.65, '20"': 0.74, '33" off-road': 0.84 } as const
