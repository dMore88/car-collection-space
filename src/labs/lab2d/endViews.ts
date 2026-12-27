// Front and rear views, in sheet centimeters (see coupe.ts). Half views, mirrored when
// drawn; heights match the side view. Body and glass are drawn three times with the same
// path commands, so the corners control can blend them.

import { between } from './coupe'
import type { Corners } from './drawings/drawing'

/** How far above the floor the outer side of the tire reaches to meet the body's lower corner. */
export const tireTop = (corners: number) => between([0, 0, 7], corners)

const NUMBER = /-?\d+(?:\.\d+)?/g

/** The path at a corners step, blending every coordinate. */
export function cornered(art: Corners, corners: number): string {
  const [a, , c] = art.map((d) => d.match(NUMBER)!.map(Number))
  let i = 0
  return art[1].replace(NUMBER, (v) => {
    const out = between([a[i], Number(v), c[i]], corners)
    i++
    return String(Math.round(out * 100) / 100)
  })
}

type Pt = readonly [number, number]
const toward = (p: Pt, q: Pt, d: number): Pt => {
  const len = Math.hypot(q[0] - p[0], q[1] - p[1])
  const k = len ? Math.min(d, len * 0.48) / len : 0
  return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]
}

/** A straight-sided path with its corners rounded by up to `radius`. */
export function roundPath(points: Pt[], closed: boolean, radius: number): string {
  const at = (p: Pt) => `${p[0].toFixed(4)},${p[1].toFixed(4)}`
  if (radius <= 0) return `M ${points.map(at).join(' L ')}${closed ? ' Z' : ''}`
  const n = points.length
  const cut = (i: number) => {
    const p = points[i]
    return [toward(p, points[(i + n - 1) % n], radius), p, toward(p, points[(i + 1) % n], radius)] as const
  }
  const bend = (i: number) => {
    const [from, p, to] = cut(i)
    return `L ${at(from)} Q ${at(p)} ${at(to)}`
  }
  const all = points.map((_, i) => i)
  if (closed) return `M ${at(cut(0)[2])} ${[...all.slice(1), 0].map(bend).join(' ')} Z`
  return `M ${at(points[0])} ${all.slice(1, -1).map(bend).join(' ')} L ${at(points[n - 1])}`
}

/** Corner radius for lamps, grille, handles and mirrors, sheet cm. */
export const detailRadius = (corners: number) => between([0, 0, 9], corners)

/** Rounds a "M x,y L x,y … Z" detail. */
export function roundDetail(d: string, corners: number): string {
  const v = d.match(NUMBER)!.map(Number)
  const points = Array.from({ length: v.length / 2 }, (_, i): Pt => [v[i * 2], v[i * 2 + 1]])
  return roundPath(points, d.includes('Z'), detailRadius(corners))
}
