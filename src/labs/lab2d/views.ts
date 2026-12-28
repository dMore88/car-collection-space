// The drawn coupe as plain numbers, for the 3D Lab. Real meters.
//   x = from the front bumper to the back · y = up from the ground
//   z = half width, from the center line out to the right side

import type { Point } from '../../core'
import { DEFAULT_LINES, buildCoupe, warpOf, type CoupeGeometry, type CoupeParams, type Lines } from './coupe'
import { widenEnd } from './details'
import { drawingOf, type DrawnType } from './drawings'
import type { EndArt } from './drawings/drawing'
import { cornered } from './endViews'
import type { LabHardpoints } from './model'

/** Upper and lower edge of a side shape at one x. */
export interface ProfilePoint {
  x: number
  top: number
  bottom: number
}

export interface SideShape {
  /** Closed, last point joins the first. Wheel arches are cut out, as drawn. */
  outline: Point[]
  /** Sampled at even steps along x, both ends included. Over a wheel, `bottom` is the arch. */
  profile: ProfilePoint[]
}

export interface HalfPoint {
  z: number
  y: number
}

/** Three outlines that fit together exactly: body + cabin = full, split at the beltline. */
export interface Split<T> {
  full: T
  body: T
  /** Above the beltline, cowl to tail. */
  cabin: T
}

export interface CoupeViews {
  side: Split<SideShape>
  /** Right half, closed along the center line (z = 0). Tires and mirrors not included. */
  front: Split<HalfPoint[]>
  rear: Split<HalfPoint[]>
  hardpoints: LabHardpoints
  /** Height of the body/cabin split. */
  beltline: number
  axles: { front: number; rear: number }
  wheel: { diameter: number; radius: number; archRadius: number }
}

// ── The paths the page draws ─────────────────────────────────────────────
// CoupeDrawing renders these same strings and coupeViews reads them back, so the
// drawing and the 3D can't drift apart. Screen y = −y.

const n = (v: number) => v.toFixed(4)
export const pt = (p: Point) => `${n(p.x)},${n(-p.y)}`

export const mapPath = (d: string, fx: (x: number, y: number) => number, fy: (y: number) => number) =>
  d.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, x: string, y: string) => `${n(fx(Number(x), Number(y)))},${n(-fy(Number(y)))}`)

/** The outline over the car, from the front chin to the rear one. */
export const curvesOf = (g: CoupeGeometry) => g.outline.map((b) => `C ${pt(b.c1)} ${pt(b.c2)} ${pt(b.p1)}`).join(' ')

/** Side view: the closed body path, and what its sill and arches are drawn from. */
export function sidePath(g: CoupeGeometry) {
  const h = g.hardpoints
  const r = h.wheelDiameter / 2
  const R = r + g.arch.gap
  const gc = h.groundClearance
  const dx = Math.sqrt(Math.max(0, R * R - (gc - r) ** 2))
  const first = g.outline[0].p0
  const last = g.outline[g.outline.length - 1].p1
  const at = (x: number): Point => ({ x, y: gc })
  const arc = (x: number) => `A ${n(R)} ${n(R)} 0 ${r > gc ? 1 : 0} 0 ${pt(at(x - dx))}`
  const body = `M ${pt(first)} ${curvesOf(g)} L ${pt(at(h.rearAxleX + dx))} ${arc(h.rearAxleX)} L ${pt(at(h.frontAxleX + dx))} ${arc(h.frontAxleX)} Z`
  return { body, r, R, dx, first, last, at, arc }
}

/** Front or rear view: right half of the body, from the roof center to the sill center. */
export function endPath(g: CoupeGeometry, art: EndArt): string {
  const w = warpOf(g)
  return followAnchors(g, mapPath(cornered(art.body, g.lines.corners), w.z, w.y))
}

/** An outline of the front or rear view after the body anchors moved. Untouched while none has. */
export function followAnchors(g: CoupeGeometry, path: string): string {
  const move = widenEnd(g)
  return move ? `M ${flatten(path).map((p) => pt(move(p))).join(' L ')}` : path
}

// ── Reading them back ────────────────────────────────────────────────────

const STEPS = 24 // points per curve

