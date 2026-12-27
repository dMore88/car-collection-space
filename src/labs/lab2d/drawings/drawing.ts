// What one car type is drawn from. The code that stretches, bends and rounds a car is the
// same for all of them; only these numbers and paths change.
//
// The sheet is in centimeters: x from the front bumper, y from the ground, and in the front
// and rear views x from the center line. The body's grid is in meters, at the default sizes.

import type { XYZ } from '../body'
import type { BodyKey, PlanKey, PointKey } from '../car'
import type { CoupeParams, LinePart } from '../coupe'
import type { Top } from '../plan'

export type XY = [number, number]
/** A line [a, b] or a cubic [a, handle, handle, b]. */
export type Seg = [XY, XY] | [XY, XY, XY, XY]
/** The points the outline runs through. The other two, the trunk start and the tail cut, sit on it. */
export type DrawnKey = Exclude<PointKey, 'deckStart' | 'tailCut'>

/** One line as drawn (5), and its two ends (0 and 10). */
export interface Bends {
  straight: Seg[]
  drawn: Seg[]
  curved: Seg[]
}

/**
 * Where simpler versions are cut so all three have the same pieces to blend:
 * [segment, position along it], last segment first. A corner of the drawing is found by
 * its height, so it slides in or out, never up or down.
 */
export interface Cuts {
  pieces: number
  at: [segment: number, where: { t: number } | { corner: XY }][]
}

type Three = readonly [number, number, number]
/** The same path with sharp, drawn and rounded corners. */
export type Corners = readonly [sharp: string, drawn: string, rounded: string]

/** Front or rear view: one half, mirrored when drawn. Same path commands in all three versions, so they can blend. */
export interface EndArt {
  body: Corners
  glass: Corners
  /** Panel lines. Lamps, grille and the rest are details. */
  rest: string[]
}

/** A lamp, a grille or another part pressed into the body, drawn once in the view that faces it. */
export interface Detail {
  name: string
  face: 'front' | 'rear' | 'side'
  /** Corners on the sheet: from the center line out (from the nose in the side view), and up. */
  corners: [number, number][]
  /** Runs into the center line, so its last side stays open. */
  open?: boolean
  /** Pressed in (−) or standing out (+), centimeters. */
  depth: number
}

export interface Drawing {
  /** Default sizes in wheel units, and the default top view. */
  units: Record<keyof CoupeParams, number>
  top: Top
  sheet: {
    front: number; wheelbase: number; rear: number
    ride: number; belt: number; roof: number
    halfWidth: number; halfCabin: number
    /** Where the shoulder starts to follow the cabin's width instead of the body's, and over how much. */
    shoulder: { from: number; over: number }
    /** Height of the widest point in the front and rear views. */
    widest: number
  }

  points: Record<DrawnKey, XY>
  lines: Record<LinePart, Bends>
  cuts: Record<LinePart, Cuts>
  /** The tail cut at its drawn depth: how the roof settles into its lip, and where the panel under it moves in, from and to. Without it, both are already in the lines. */
  tailCut?: { lip: [Seg, Seg]; notch: [XY, XY] }

  window: {
    /** Its pointed end at the back: where the glass stops, and the corner under it. */
    tip: number
    foot: XY
    /** The pillar between the two side windows: x at the top, and its foot. */
    pillarTop: number
    pillarFoot: XY
    /** How much thicker the rear pillar is than the windshield frame, meters. */
    rearPillar: number
  }
  side: {
    /** Drawn as they are. */
    lines: string[]
    /** Straight-sided, so the corners control can round them. */
    shapes: string[]
    /** Details of the front and the rear that show from the side. */
    around: string[]
  }
  ends: { front: EndArt; rear: EndArt }
  mirror: { path: string; /** Where it leaves the cabin: from the center line, up, and along the car. */ foot: number; y: number; x: number }
  details: Detail[]

  plan: {
    /**
     * Where each anchor sits at steps 0, 5 (as drawn) and 10. Shares, not meters, so
     * the anchors move with the car: z of the half body width; x of the room in front
     * of the front tire, between the tires, and behind the rear tire.
     */
    place: Record<PlanKey, { z: Three; x: Three }>
    /** Bows and places along the car, as shares of the windshield's and the back's length. */
    glass: { cabinBow: number; roofBow: number; cabinBack: number | 'trunk'; cabinBackBow: number; roofBack: number; roofBackBow: number; roofShare: number }
  }

  /** The body between the outlines: one row per cut, front to back, and in it the eight lines from the center of the roof down to the center of the floor. */
  body: {
    grid: XYZ[][]
    /** How sharp every point is, along its line and across it: 0 soft, 1 a corner. */
    along: number[][]
    across: number[][]
    /** The default car's own sizes, meters: what the grid is measured on. */
    base: { front: number; wheelbase: number; rear: number; ride: number; body: number; cabin: number; cabinWidth: number; wheelRadius: number }
    /** The cut that stands on the trunk start, when the roof ends there. */
    trunkCut?: number
  }
  /** Round as drawn, per body anchor. */
  round: Record<BodyKey, number>
}
