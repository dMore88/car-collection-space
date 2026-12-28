// The map of a car: what the 2D Workshop sends to 3D (README › What 2D sends to 3D).
// Named points, lines and panels, each saved once, in pixels. Defined with the 2D Lab.

/** Only one half of the car is saved, from z = 0 to its side. The other half is its mirror. */
export type XYZ = readonly [x: number, y: number, z: number]
export type MapView = 'side' | 'front' | 'rear' | 'top'
export type MapWheel = 'front' | 'rear'

export interface MapLine {
  /** The points it goes through, in order. */
  points: readonly string[]
  /** An arc is part of a circle around that wheel, so it stays round. */
  kind: 'straight' | 'curve' | { arcOf: MapWheel }
  /** From 0, soft, to 1, a corner: how the line itself turns at a point. Soft when missing. */
  corners?: Readonly<Record<string, number>>
  /** From 0, soft, to 1, a sharp edge: how the panels at both sides meet along it. */
  edge: number
  /** The views that draw it. Without any, it only holds the shape. */
  drawn?: readonly MapView[]
}

/** Three or four sides, each one a walk from point to point along lines of the map. They run counterclockwise seen from outside. */
export type MapFace = readonly (readonly string[])[]

export interface MapPanel {
  kind: 'body' | 'glass'
  faces: readonly MapFace[]
  /** How far the middle stands out from the surface its lines make, in px: along the first side and across it. */
  roundness: { along: number; across: number }
  /** How far a glass sits inside the body around it, px. */
  depth?: number
}

export interface MapOpening {
  /** The panels it sits on. */
  panels: readonly string[]
  /** Its corners, on those panels. */
  points: readonly XYZ[]
  /** An open one meets its mirror at the center. */
  open?: boolean
  /** Pressed in (−) or standing out (+), px. Zero is only a line on the body. */
  depth: number
  drawn: readonly MapView[]
}

export interface CarMap {
  archetype: string
  /** Goes up when the archetype changes. A saved car keeps the one it was made with. */
  version: number
  points: Readonly<Record<string, XYZ>>
  lines: Readonly<Record<string, MapLine>>
  panels: Readonly<Record<string, MapPanel>>
  openings: Readonly<Record<string, MapOpening>>
  /** `inner` and `outer` are the two sides of the tire, from the center line. */
  wheels: Readonly<Record<MapWheel, { x: number; y: number; radius: number; inner: number; outer: number }>>
  /** `lip` is how deep its edge folds in, and `inner` where the wheel well ends. */
  arches: Readonly<Record<MapWheel, { radius: number; lip: number; inner: number }>>
  /** The housing as two outlines, near the car and far from it, and the foot that holds it. */
  mirror: { foot: XYZ; near: readonly XYZ[]; far: readonly XYZ[] }
  /** Named places where a part could attach later (v2): a point, or the panel it covers. */
  places: Readonly<Record<string, { at: XYZ } | { panel: string }>>
}