/** Points along an "M L C Q A Z" path with absolute coordinates, y up again. */
export function flatten(d: string): Point[] {
  const out: Point[] = []
  const put = (x: number, y: number) => {
    const p = out[out.length - 1]
    if (!p || Math.hypot(p.x - x, p.y + y) > 1e-9) out.push({ x, y: -y || 0 })
  }
  for (const [, cmd, rest] of d.matchAll(/([MLCQAZ])([^MLCQAZ]*)/g)) {
    const v = (rest.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number)
    const prev = out[out.length - 1]
    if (cmd === 'M' || cmd === 'L') put(v[0], v[1])
    else if (cmd === 'C' || cmd === 'Q') {
      const [x0, y0] = [prev.x, -prev.y]
      // A quadratic is a cubic with its handles two thirds of the way.
      const c = cmd === 'C' ? v : [x0 + ((v[0] - x0) * 2) / 3, y0 + ((v[1] - y0) * 2) / 3, v[2] + ((v[0] - v[2]) * 2) / 3, v[3] + ((v[1] - v[3]) * 2) / 3, v[2], v[3]]
      for (let k = 1; k <= STEPS; k++) {
        const t = k / STEPS
        const s = 1 - t
        const at = (a: number, b: number, e: number, f: number) => s * s * s * a + 3 * s * s * t * b + 3 * s * t * t * e + t * t * t * f
        put(at(x0, c[0], c[2], c[4]), at(y0, c[1], c[3], c[5]))
      }
    } else if (cmd === 'A') {
      // Wheel arches: level ends, over the top from right to left.
      const [R, , , large, , x1, y1] = v
      const [x0, y0] = [prev.x, -prev.y]
      const half = (x0 - x1) / 2
      const rise = Math.sqrt(Math.max(0, R * R - half * half))
      const [cx, cy] = [(x0 + x1) / 2, y0 + (large ? -rise : rise)]
      const a0 = Math.atan2(y0 - cy, x0 - cx)
      const sweep = -(large ? 2 * Math.PI - 2 * Math.asin(Math.min(1, half / R)) : 2 * Math.asin(Math.min(1, half / R)))
      for (let k = 1; k < 2 * STEPS; k++) {
        const a = a0 + (sweep * k) / (2 * STEPS)
        put(cx + R * Math.cos(a), cy + R * Math.sin(a))
      }
      put(x1, y1)
    }
  }
  return out
}

/** The part of a closed outline above (or below) a level line. */
function clip(pts: Point[], level: number, above: boolean): Point[] {
  const inside = (p: Point) => (above ? p.y >= level : p.y <= level)
  return pts.flatMap((q, i) => {
    const p = pts[(i + pts.length - 1) % pts.length]
    const out: Point[] = []
    if (inside(p) !== inside(q)) out.push({ x: p.x + ((q.x - p.x) * (level - p.y)) / (q.y - p.y), y: level })
    if (inside(q)) out.push(q)
    return out
  })
}

const PROFILE_STEPS = 240

/** The highest place of a line at one x. */
function heightAt(line: Point[], x: number): number | undefined {
  let y: number | undefined
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]]
    if (x < Math.min(a.x, b.x) || x > Math.max(a.x, b.x)) continue
    y = Math.max(y ?? -Infinity, a.x === b.x ? Math.max(a.y, b.y) : a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x))
  }
  return y
}

/** `over` is the line over the car, without the arches: big wheels under a low hood can reach past it, and they are not the body's top. */
function profile(outline: Point[], axles: number[], r: number, R: number, over: Point[]): ProfilePoint[] {
  const xs = outline.map((p) => p.x)
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)]
  return Array.from({ length: PROFILE_STEPS + 1 }, (_, k) => {
    const x = k === PROFILE_STEPS ? x1 : x0 + ((x1 - x0) * k) / PROFILE_STEPS
    let [top, bottom] = [-Infinity, Infinity]
    outline.forEach((a, i) => {
      const b = outline[(i + 1) % outline.length]
      if (x < Math.min(a.x, b.x) || x > Math.max(a.x, b.x)) return
      const ys = a.x === b.x ? [a.y, b.y] : [a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x)]
      top = Math.max(top, ...ys)
      bottom = Math.min(bottom, ...ys)
    })
    if (axles.some((c) => Math.abs(x - c) < R)) {
      const roof = heightAt(over, x)
      if (roof !== undefined) top = Math.min(top, roof)
    }
    // The arch is wider than its opening, so near its edges the lowest crossing is the sill tip.
    for (const c of axles) if (Math.abs(x - c) < R) bottom = Math.min(top, Math.max(bottom, r + Math.sqrt(R * R - (x - c) ** 2)))
    return { x, top, bottom }
  })
}

/** The coupe exactly as the 2D Lab draws it, in meters. */
export function coupeViews(params: CoupeParams, lines: Lines = DEFAULT_LINES, type: DrawnType = 'coupe'): CoupeViews {
  const { top, ends } = drawingOf(type)
  const g = buildCoupe(params, lines, top, {}, type)
  const h = g.hardpoints
  const { body, r, R, first } = sidePath(g)
  const belt = h.beltline
  const axles = { front: h.frontAxleX, rear: h.rearAxleX }

  const side = flatten(body)
  const over = flatten(`M ${pt(first)} ${curvesOf(g)}`)
  const shape = (outline: Point[], arches: number[]): SideShape => ({ outline, profile: profile(outline, arches, r, R, over) })
  const half = (art: EndArt): Split<HalfPoint[]> => {
    const full = flatten(endPath(g, art))
    const zy = (pts: Point[]) => pts.map((p): HalfPoint => ({ z: p.x, y: p.y }))
    return { full: zy(full), body: zy(clip(full, belt, false)), cabin: zy(clip(full, belt, true)) }
  }

  const wheels = [axles.front, axles.rear]
  return {
    side: { full: shape(side, wheels), body: shape(clip(side, belt, false), wheels), cabin: shape(clip(side, belt, true), []) },
    front: half(ends.front),
    rear: half(ends.rear),
    hardpoints: h,
    beltline: belt,
    axles,
    wheel: { diameter: h.wheelDiameter, radius: r, archRadius: R },
  }
}
