// What the 3D Lab builds the body from: the 112 points of the right half, how sharp
// each one is, the wheel arches and the details. All of it is worked out from the car,
// so if a number here and the car ever differ, the car wins.

import { CUTS, ROWS, type Row, type XYZ } from './body'
import type { CoupeGeometry } from './coupe'
import { placeDetails, tips } from './details'

export interface BodyFor3D {
  /** Real meters: [x from the front bumper, y up, z half width]. The left half mirrors z. */
  units: 'm'
  cuts: readonly string[]
  /** `points[i]` sits on `cuts[i]`; so do both sharpness lists: 0 soft, 1 a corner. */
  rows: Record<Row, { points: XYZ[]; sharpAlong: number[]; sharpAcross: number[] }>
  /** The points on the center line that close the nose and the tail. */
  tips: { nose: XYZ; tail: XYZ }
  /** One wheel opening per axle: center, radius, depth of the lip and how far it stands out. */
  arches: Record<'front' | 'rear', { x: number; y: number; radius: number; lip: number; flare: number }>
  /** Outlines on the skin. `depth` in meters: below zero is pressed in, above it stands out. An open one meets its mirror at the center. */
  details: Record<string, { points: XYZ[]; depth: number; open: boolean }>
}

const LIP = 0.03
const FLARE = 0.015

export function bodyForLab3D(g: CoupeGeometry): BodyFor3D {
  const { grid, along, across } = g.body
  const [nose, tail] = tips(g)
  const r = g.params.wheelDiameter / 2
  const arch = (x: number) => ({ x, y: r, radius: r + g.arch.gap, lip: LIP, flare: FLARE })
  return {
    units: 'm',
    cuts: CUTS,
    rows: Object.fromEntries(ROWS.map((row, r) => [row, { points: grid.map((c) => c[r]), sharpAlong: along.map((c) => c[r]), sharpAcross: across.map((c) => c[r]) }])) as BodyFor3D['rows'],
    tips: { nose, tail },
    arches: { front: arch(g.hardpoints.frontAxleX), rear: arch(g.hardpoints.rearAxleX) },
    details: Object.fromEntries(placeDetails(g).map(({ name, points, depth, open }) => [name, { points, depth: depth / 100, open: !!open }])),
  }
}
