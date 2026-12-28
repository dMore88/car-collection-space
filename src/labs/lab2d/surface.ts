// What the 3D Lab builds the body from: the closed skin of the right half, the 112
// points it hangs on and how sharp each one is, the wheels, the glass and the details. All of it is worked out from the car,
// so if a number here and the car ever differ, the car wins.

import { CUTS, ROWS, type Row, type XYZ } from './body'
import type { Point } from '../../core'
import { warpOf, type CoupeGeometry } from './coupe'
import { drawingOf } from './drawings'
import { placeDetails, tips } from './details'
import { END_STEPS, STEPS, fittedSkin } from './fit'
import { onSkin } from './onSkin'
import { tires, type TopPoint } from './plan'

export interface BodyFor3D {
  /** Real meters: [x from the front bumper, y up, z half width]. The left half mirrors z. */
  units: 'm'
  cuts: readonly string[]
  /** `points[i]` sits on `cuts[i]`; so do both sharpness lists: 0 soft, 1 a corner. */
  rows: Record<Row, { points: XYZ[]; sharpAlong: number[]; sharpAcross: number[] }>
  /** The points on the center line that close the nose and the tail. */
  tips: { nose: XYZ; tail: XYZ }
  /**
   * The right half as one closed grid that matches the drawing: `skin.points[along][down]`,
   * from the tip of the nose to the tip of the tail, and from the center of the roof to the
   * center of the floor. Wheel openings are not cut out. `cuts[i]` and `rows[r]` tell which
   * step along and down each named cut and line is on; steps outside the cuts are the two faces.
   */
  skin: { points: XYZ[][]; cuts: number[]; rows: Record<Row, number> }
  /** One wheel opening per axle: center, radius, depth of the lip, how far it stands out, and the half width of its inner wall. */
  arches: Record<'front' | 'rear', { x: number; y: number; radius: number; lip: number; flare: number; inner: number }>
  /** The right wheels: center, radius and tire width. */
  wheels: Record<'front' | 'rear', { center: XYZ; radius: number; width: number }>
  /** Glass outlines on the skin. The windshield and the rear window are open: they meet their mirror at the center. */
  glass: { windshield: XYZ[]; sideWindow: XYZ[]; rearWindow: XYZ[]; /** The line between the two side windows, top to bottom. */ pillar: XYZ[] }
  /** Outlines on the skin, and the side of the car each one is on. `depth` in meters: below zero is pressed in, above it stands out. An open one meets its mirror at the center. */
  details: Record<string, { face: 'front' | 'rear' | 'side'; points: XYZ[]; depth: number; open: boolean }>
}

const LIP = 0.03
const FLARE = 0.015

/** The glass, drawn from the side and from above, laid on the skin. */
function glassOf(g: CoupeGeometry, skin: XYZ[][]): BodyFor3D['glass'] {
  const w = warpOf(g)
  const above = ({ x, z }: TopPoint): XYZ => {
    const [, y] = onSkin(skin, 'top', z, x).p
    return [x, y, z]
  }
  const beside = ({ x, y }: Point): XYZ => {
    const [, , z] = onSkin(skin, 'side', x, y).p
    return [x, y, z]
  }
  /** Center of one edge, out to its corner, along the other edge back to the center, with steps between so it follows the skin. */
  const pane = ({ base, top }: { base: TopPoint[]; top: TopPoint[] }) => {
    const [a, b] = [base[base.length - 1], top[top.length - 1]]
    const side = [1, 2, 3, 4, 5, 6, 7].map((k): TopPoint => ({ x: a.x + ((b.x - a.x) * k) / 8, z: a.z + ((b.z - a.z) * k) / 8 }))
    return [...base, ...side, ...[...top].reverse()].map(above)
  }
  const { pillarFoot } = drawingOf(g.car.archetype).window
  const foot: Point = { x: w.x(pillarFoot[0]), y: w.y(pillarFoot[1]) }
  const pillar = [0, 1, 2, 3, 4].map((k): Point => ({ x: g.pillarTop.x + ((foot.x - g.pillarTop.x) * k) / 4, y: g.pillarTop.y + ((foot.y - g.pillarTop.y) * k) / 4 }))
  return { windshield: pane(g.top.windshield), sideWindow: g.window.map(beside), rearWindow: pane(g.top.rearWindow), pillar: pillar.map(beside) }
}

export function bodyForLab3D(g: CoupeGeometry): BodyFor3D {
  const { grid, along, across } = g.body
  const [nose, tail] = tips(g)
  const r = g.params.wheelDiameter / 2
  const [front, rear] = tires(g.car)
  const arch = (x: number, tire: typeof front) => ({ x, y: r, radius: r + g.arch.gap, lip: LIP, flare: FLARE, inner: tire.inner - g.arch.gap })
  const wheel = (x: number, { inner, outer }: typeof front): BodyFor3D['wheels']['front'] => ({ center: [x, r, (inner + outer) / 2], radius: r, width: outer - inner })
  const skin = fittedSkin(g)
  return {
    units: 'm',
    cuts: CUTS,
    rows: Object.fromEntries(ROWS.map((row, r) => [row, { points: grid.map((c) => c[r]), sharpAlong: along.map((c) => c[r]), sharpAcross: across.map((c) => c[r]) }])) as BodyFor3D['rows'],
    tips: { nose, tail },
    skin: { points: skin, cuts: CUTS.map((_, i) => END_STEPS + i * STEPS), rows: Object.fromEntries(ROWS.map((row, i) => [row, i * STEPS])) as Record<Row, number> },
    arches: { front: arch(g.hardpoints.frontAxleX, front), rear: arch(g.hardpoints.rearAxleX, rear) },
    wheels: { front: wheel(g.hardpoints.frontAxleX, front), rear: wheel(g.hardpoints.rearAxleX, rear) },
    glass: glassOf(g, skin),
    details: Object.fromEntries(placeDetails(g).map(({ name, face, points, depth, open }) => [name, { face, points: points.map(([x, y, z]) => onSkin(skin, face, face === 'side' ? x : z, y).p), depth: depth / 100, open: !!open }])),
  }
}
