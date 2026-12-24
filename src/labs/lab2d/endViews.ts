// Front and rear views of the coupe, in sheet centimeters (see coupe.ts). Half
// views, mirrored when drawn; heights match the side view. Body and glass are drawn
// three times with the same path commands, so the corners control can blend them.

import { between } from './coupe'

type Corners = readonly [sharp: string, drawn: string, rounded: string]

export interface EndArt {
  body: Corners
  glass: Corners
  /** Lamps, grille and panel lines: straight-sided, rounded by rule. */
  rest: string[]
}

export const FRONT: EndArt = {
  body: [
    'M 0,135.2 C 12,135 26,134.4 39,133.8 C 42.3,129.3 45.7,124.7 49,120.2 C 54.3,113 59.7,105.6 65,98.4 C 72,95.6 80,92.4 88,89.2 Q 88.6,85.7 89.2,82.2 C 90.5,74.8 91.7,67.4 93,60 L 93,42 C 92.1,34.5 91.3,27.1 90.4,19.6 Q 90.2,17.8 90,16 L 0,16',
    'M 0,135.2 C 18,135.2 30,134.4 38,131.6 C 43,129.8 46,127 49,122.6 C 54.3,114.5 59.7,106.5 65,98.4 C 72,95.6 79,91.6 84,86.4 Q 87,83 88.4,78 C 89.9,72 91.5,66 93,60 L 93,42 C 92.1,34.5 91.3,27.1 90.4,19.6 Q 90,16 86,16 L 0,16',
    'M 0,135.2 C 16,135.2 27,133.4 35,129.4 C 42,125.8 47,121 51,115.6 C 55,110 59,103.6 64,98.8 C 72,94.5 79,90 84,83.4 Q 87,79 89.4,73.4 C 91.8,68 93,64 93,58 L 93,46 C 93,34 92,28 90.4,24 Q 87.5,16 79,16 L 0,16',
  ],
  glass: [
    'M 0,129 C 12,128.9 24,128.5 36.5,128.1 Q 39,124.4 41.4,120.6 C 46.3,113.2 51.1,105.8 56,98.4 Q 56,98.4 56,98.4 C 38,95.8 18,95.2 0,95.2',
    'M 0,129 C 16,129 28,128.2 35,126 Q 39,124.6 41.4,121 C 46.3,113.5 51.1,105.9 56,98.4 Q 56,98.4 56,98.4 C 38,95.8 18,95.2 0,95.2',
    'M 0,129 C 14,129 24,127.6 30.5,124.2 Q 37,120.8 42,114 C 45.5,109 48.6,106.4 51,103.4 Q 55,98 47,97 C 34,95.6 18,95.2 0,95.2',
  ],
  rest: [
    'M 62,95.4 L 45,67 L 0,64',
    'M 50,64.6 L 87,77 L 88.6,71 L 59,61.4 Z',
    'M 0,53 L 42,53 L 50,43 L 42,26.4 L 0,26.4',
    'M 62,39 L 87,42 L 84,27.6 L 65,26.4 Z',
  ],
}

// A solid car has one outline from both ends, so the rear shares the front's
// shoulders: from the foot of the cabin down to the widest point.
export const REAR: EndArt = {
  body: [
    'M 0,135.2 C 12,135 25,134.4 37.5,133.8 C 41,129.2 44.5,124.7 48,120.1 C 53.7,112.9 59.3,105.6 65,98.4 C 72,95.6 80,92.4 88,89.2 Q 88.6,85.7 89.2,82.2 C 90.5,74.8 91.7,67.4 93,60 L 93,44 C 91.8,35.9 90.6,27.7 89.4,19.6 Q 89.1,17.8 88.9,16 L 0,16',
    'M 0,135.2 C 18,135.2 30,134.2 37,131.2 C 42,129 45,126 48,121.6 C 53.7,113.9 59.3,106.1 65,98.4 C 72,95.6 79,91.6 84,86.4 Q 87,83 88.4,78 C 89.9,72 91.5,66 93,60 L 93,44 C 91.8,35.9 90.6,27.7 89.4,19.6 Q 88.8,16 85,16 L 0,16',
    'M 0,135.2 C 16,135.2 26,133.2 34,129 C 41,125.2 46,120 50,114.4 C 54.5,109.3 58.7,103.4 64,98.8 C 72,94.5 79,90 84,83.4 Q 87,79 89.4,73.4 C 91.8,68 93,64 93,58 L 93,46 C 93,35 91.6,28.5 90,24 Q 87,16 79,16 L 0,16',
  ],
  glass: [
    'M 0,128.6 C 12,128.5 23,128.2 34.5,127.9 Q 37,124.3 39.6,120.6 C 43.1,115.6 46.5,110.6 50,105.6 Q 50,105.6 50,105.6 C 34,103.4 16,103 0,103',
    'M 0,128.6 C 16,128.6 26,127.8 33,125.4 Q 37,124 39.6,120.4 C 43.1,115.5 46.5,110.5 50,105.6 Q 50,105.6 50,105.6 C 34,103.4 16,103 0,103',
    'M 0,128.6 C 13,128.6 22,127.2 28.5,124 Q 34,121 38,116 C 40.5,112.8 43,110.5 45,108.4 Q 48,104.6 41,104 C 30,103.2 15,103 0,103',
  ],
  rest: [
    'M 40,87.6 L 85.6,89.6 L 89.8,79.4 L 51,81.4 Z',
    'M 0,84.6 L 45,84.6',
    'M 0,73 L 27,73 L 24,59 L 0,59',
    'M 0,52 L 93,52',
    'M 0,34 L 50,34 L 58,16',
    'M 62,29 L 80,29 L 78,22.6 L 64,22.6 Z',
  ],
}

/** How high the outer side of the tire reaches to meet the body's lower corner. */
export const tireTop = (corners: number) => between([16, 16, 23], corners)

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
