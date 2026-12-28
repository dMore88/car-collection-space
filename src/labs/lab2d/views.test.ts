import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { COUPE_UNITS, DEFAULT_LINES, LINE_MAX, buildCoupe, paramsFromUnits, type Lines, type Mark } from './coupe'
import { CoupeDrawing } from './CoupeDrawing'
import { FRONT, REAR } from './drawings/coupe'
import { coupeViews, endPath, sidePath } from './views'

const CASES: [string, Partial<typeof COUPE_UNITS>, Partial<Lines>][] = [
  ['default', {}, {}],
  ['long and sharp', { wheelbase: 4.5, rearOverhang: 1.5 }, { corners: 0, roof: 0, tail: 0, cut: 0 }],
  ['short and round', { wheelbase: 3.4, frontOverhang: 1, cabinWidth: 1.7 }, { corners: LINE_MAX, hood: LINE_MAX, nose: LINE_MAX, cut: LINE_MAX }],
  ['wide, tall, big wheels', { width: 3.2, cabinHeight: 0.75, bodyHeight: 1.4, wheelDiameter: 1.2 }, { windshield: LINE_MAX, tail: 8, corners: 7 }],
]
const setup = (u: Partial<typeof COUPE_UNITS>, l: Partial<Lines>) => ({ params: paramsFromUnits({ ...COUPE_UNITS, ...u }), lines: { ...DEFAULT_LINES, ...l } })

type P = { h: number; y: number }
const area = (pts: P[]) => Math.abs(pts.reduce((s, p, i) => s + p.h * pts[(i + 1) % pts.length].y - pts[(i + 1) % pts.length].h * p.y, 0)) / 2
const xy = (pts: { x: number; y: number }[]) => pts.map((p) => ({ h: p.x, y: p.y }))
const zy = (pts: { z: number; y: number }[]) => pts.map((p) => ({ h: p.z, y: p.y }))
const range = (v: number[]) => [Math.min(...v), Math.max(...v)]

describe.each(CASES)('coupeViews: %s', (_, u, l) => {
  const { params, lines } = setup(u, l)
  const v = coupeViews(params, lines)
  const h = v.hardpoints

  it('reads the very paths the page draws', () => {
    const g = buildCoupe(params, lines)
    const show = { grid: false, base: false, lines: false, hardpoints: false, measures: false }
    const html = renderToStaticMarkup(createElement(CoupeDrawing, { g, base: g, marks: new Set<Mark>(), show, anchor: null, onPick: () => {}, onNudge: () => {} }))
    const side = sidePath(g).body
    expect(html).toContain(`d="${side}"`)
    // Every corner of the drawn path is a point of the exported outline.
    const ends = (d: string) => [...d.matchAll(/(-?\d+\.\d{4}),(-?\d+\.\d{4})(?= [A-Z]|$)/g)].map((m) => [Number(m[1]), -Number(m[2])])
    const has = (pts: P[], [a, b]: number[]) => pts.some((p) => Math.abs(p.h - a) < 1e-6 && Math.abs(p.y - b) < 1e-6)
    for (const e of ends(side)) expect(has(xy(v.side.full.outline), e)).toBe(true)
    for (const [art, out] of [[FRONT, v.front], [REAR, v.rear]] as const) {
      const d = endPath(g, art)
      expect(html).toContain(`d="${d}"`)
      for (const e of ends(d)) expect(has(zy(out.full), e)).toBe(true)
    }
  })

  it('body and cabin add up to the full car, split at the beltline', () => {
    for (const s of [
      { full: xy(v.side.full.outline), body: xy(v.side.body.outline), cabin: xy(v.side.cabin.outline) },
      { full: zy(v.front.full), body: zy(v.front.body), cabin: zy(v.front.cabin) },
      { full: zy(v.rear.full), body: zy(v.rear.body), cabin: zy(v.rear.cabin) },
    ]) {
      expect(area(s.body) + area(s.cabin)).toBeCloseTo(area(s.full), 6)
      expect(Math.max(...s.body.map((p) => p.y))).toBeCloseTo(v.beltline, 6)
      expect(Math.min(...s.cabin.map((p) => p.y))).toBeCloseTo(v.beltline, 6)
    }
  })

  it('is in real meters, from the front bumper and the ground', () => {
    const [x0, x1] = range(v.side.full.outline.map((p) => p.x))
    const [y0, y1] = range(v.side.full.outline.map((p) => p.y))
    // Rounded corners pull in from the bumper points a little.
    expect(x0).toBeGreaterThanOrEqual(-1e-3)
    expect(x0).toBeLessThan(0.03)
    expect(x1).toBeLessThanOrEqual(h.length + 1e-3)
    expect(x1).toBeGreaterThan(h.length - 0.03)
    expect(Math.abs(y0 - h.groundClearance)).toBeLessThan(0.002)
    expect(Math.abs(y1 - h.height)).toBeLessThan(0.02)
    for (const half of [v.front.full, v.rear.full]) {
      expect(range(half.map((p) => p.z))[0]).toBeCloseTo(0, 6)
      expect(range(half.map((p) => p.z))[1]).toBeCloseTo(params.width / 2, 3)
    }
    expect(v.axles).toEqual({ front: params.frontOverhang, rear: params.frontOverhang + params.wheelbase })
  })

  it('never takes a wheel arch for the top of the body, however low the hood', () => {
    const low = coupeViews(paramsFromUnits({ ...COUPE_UNITS, wheelDiameter: 1.2, rideHeight: 0.2, bodyHeight: 0.9 }))
    const { hoodFront, cowl } = low.hardpoints
    for (const p of low.side.full.profile) if (p.x > hoodFront.x && p.x < cowl.x) expect(p.top).toBeLessThan(cowl.y + 0.01)
  })
  it('profiles run along x with the arch over each wheel', () => {
    for (const { profile } of [v.side.full, v.side.body, v.side.cabin])
      profile.forEach((p, i) => {
        expect(Number.isFinite(p.top) && Number.isFinite(p.bottom)).toBe(true)
        expect(p.top).toBeGreaterThanOrEqual(p.bottom - 1e-9)
        if (i) expect(p.x).toBeGreaterThan(profile[i - 1].x)
      })
    const { radius: r, archRadius: R } = v.wheel
    for (const c of [v.axles.front, v.axles.rear])
      for (const p of v.side.full.profile) if (Math.abs(p.x - c) < R * 0.98) {
        // Paths are written to 0.1 mm, so allow half a millimeter.
        expect(Math.abs(p.bottom - Math.min(p.top, r + Math.sqrt(R * R - (p.x - c) ** 2)))).toBeLessThan(5e-4)
      }
    for (const p of v.side.body.profile) expect(p.top).toBeLessThanOrEqual(v.beltline + 1e-9)
  })
})
