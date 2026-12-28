// Pixels, the app's measure (README › Measures: pixels). They replace the meters in
// measures.ts, which stay only until both labs stop using them.
//   x = 0 at the front bumper, grows to the back
//   y = 0 at the ground, grows up
//   z = 0 at the center of the car, grows to the side

import { UNIT_M } from './measures'

/** The drawing space, the same for every car. Each archetype has its own tighter limits. */
export const BOX_PX = { length: 800, width: 600, height: 400 } as const

/** One wheel unit. Fixed: a bigger wheel doesn't change it. */
export const WHEEL_PX = 100

export type SizePx = Record<keyof typeof BOX_PX, number>
export const fitsBoxPx = (car: SizePx) => car.length <= BOX_PX.length && car.width <= BOX_PX.width && car.height <= BOX_PX.height

/** Only to bring old data in meters over to pixels, and back. */
export const mToPx = (m: number) => (m / UNIT_M) * WHEEL_PX
export const pxToM = (px: number) => (px / WHEEL_PX) * UNIT_M
