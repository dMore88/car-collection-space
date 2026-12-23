// Side-view hardpoints of an archetype (README › Archetypes).
// Real meters. x from the front bumper (0) toward the rear, y from the ground.

export interface Point {
  x: number
  y: number
}

export interface Hardpoints {
  frontBumper: Point
  hoodFront: Point
  /** Windshield base. */
  cowl: Point
  roofStart: Point
  roofEnd: Point
  tailTop: Point
  rearBumper: Point
  /** Height of the line under the windows. */
  beltline: number
  groundClearance: number
  frontAxleX: number
  wheelbase: number
  /** Whole-wheel diameter. */
  wheelDiameter: number
}

export type ArchetypeId = 'coupe' | 'muscle' | 'suv'

/** An archetype's base: side-view hardpoints plus body width (real meters). */
export interface ArchetypePreset {
  id: ArchetypeId
  hardpoints: Hardpoints
  width: number
}

/** Derived side-view values, so they never drift from the hardpoints. */
export const rearAxleX = (h: Hardpoints) => h.frontAxleX + h.wheelbase
export const bodyLength = (h: Hardpoints) => h.rearBumper.x - h.frontBumper.x
export const bodyHeight = (h: Hardpoints) => Math.max(h.roofStart.y, h.roofEnd.y)
