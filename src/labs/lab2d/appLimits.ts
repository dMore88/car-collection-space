// What people will be allowed to do in the main app's editor, per control. Set by
// hand in the 2D Lab, remembered by this browser, and handed over in the copied
// JSON. The 3D Lab may still narrow them (core LimitsFile).

import { unitsToM } from '../../core'
import { LAB_LIMITS_UNITS } from './archetypes'
import { PLAN_KEYS, POINT_KEYS } from './car'
import { COUPE_RANGE, LINE_MAX, POINT_RANGE, type CoupeParams, type LineKey, type PointControl } from './coupe'
import type { TopKey } from './plan'

export type Limit = readonly [min: number, max: number]
export type ControlKey = keyof CoupeParams | LineKey | TopKey | PointControl
export type AppLimits = Record<ControlKey, Limit>

const ALL: Limit = [0, LINE_MAX]

/** Starting point: the ranges where a coupe still reads as a coupe. */
export const DEFAULT_LIMITS: AppLimits = {
  ...LAB_LIMITS_UNITS.coupe,
  cabinWidth: [1.7, 2],
  nose: ALL,
  hood: ALL,
  windshield: ALL,
  roof: ALL,
  tail: ALL,
  cut: ALL,
  corners: ALL,
  frontZ: ALL,
  frontX: ALL,
  frontRound: ALL,
  middleZ: ALL,
  middleX: ALL,
  middleRound: ALL,
  rearZ: ALL,
  rearX: ALL,
  rearRound: ALL,
  ...(Object.fromEntries(Object.entries(POINT_RANGE).map(([k, { min, max }]) => [k, [min, max]])) as unknown as Record<PointControl, Limit>),
}

export const isSize = (k: ControlKey): k is keyof CoupeParams => k in COUPE_RANGE
export const isTop = (k: ControlKey): k is TopKey => /^(front|middle|rear)(Z|X|Round)$/.test(k)
export const isPoint = (k: ControlKey): k is PointControl => k in POINT_RANGE
export const rangeOf = (k: ControlKey) => (isSize(k) ? COUPE_RANGE[k] : isPoint(k) ? POINT_RANGE[k] : { min: 0, max: LINE_MAX, step: 1 })

/** Keeps only well-formed limits inside the control's range; anything else falls back. */
export function readLimits(saved: unknown): AppLimits {
  const out = { ...DEFAULT_LIMITS }
  if (!saved || typeof saved !== 'object') return out
  for (const k of Object.keys(DEFAULT_LIMITS) as ControlKey[]) {
    const v = (saved as Record<string, unknown>)[k]
    if (!Array.isArray(v) || v.length !== 2 || !v.every((n) => Number.isFinite(n))) continue
    const [lo, hi] = v as [number, number]
    const { min, max } = rangeOf(k)
    if (lo <= hi && lo >= min && hi <= max) out[k] = [lo, hi]
  }
  return out
}

const STORAGE = 'lab2d.coupe.limits'

export function loadLimits(): AppLimits {
  try {
    return readLimits(JSON.parse(localStorage.getItem(STORAGE) ?? 'null'))
  } catch {
    return DEFAULT_LIMITS
  }
}
export function saveLimits(l: AppLimits) {
  try {
    localStorage.setItem(STORAGE, JSON.stringify(l))
  } catch {
    // Storage can be blocked; the limits still work until the page closes.
  }
}

/**
 * For the 3D Lab: sizes in meters, lines and top view anchors in slider steps from 0 to 10 (`coupePlan` turns
 * those into meters). Side points: how far each may move from where the sliders put it, in centimeters, and its round.
 */
export function exportLimits(l: AppLimits) {
  const entries = Object.entries(l) as [ControlKey, Limit][]
  return {
    sizesM: Object.fromEntries(entries.filter(([k]) => isSize(k)).map(([k, v]) => [k, v.map(unitsToM)])),
    lines: Object.fromEntries(entries.filter(([k]) => !isSize(k) && !isTop(k) && !isPoint(k))),
    points: Object.fromEntries(
      POINT_KEYS.map((k) => [k, Object.fromEntries(entries.filter(([c]) => c.startsWith(`${k}:`)).map(([c, v]) => [c.slice(k.length + 1), v]))]),
    ),
    plan: Object.fromEntries(PLAN_KEYS.map((k) => [k, { z: l[`${k}Z`], x: l[`${k}X`], round: l[`${k}Round`] }])),
  }
}
