// One car as data: what the 2D Lab hands to the 3D Lab. Pure types and helpers,
// drafted here for src/core. Real meters, x from the front bumper, y from the ground.
//
// Every measure is stored once. What can be worked out is not stored:
//   length         = rearBumper.x
//   height         = roofEnd.y
//   front overhang = frontAxleX
//   rear axle      = frontAxleX + wheelbase
//   rear overhang  = rearBumper.x − rear axle
//   body height    = beltline − rideHeight
//   cabin height   = roofEnd.y − beltline
// Limits belong to the archetype, not to the car, so they are not in here either.

import type { ArchetypeId, Point } from '../../core'

/** The outline from the front bottom, over the roof, to the rear bottom. */
export const POINT_KEYS = [
  'frontChin', 'frontBumper', 'hoodFront', 'cowl', 'roofStart', 'roofEnd', 'deckStart', 'tailTop', 'tailCut', 'rearBumper', 'rearChin',
] as const
export type PointKey = (typeof POINT_KEYS)[number]

export interface CarPoint extends Point {
  /** 0 = sharp corner, 10 = soft. */
  round: number
}

/** How much the outline bends between its points: 0 = straight, 10 = curved. */
export const CAR_LINES = ['nose', 'hood', 'windshield', 'roof', 'tail'] as const
export type CarLine = (typeof CAR_LINES)[number]

/** Only what the points can't tell. */
export const CAR_SIZES = ['frontAxleX', 'wheelbase', 'wheelDiameter', 'rideHeight', 'beltline', 'bodyWidth', 'cabinWidth'] as const
export type CarSize = (typeof CAR_SIZES)[number]

export interface Car {
  schema: 2
  archetype: ArchetypeId
  points: Record<PointKey, CarPoint>
  lines: Record<CarLine, number>
  sizes: Record<CarSize, number>
  /** Kept free for the top view: half widths along the car. Not used yet. */
  plan?: unknown
}

const record = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const step = (v: unknown) => finite(v) && v >= 0 && v <= 10

/** True when every field is there and is a usable number. Says nothing about the shape. */
export function isCar(v: unknown): v is Car {
  if (!record(v) || v.schema !== 2 || !['coupe', 'muscle', 'suv'].includes(v.archetype as string)) return false
  const { points, lines, sizes } = v
  return (
    record(points) && record(lines) && record(sizes) &&
    POINT_KEYS.every((k) => {
      const p = points[k]
      return record(p) && finite(p.x) && finite(p.y) && step(p.round)
    }) &&
    CAR_LINES.every((k) => step(lines[k])) &&
    CAR_SIZES.every((k) => finite(sizes[k]) && (sizes[k] as number) > 0)
  )
}
