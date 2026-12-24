// One car as data: what the 2D Lab hands to the 3D Lab. Pure types and helpers.
// Real meters, x from the front bumper, y from the ground.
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

import type { ArchetypeId, Point } from './hardpoints'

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

/**
 * The top view, as three points of the body's edge: the nose corner, the narrowest
 * point of the doors and the tail corner. The car is symmetrical, so one side is enough.
 * The widest part is not stored: it is bodyWidth / 2.
 */
export const PLAN_KEYS = ['front', 'middle', 'rear'] as const
export type PlanKey = (typeof PLAN_KEYS)[number]

export interface PlanPoint {
  /** Same x as the side view. */
  x: number
  /** Half width: distance from the center line. */
  z: number
  /** Height of the widest line at this point. */
  y?: number
  /** 0 = sharp corner, 10 = soft. */
  round: number
}

/** Points on the body's skin, between the outlines: glass corners, shoulder line and lower tuck. */
export const BODY_KEYS = [
  'windshieldFoot', 'windshieldTop', 'rearWindowTop', 'rearWindowFoot',
  'shoulderFront', 'shoulderMiddle', 'shoulderRear',
  'tuckFront', 'tuckMiddle', 'tuckRear',
] as const
export type BodyKey = (typeof BODY_KEYS)[number]

export interface BodyPoint {
  x: number
  y: number
  /** Half width: distance from the center line. */
  z: number
  /** 0 = sharp corner, 10 = soft. */
  round: number
}

export interface Car {
  schema: 2
  archetype: ArchetypeId
  points: Record<PointKey, CarPoint>
  lines: Record<CarLine, number>
  sizes: Record<CarSize, number>
  /** Optional until every car has its top view drawn. */
  plan?: Record<PlanKey, PlanPoint>
  /** Optional until every car has them. */
  body?: Record<BodyKey, BodyPoint>
}

const record = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const step = (v: unknown) => finite(v) && v >= 0 && v <= 10

const isPlan = (v: unknown) =>
  record(v) &&
  PLAN_KEYS.every((k) => {
    const p = v[k]
    return record(p) && finite(p.x) && finite(p.z) && p.z > 0 && (p.y === undefined || finite(p.y)) && step(p.round)
  })

const isBody = (v: unknown) =>
  record(v) &&
  BODY_KEYS.every((k) => {
    const p = v[k]
    return record(p) && finite(p.x) && finite(p.y) && finite(p.z) && p.z > 0 && step(p.round)
  })

/** True when every field is there and is a usable number. Says nothing about the shape. */
export function isCar(v: unknown): v is Car {
  if (!record(v) || v.schema !== 2 || !['coupe', 'muscle', 'suv'].includes(v.archetype as string)) return false
  const { points, lines, sizes, plan, body } = v
  return (
    record(points) && record(lines) && record(sizes) &&
    POINT_KEYS.every((k) => {
      const p = points[k]
      return record(p) && finite(p.x) && finite(p.y) && step(p.round)
    }) &&
    CAR_LINES.every((k) => step(lines[k])) &&
    CAR_SIZES.every((k) => finite(sizes[k]) && (sizes[k] as number) > 0) &&
    (plan === undefined || isPlan(plan)) &&
    (body === undefined || isBody(body))
  )
}
