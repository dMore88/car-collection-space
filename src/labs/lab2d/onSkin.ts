// Finding places on the body: where a point drawn in one view sits on the skin.

import type { XYZ } from './body'

/** The view a shape is drawn in: from the front, the rear, the right side or above. */
export type Face = 'front' | 'rear' | 'side' | 'top'
/** Per view: the axis across the page, the axis up the page, the axis toward the eye, and which way the eye is. */
const VIEW: Record<Face, [across: number, up: number, away: number, sign: 1 | -1]> = { front: [2, 1, 0, -1], rear: [2, 1, 0, 1], side: [0, 1, 2, 1], top: [2, 0, 1, 1] }

export interface Hit {
  p: XYZ
  /** The step along and the step down where it was found. */
  i: number
  j: number
}

/** The place on the skin that the eye sees at (u, v), between two steps along. Off the skin: its closest point. */
export function onSkin(skin: XYZ[][], face: Face, u: number, v: number, from = 0, to = skin.length - 1): Hit {
  const [across, up, away, sign] = VIEW[face]
  let hit: Hit | undefined
  let near = { d: Infinity, i: from, j: 0 }
  const corner = (p: XYZ, q: XYZ, r: XYZ, i: number, j: number) => {
    const d = (q[across] - p[across]) * (r[up] - p[up]) - (r[across] - p[across]) * (q[up] - p[up])
    if (Math.abs(d) < 1e-12) return
    const s = ((u - p[across]) * (r[up] - p[up]) - (r[across] - p[across]) * (v - p[up])) / d
    const t = ((q[across] - p[across]) * (v - p[up]) - (u - p[across]) * (q[up] - p[up])) / d
    if (s < -1e-6 || t < -1e-6 || s + t > 1 + 1e-6) return
    const at = [0, 1, 2].map((k) => p[k] + s * (q[k] - p[k]) + t * (r[k] - p[k])) as XYZ
    if (!hit || (at[away] - hit.p[away]) * sign > 0) hit = { p: at, i, j }
  }
  for (let i = from; i <= to; i++)
    for (let j = 0; j < skin[i].length; j++) {
      const p = skin[i][j]
      const d = (p[across] - u) ** 2 + (p[up] - v) ** 2
      if (d < near.d) near = { d, i, j }
      if (j === 0 || i === from) continue
      corner(skin[i - 1][j - 1], skin[i][j - 1], p, i, j)
      corner(skin[i - 1][j - 1], p, skin[i - 1][j], i, j)
    }
  return hit ?? { p: skin[near.i][near.j], i: near.i, j: near.j }
}
