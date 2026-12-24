// What people will be allowed to do in the main app's editor, per control.
//
// SIMULATED for now: the 3D Lab sets the real limits (core LimitsFile). Until it
// does, these are the 2D lab limits, where a coupe still reads as a coupe. Swap
// the values here; the sliders and the drawing only read `APP_LIMITS`.

import { LAB_LIMITS_UNITS } from './archetypes'
import { LINE_MAX, type CoupeParams, type LineKey } from './coupe'

export type Limit = readonly [min: number, max: number]

const ALL: Limit = [0, LINE_MAX]

export const APP_LIMITS: {
  simulated: boolean
  /** Wheel units. */
  sizes: Record<keyof CoupeParams, Limit>
  /** 0 straight → 10 curved. */
  lines: Record<LineKey, Limit>
} = {
  simulated: true,
  sizes: { ...LAB_LIMITS_UNITS.coupe, cabinWidth: [1.7, 2] },
  lines: { nose: ALL, hood: ALL, windshield: ALL, roof: ALL, tail: ALL, corners: ALL },
}
