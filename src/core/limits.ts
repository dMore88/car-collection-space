// limits.json schema: written by the 3D Lab, read by the app (README › Internal tools).
import type { ArchetypeId } from './hardpoints'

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

/** Range in real meters. */
export interface LimitRange {
  min: number
  max: number
  default: number
}

export interface LimitsFile {
  schema: 1
  archetype: ArchetypeId
  scale: 64
  box: { lengthM: number; widthM: number }
  params: Record<LimitParam, LimitRange>
  /** Params whose range was cut to fit the box. */
  clamped: LimitParam[]
}
