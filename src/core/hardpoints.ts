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
