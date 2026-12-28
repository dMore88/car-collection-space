// The four views of a map. Nothing is drawn here on its own: each view only drops one of
// the three numbers of every point.
//   side: x, y · top: x, z · front and rear: z, y

import { faceGrid, trace, type CarMap, type View, type XYZ } from './map'
import type { Sizes } from './shape'

export type XY = readonly [number, number]
export const VIEWS: View[] = ['side', 'front', 'rear', 'top']
export const see = (view: View, [x, y, z]: XYZ): XY => (view === 'side' ? [x, y] : view === 'top' ? [x, z] : [z, y])

export interface MapView {
  /** The edge of the car: from the front chin over the roof to the rear one in the side view, half the car in the others. */
  outline: XY[]
  lines: { name: string; points: XY[] }[]
  openings: { name: string; points: XY[]; open: boolean }[]
}

/** How far out the body reaches at each step of `by`, read from its panels. */
export function reach(map: CarMap, by: 0 | 1, step = 1): XY[] {
  const far = new Map<number, number>()
  const span = (a: XYZ, b: XYZ) => {
    const [p, q] = a[by] <= b[by] ? [a, b] : [b, a]
    for (let k = Math.ceil(p[by] / step); k * step <= q[by]; k++) {
      const t = q[by] === p[by] ? 1 : (k * step - p[by]) / (q[by] - p[by])
      far.set(k, Math.max(far.get(k) ?? 0, p[2] + (q[2] - p[2]) * t))
    }
  }
  for (const [name, { faces }] of Object.entries(map.panels))
    for (const face of faces) {
      const grid = faceGrid(map, name, face)
      grid.forEach((row, i) =>
        row.forEach((p, j) => {
          if (i) span(grid[i - 1][j], p)
          if (j) span(row[j - 1], p)
        }),
      )
    }
  return [...far].sort((a, b) => a[0] - b[0]).map(([k, z]) => [k * step, z])
}

function outlineOf(map: CarMap, view: View): XY[] {
  if (view === 'side') return trace(map, 'center').map((p) => see(view, p))
  if (view === 'top') {
    const half = reach(map, 0)
    const end = Math.max(...trace(map, 'center').map((p) => p[0]))
    return [[0, 0], ...half, [end, 0]]
  }
  const top = Math.max(...trace(map, 'center').map((p) => p[1]))
  const half = reach(map, 1).map(([y, z]): XY => [z, y])
  return [[0, half[0][1]], ...half, [0, top]]
}

export const viewOf = (map: CarMap, view: View, outline = outlineOf(map, view)): MapView => ({
  outline,
  lines: Object.entries(map.lines).filter(([, l]) => l.drawn?.includes(view)).map(([name]) => ({ name, points: trace(map, name).map((p) => see(view, p)) })),
  openings: Object.entries(map.openings).filter(([, o]) => o.drawn.includes(view)).map(([name, o]) => ({ name, points: o.points.map((p) => see(view, p)), open: !!o.open })),
})

/** Everything a car needs to be drawn, worked out once. */
export interface DrawnMap {
  map: CarMap
  /** In wheels. */
  sizes: Sizes
  views: Record<View, MapView>
}
export const drawnMap = (map: CarMap, sizes: Sizes): DrawnMap => {
  const front = viewOf(map, 'front')
  // The front and the rear share one outline, and it is the slow part.
  return { map, sizes, views: { side: viewOf(map, 'side'), top: viewOf(map, 'top'), front, rear: viewOf(map, 'rear', front.outline) } }
}
