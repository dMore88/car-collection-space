// The drawn coupe as plain numbers, for the 3D Lab. Real meters.
//   x = from the front bumper to the back · y = up from the ground
//   z = half width, from the center line out to the right side

import type { Point } from '../../core'
import type { CoupeParams, Lines } from './coupe'
import type { LabHardpoints } from './model'

/** Upper and lower edge of a side shape at one x. */
export interface ProfilePoint {
  x: number
  top: number
  bottom: number
}

export interface SideShape {
  /** Closed, last point joins the first. Wheel arches are cut out, as drawn. */
  outline: Point[]
  /** Sampled at even steps along x, both ends included. Over a wheel, `bottom` is the arch. */
  profile: ProfilePoint[]
}

export interface HalfPoint {
  z: number
  y: number
}

/** Three outlines that fit together exactly: body + cabin = full, split at the beltline. */
export interface Split<T> {
  full: T
  body: T
  /** Above the beltline, cowl to tail. */
  cabin: T
}

export interface CoupeViews {
  side: Split<SideShape>
  /** Right half, closed along the center line (z = 0). Tires and mirrors not included. */
  front: Split<HalfPoint[]>
  rear: Split<HalfPoint[]>
  hardpoints: LabHardpoints
  /** Height of the body/cabin split. */
  beltline: number
  axles: { front: number; rear: number }
  wheel: { diameter: number; radius: number; archRadius: number }
}

export type CoupeViewsFn = (params: CoupeParams, lines?: Lines) => CoupeViews

/** Signature first, so the 3D Lab can start; the numbers land in the next commit. */
export const coupeViews: CoupeViewsFn = () => {
  throw new Error('coupeViews: not ready yet')
}
