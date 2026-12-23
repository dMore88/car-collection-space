import * as THREE from 'three'
import type { Params } from './params'

// Stand-in coupe built in code until the Blender model exists. Follows the
// pipeline rules: real meters, origin between the axles on the ground, front
// toward +X, arches that adapt to wheel size (gap = 2.5 % of wheel Ø).

export const BODY_BEVEL = 0.05
export const CABIN_BEVEL = 0.07
const ARCH_GAP = 1.05 // arch radius = wheel radius × 1.05

export type V = [number, number]

function quad(a: V, c: V, b: V, n = 12): V[] {
  const out: V[] = []
  for (let i = 1; i <= n; i++) {
    const t = i / n
    const u = 1 - t
    out.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]])
  }
  return out
}

function cubic(a: V, c1: V, c2: V, b: V, n = 20): V[] {
  const out: V[] = []
  for (let i = 1; i <= n; i++) {
    const t = i / n
    const u = 1 - t
    const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]
    out.push([
      w[0] * a[0] + w[1] * c1[0] + w[2] * c2[0] + w[3] * b[0],
      w[0] * a[1] + w[1] * c1[1] + w[2] * c2[1] + w[3] * b[1],
    ])
  }
  return out
}

/** Side profiles in the XY plane (X forward, Y up). Inset by the bevel so the extruded size is true. */
export function coupeProfiles(p: Params) {
  const r = p.wheelDiameter / 2
  const ra = r * ARCH_GAP
  const b = BODY_BEVEL
  const xF = p.wheelbase / 2 + p.frontOverhang - b
  const xR = -(p.wheelbase / 2 + p.rearOverhang) + b
  const yS = p.rideHeight + b
  const yB = Math.max(p.beltHeight - b, yS + 0.05)
  const len = xF - xR

  // Lower body: bottom edge rear → front with arches, then hood and deck back.
  const body = new THREE.Shape()
  const noseR = Math.min(0.18, (yB - yS) * 0.45, len * 0.1)
  const tailR = Math.min(0.12, (yB - yS) * 0.35, len * 0.08)
  body.moveTo(xR, yS + tailR)
  body.quadraticCurveTo(xR, yS, xR + tailR, yS)
  for (const ax of [-p.wheelbase / 2, p.wheelbase / 2]) {
    const dy = yS - r
    if (Math.abs(dy) >= ra) continue // body sits above the wheel: no arch needed
    const dx = Math.sqrt(ra * ra - dy * dy)
    if (ax - dx < xR + tailR || ax + dx > xF - noseR) continue // arch outside the body
    body.lineTo(ax - dx, yS)
    body.absarc(ax, r, ra, Math.atan2(dy, -dx), Math.atan2(dy, dx), true)
  }
  body.lineTo(xF - noseR, yS)
  body.quadraticCurveTo(xF, yS, xF, yS + noseR)
  const hoodFront = Math.max(yS + noseR + 0.02, yB - 0.1)
  body.lineTo(xF, hoodFront - 0.04)
  body.quadraticCurveTo(xF, hoodFront, xF - 0.12, hoodFront)
  const xCowl = Math.min(p.wheelbase / 2 - p.cowl, xF - 0.2)
  body.quadraticCurveTo((xF + xCowl) / 2, yB + 0.01, xCowl, yB)
  body.lineTo(xR + 0.1, yB)
  body.quadraticCurveTo(xR, yB, xR, yB - 0.08)
  body.closePath()

  // Greenhouse: windshield, roof, then the coupe fastback sweeping into the tail.
  const yRoof = Math.max(p.roofHeight - CABIN_BEVEL, yB + 0.08)
  const h = yRoof - yB
  const base = yB - 0.04 // sink into the body so no gap shows
  const xWs = xCowl - h * 1.5 // windshield rake ~34°
  const xRoofEnd = Math.max(xWs - p.roofLength, xR + 0.4)
  const xDeck = Math.min(xR + 0.25, xRoofEnd - 0.1)
  const start: V = [xCowl, base]
  const ws = quad(start, [xCowl - h * 0.55, yB + h * 0.85], [xWs, yRoof])
  const roof = quad([xWs, yRoof], [(xWs + xRoofEnd) / 2, yRoof + 0.02], [xRoofEnd, yRoof], 10)
  const back = cubic([xRoofEnd, yRoof], [xRoofEnd - (xRoofEnd - xDeck) * 0.45, yRoof], [xDeck + 0.15, yB + 0.02], [xDeck, base])
  const cabinPts: V[] = [start, ...ws, ...roof, ...back]
  const cabin = new THREE.Shape(cabinPts.map(([x, y]) => new THREE.Vector2(x, y)))

  // Painted roof panel: the roof span plus a bit of each pillar, offset down.
  const t = 0.035
  const top: V[] = [...ws.slice(-3), ...roof, ...back.slice(0, 4)]
  const roofPanel = new THREE.Shape([
    ...top.map(([x, y]) => new THREE.Vector2(x, y + CABIN_BEVEL + 0.006)),
    ...top
      .slice()
      .reverse()
      .map(([x, y]) => new THREE.Vector2(x, y + CABIN_BEVEL - t)),
  ])

  return { body, cabin, roofPanel }
}

export function extrude(shape: THREE.Shape, width: number, bevel: number) {
  const depth = Math.max(width - bevel * 2, 0.01)
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 5,
    curveSegments: 32,
  })
  g.translate(0, 0, -depth / 2)
  g.computeVertexNormals()
  return g
}

