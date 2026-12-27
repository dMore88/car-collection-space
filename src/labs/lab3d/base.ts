// Base coupe, step 2 of the 3D-led rebuild: a low-poly cage placed by hand against the
// four 2D blueprints (side, front, rear, top of the approved coupe). It does not read the
// 2D Lab's data: every point below was set by eye on the pictures in ./blueprints. Where
// the views disagree, the side view wins.
//
// The cage: 17 stations along the car, 11 points down each half-section (center top →
// bottom center), both halves, and a 4 × 6 cap closing the nose and the tail. Each face
// belongs to one panel; openings (glass, lights, grille, intakes) are faces left out.
//
// Lab coordinates: x back from the nose, y up from the ground, z out to the car's right,
// meters at full size. World as the rest of the 3D Lab: X = MID − x (front +X).

export type V = [number, number, number]

/** Real sizes of the approved coupe (1 wheel = 0.63 m). */
export const SIZE = { length: 4.14, width: 1.7, height: 1.26, wheelbase: 2.52, wheel: 0.63 } as const

export const PANELS = ['nose', 'hood', 'fender', 'door', 'sill', 'quarter', 'archLip', 'roof', 'deck', 'tail', 'floor'] as const
export type Panel = (typeof PANELS)[number]
export const PANEL_COLOR: Record<Panel, string> = {
  nose: '#f59e0b',
  hood: '#60a5fa',
  fender: '#34d399',
  door: '#a78bfa',
  sill: '#94a3b8',
  quarter: '#f472b6',
  archLip: '#475569',
  roof: '#c084fc',
  deck: '#22d3ee',
  tail: '#fb923c',
  floor: '#d4d4d8',
}
export const PANEL_NAME: Record<Panel, string> = {
  nose: 'Nose face + bumper',
  hood: 'Hood',
  fender: 'Front fender',
  door: 'Door',
  sill: 'Sill',
  quarter: 'Rear quarter',
  archLip: 'Arch lip',
  roof: 'Roof + pillars',
  deck: 'Trunk + ducktail',
  tail: 'Tail face + bumper',
  floor: 'Floor',
}

const AXLE = [0.756, 3.276]
/** World x of the car's middle: halfway between the axles. */
export const MID = (AXLE[0] + AXLE[1]) / 2
export const WHEEL = { radius: SIZE.wheel / 2, width: 0.22, z: 0.72 }
/** The wheel openings: round the axle at wheel-center height, as drawn (top at 0.67 m). */
const ARCH = { y: WHEEL.radius, r: 0.355, lip: 0.05, inboard: 0.55 }

// ── Read off the blueprints (lab x → value) ─────────────────────────────

/** Side view: the roof line, center top of the body. */
const PROFILE: [number, number][] = [
  [0.15, 0.652], [0.25, 0.702], [0.4, 0.75], [0.58, 0.792], [0.76, 0.827], [0.93, 0.854], [1.11, 0.876], [1.25, 0.892],
  [1.36, 0.905], [1.96, 1.212], [2.2, 1.252], [2.4, 1.252], [2.65, 1.223], [2.92, 1.171], [3.1, 1.127], [3.28, 1.08],
  [3.49, 1.02], [3.63, 0.988], [3.8, 0.964], [3.95, 0.955], [3.99, 0.95],
]
/** Side view: the shoulder line, the body's top edge along the side. */
const SHOULDER: [number, number][] = [
  [0.15, 0.6], [0.36, 0.708], [0.756, 0.785], [1.13, 0.8], [1.47, 0.812], [2.35, 0.818], [2.9, 0.822], [3.276, 0.82], [3.65, 0.818], [3.915, 0.828], [4.0, 0.8],
]
/** Top view: the body's half width. The waist between the doors is the drawing's own. */
const WIDTH: [number, number][] = [
  [0.15, 0.578], [0.25, 0.687], [0.371, 0.79], [0.484, 0.83], [0.58, 0.847], [1.141, 0.842], [1.25, 0.832], [1.36, 0.813],
  [1.5, 0.786], [1.96, 0.74], [2.2, 0.763], [2.4, 0.79], [2.65, 0.825], [2.89, 0.846], [3.55, 0.842], [3.66, 0.833],
  [3.8, 0.799], [3.95, 0.718], [4.0, 0.66],
]
/** Top view: the hood's edge line, and the trunk's. */
const LID_EDGE: [number, number][] = [
  [0.15, 0.36], [0.25, 0.393], [0.4, 0.411], [0.58, 0.435], [0.76, 0.463], [0.93, 0.487], [1.11, 0.51], [1.36, 0.531], [3.66, 0.527], [4.0, 0.5],
]

const at = (table: [number, number][], x: number) => {
  if (x <= table[0][0]) return table[0][1]
  for (let i = 1; i < table.length; i++)
    if (x <= table[i][0]) {
      const [[x0, y0], [x1, y1]] = [table[i - 1], table[i]]
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)
    }
  return table[table.length - 1][1]
}

// ── The section rows ────────────────────────────────────────────────────

/** Down each half-section, center top to bottom center. On the hood and trunk the top four spread across the lid. */
export const ROWS = ['center', 'roofMid', 'rail', 'belt', 'shoulder', 'upper', 'door', 'lower', 'tuck', 'floorEdge', 'bottom'] as const
export type RowName = (typeof ROWS)[number]
const R = ROWS.length
const row = (r: RowName) => ROWS.indexOf(r)

/** The side below the shoulder, one x for all its points (lab x, half width W, shoulder height). */
function side(x: number, W = at(WIDTH, x), ysh = at(SHOULDER, x)): V[] {
  return [
    [x, ysh, 0.91 * W],
    [x, Math.min(0.7, ysh - 0.08), 0.97 * W],
    [x, 0.54, W],
    [x, 0.4, 0.995 * W],
    [x, 0.26, 0.975 * W],
    [x, 0.165, 0.93 * W],
    [x, 0.16, 0],
  ]
}

/** A lid (hood or trunk) across the top: crowned from the center out to the shoulder. */
function lid(x: number, top = at(PROFILE, x), ysh = at(SHOULDER, x), edge = at(LID_EDGE, x), W = at(WIDTH, x)): V[] {
  const zsh = 0.91 * W
  const y = (z: number) => top - (top - ysh) * (z / zsh) ** 2
  return [0, 0.4 * edge, 0.75 * edge, edge].map((z): V => [x, y(z), z])
}

type Station = { name: string; pts: V[] }
const st = (name: string, top: V[], low: V[]): Station => ({ name, pts: [...top, ...low] })

/** The 17 stations, nose to tail. */
const STATIONS: Station[] = [
  // The nose face's edge: its corners at the rail and tuck points, where the cap turns.
  {
    name: 'noseFace',
    pts: [
      [0.035, 0.56, 0], [0.035, 0.56, 0.12], [0.04, 0.555, 0.24], [0.05, 0.54, 0.3], [0.055, 0.5, 0.33], [0.05, 0.44, 0.34],
      [0.045, 0.38, 0.34], [0.045, 0.31, 0.33], [0.06, 0.24, 0.31], [0.08, 0.175, 0.26], [0.085, 0.17, 0],
    ],
  },
  st('noseCorner', lid(0.15), side(0.15)),
  st('frontArch0', lid(0.401), side(0.401)),
  st('frontArch1', lid(0.484), side(0.484)),
  st('frontAxle', lid(0.756), side(0.756)),
  st('frontArch2', lid(1.028), side(1.028)),
  st('frontArch3', lid(1.111), side(1.111)),
  // Windshield base across the top; the door's front cut down the side.
  st('cowl', [[1.357, 0.905, 0], [1.38, 0.907, 0.22], [1.47, 0.918, 0.53], [1.5, 0.915, 0.6]], side(1.48)),
  // Windshield top across the roof; the A-pillar runs from the cowl's rail to this rail.
  st('roofStart', [[1.96, 1.212, 0], [1.965, 1.205, 0.2], [1.98, 1.17, 0.385], [1.58, 0.925, 0.6]], side(1.58)),
  // B-pillar on the roof; the door's rear cut slants back down the side.
  {
    name: 'bPillar',
    pts: [
      [2.4, 1.252, 0], [2.4, 1.245, 0.22], [2.42, 1.2, 0.39], [2.46, 0.935, 0.59],
      // The cut bows back, as drawn: furthest back at the door line.
      ...side(2.47).map((p, k): V => {
        const x = 2.47 + [0.02, 0.08, 0.19, 0.17, 0.1, 0.06, 0.06][k]
        return [x, p[1], at(WIDTH, x) * [0.91, 0.97, 1, 0.995, 0.975, 0.93, 0][k]]
      }),
    ],
  },
  // Rear window top; the rear arch's front edge.
  st('roofEnd', [[2.92, 1.171, 0], [2.92, 1.16, 0.2], [2.92, 1.093, 0.35], [2.92, 0.949, 0.569]], side(2.921)),
  // The side glass ends in a point: its top and bottom meet here. Above it the rear glass
  // (the top view's long window) widens back to the arch.
  st('cPillar', [[3.1, 1.127, 0], [3.1, 1.115, 0.21], [3.1, 1.06, 0.395], [3.13, 0.955, 0.56]], side(3.004)),
  st('rearAxle', [[3.276, 1.08, 0], [3.276, 1.07, 0.22], [3.276, 1.03, 0.436], [3.29, 0.955, 0.552]], side(3.276)),
  st('trunkStart', [[3.49, 1.02, 0], [3.49, 1.012, 0.25], [3.49, 0.975, 0.487], [3.52, 0.95, 0.539]], side(3.548)),
  // The rear glass ends in a round arc (top view); the rear arch closes below.
  st('rearArch3', [[3.88, 0.958, 0], [3.86, 0.956, 0.2], [3.76, 0.945, 0.45], [3.66, 0.93, 0.527]], side(3.631)),
  // The ducktail's lip.
  st('tailTop', lid(3.99, 0.95, 0.828, 0.5, 0.69), side(3.99, 0.69, 0.8)),
  // The tail face's edge.
  {
    name: 'tailFace',
    pts: [
      [4.12, 0.75, 0], [4.12, 0.75, 0.15], [4.12, 0.745, 0.3], [4.125, 0.73, 0.38], [4.135, 0.7, 0.42], [4.14, 0.62, 0.43],
      [4.14, 0.54, 0.43], [4.135, 0.45, 0.42], [4.12, 0.36, 0.4], [4.1, 0.335, 0.3], [4.1, 0.33, 0],
    ],
  },
]
const S = STATIONS.length
const si = (name: string) => STATIONS.findIndex((s) => s.name === name)

// ── Wheel openings: the side rows that meet each arch are set on its rim ─

/** Points inside a wheel opening, by station and row: the faces round them are left out. */
const UNDER = new Set<string>()
for (const s of STATIONS) {
  for (const ax of AXLE) {
    const x = s.pts[row('lower')][0]
    const dx = Math.abs(x - ax)
    if (dx > ARCH.r + 1e-6) continue
    const p = s.pts
    if (dx > ARCH.r - 0.01) {
      // The arch's front or back edge: the rim is vertical here, down from wheel-center height.
      p[row('lower')][1] = ARCH.y
      continue
    }
    const rim = ARCH.y + Math.sqrt(ARCH.r ** 2 - dx ** 2)
    p[row('lower')][1] = rim
    p[row('door')][1] = rim + ARCH.lip
    const sh = p[row('shoulder')][1]
    if (p[row('upper')][1] < rim + ARCH.lip + 0.03) p[row('upper')][1] = (sh + rim + ARCH.lip) / 2
    for (const r of ['tuck', 'floorEdge'] as const) {
      p[row(r)][2] = ARCH.inboard
      UNDER.add(`${s.name}:${row(r)}`)
    }
  }
}

// ── Faces, panels, openings, lines ──────────────────────────────────────

/** The ring: position k → half row and side. 0 the top center, R − 1 the bottom center, then up the left. */
const RING = 2 * (R - 1)
const ringRow = (k: number) => (k < R ? k : RING - k)
const ringSide = (k: number) => (k < R ? 1 : -1)

/** Face kinds between station i and i + 1, half rows k and k + 1 (k = 0 at the top center). */
function panelOf(i: number, k: number): Panel | 'open' {
  const name = STATIONS[i].name
  const between = (a: string, b: string) => i >= si(a) && i < si(b)
  if (k === R - 2) return 'floor'
  if (name === 'noseFace') return 'nose'
  if (name === 'tailTop') return k >= row('belt') && k < row('shoulder') ? 'open' : 'tail' // taillights
  if (k <= row('roofMid')) {
    if (between('noseCorner', 'cowl')) return 'hood'
    if (between('cowl', 'roofStart')) return 'open' // windshield
    if (between('roofStart', 'roofEnd')) return 'roof'
    if (between('roofEnd', 'rearArch3')) return 'open' // rear window
    return 'deck'
  }
  if (k === row('rail')) {
    if (between('noseCorner', 'cowl')) return 'hood'
    if (between('roofStart', 'cPillar')) return 'open' // side glass
    if (between('cowl', 'rearArch3')) return 'roof' // A- and C-pillars
    return 'deck'
  }
  if (name === 'noseCorner' && k === row('shoulder')) return 'open' // headlight
  if (name === 'noseCorner' && k === row('lower')) return 'open' // intake
  const under = [i, i + 1].some((j) => [k, k + 1].some((r) => UNDER.has(`${STATIONS[j].name}:${r}`)))
  if (under) return 'open'
  const atArch = [i, i + 1].every((j) => STATIONS[j].name.includes('Arch') || STATIONS[j].name.includes('Axle') || ['roofEnd', 'cPillar', 'trunkStart'].includes(STATIONS[j].name))
  if (k === row('door') && atArch) return 'archLip'
  if (k === row('tuck') && between('frontArch3', 'roofEnd')) return 'sill'
  if (between('cowl', 'bPillar')) return 'door'
  if (i < si('cowl')) return 'fender'
  return 'quarter'
}

/** Hard lines: [station i, half row k, 'along' (to station i + 1) or 'down' (to row k + 1)]. */
function hardness(i: number, k: number, dir: 'along' | 'down'): 'hard' | 'cut' | 'soft' {
  const name = STATIONS[i].name
  const between = (a: string, b: string) => i >= si(a) && i < si(b)
  if (dir === 'along') {
    if (k === row('belt') && between('cowl', 'rearArch3')) return 'hard' // beltline
    if (k === row('rail') && between('cowl', 'rearArch3')) return 'hard' // roof rail, A- and C-pillar edge
    if (k === row('shoulder') && between('noseCorner', 'tailTop')) return 'hard' // shoulder
    if (k === row('door') && between('frontArch3', 'roofEnd')) return 'hard' // door line
    if (k === row('tuck') && between('frontArch3', 'roofEnd')) return 'hard' // sill edge
    const rim = [i, i + 1].every((j) => STATIONS[j].pts[row('lower')][1] < 0.71 && Math.min(...AXLE.map((a) => Math.abs(STATIONS[j].pts[row('lower')][0] - a))) < ARCH.r + 1e-6)
    if (k === row('lower') && rim) return 'hard' // arch rim
    return 'soft'
  }
  if (name === 'noseFace' || name === 'tailFace') return 'hard'
  if (k < row('belt') && ['cowl', 'roofStart', 'roofEnd', 'rearArch3'].includes(name)) return 'hard' // glass frames
  if (k < row('shoulder') && name === 'tailTop') return 'hard' // ducktail lip
  if (k >= row('belt') && k < R - 2 && (name === 'cowl' || name === 'bPillar')) return 'cut' // door cuts
  return 'soft'
}

export interface BaseCoupe {
  /** World positions, both halves. */
  points: V[]
  faces: { quad: [number, number, number, number]; panel: Panel }[]
  /** Cage lines as point pairs: soft, hard (creases), cut (door gaps). */
  lines: Record<'soft' | 'hard' | 'cut', [number, number][]>
  wheels: V[]
  /** Points in half the car (the center line counted once). */
  halfPoints: number
}

const CAP_W = 4
const CAP_H = (RING - 2 * CAP_W) / 2
const CAP_MID = CAP_W / 2
/** Where ring point k sits on a cap's edge (across, up): clockwise from the top center. */
const CAP_EDGE: [number, number][] = [
  ...Array.from({ length: CAP_MID + 1 }, (_, u): [number, number] => [CAP_MID + u, CAP_H]),
  ...Array.from({ length: CAP_H }, (_, v): [number, number] => [CAP_W, CAP_H - 1 - v]),
  ...Array.from({ length: CAP_W }, (_, u): [number, number] => [CAP_W - 1 - u, 0]),
  ...Array.from({ length: CAP_H }, (_, v): [number, number] => [0, v + 1]),
  ...Array.from({ length: CAP_MID - 1 }, (_, u): [number, number] => [u + 1, CAP_H]),
]
/** Cap faces left open (across u, up v): the grille in the nose face. */
const NOSE_OPEN = (u: number, v: number) => u >= 1 && u < 3 && v >= 1 && v < 3

export function buildBase(): BaseCoupe {
  const lab: V[] = []
  const ring = (i: number, k: number) => i * RING + k
  for (const s of STATIONS)
    for (let k = 0; k < RING; k++) {
      const p = s.pts[ringRow(k)]
      lab.push([p[0], p[1], ringSide(k) * p[2]])
    }
  const faces: BaseCoupe['faces'] = []
  const lines: BaseCoupe['lines'] = { soft: [], hard: [], cut: [] }
  const half = (k: number) => (k < R - 1 ? k : RING - 1 - k) // half row of the face between ring k and k + 1
  for (let i = 0; i + 1 < S; i++)
    for (let k = 0; k < RING; k++) {
      const kn = (k + 1) % RING
      const panel = panelOf(i, half(k))
      if (panel !== 'open') faces.push({ quad: [ring(i, k), ring(i + 1, k), ring(i + 1, kn), ring(i, kn)], panel })
      lines[hardness(i, ringRow(k), 'along')].push([ring(i, k), ring(i + 1, k)])
    }
  for (let i = 0; i < S; i++)
    for (let k = 0; k < RING; k++) lines[hardness(i, Math.min(ringRow(k), ringRow((k + 1) % RING)), 'down')].push([ring(i, k), ring(i, (k + 1) % RING)])

  // The caps: a Coons patch over each end ring.
  for (const end of ['nose', 'tail'] as const) {
    const i = end === 'nose' ? 0 : S - 1
    const grid: number[][] = Array.from({ length: CAP_W + 1 }, () => Array<number>(CAP_H + 1).fill(-1))
    CAP_EDGE.forEach(([u, v], k) => (grid[u][v] = ring(i, k)))
    const P = (u: number, v: number) => lab[grid[u][v]]
    for (let u = 1; u < CAP_W; u++)
      for (let v = 1; v < CAP_H; v++) {
        const [s, t] = [u / CAP_W, v / CAP_H]
        const c = [0, 1, 2].map(
          (q) =>
            (1 - t) * P(u, 0)[q] + t * P(u, CAP_H)[q] + (1 - s) * P(0, v)[q] + s * P(CAP_W, v)[q] -
            ((1 - s) * (1 - t) * P(0, 0)[q] + s * (1 - t) * P(CAP_W, 0)[q] + (1 - s) * t * P(0, CAP_H)[q] + s * t * P(CAP_W, CAP_H)[q]),
        ) as V
        if (u === CAP_MID) c[2] = 0
        c[0] += (end === 'nose' ? -0.04 : 0.02) * Math.sin(Math.PI * s) * Math.sin(Math.PI * t) // the face bulges a little
        grid[u][v] = lab.length
        lab.push(c)
      }
    for (let u = 0; u < CAP_W; u++)
      for (let v = 0; v < CAP_H; v++) {
        const q: [number, number, number, number] = [grid[u][v], grid[u + 1][v], grid[u + 1][v + 1], grid[u][v + 1]]
        if (!(end === 'nose' && NOSE_OPEN(u, v))) faces.push({ quad: q, panel: end === 'nose' ? 'nose' : 'tail' })
        if (v > 0) lines.soft.push([grid[u][v], grid[u + 1][v]])
        if (u > 0) lines.soft.push([grid[u][v], grid[u][v + 1]])
      }
  }
  const points = lab.map(([x, y, z]): V => [MID - x, y, z])
  const wheels = AXLE.flatMap((a) => [1, -1].map((s): V => [MID - a, WHEEL.radius, s * WHEEL.z]))
  const halfPoints = lab.filter((p) => p[2] >= 0).length
  return { points, faces, lines, wheels, halfPoints }
}

let cached: BaseCoupe | null = null
/** The base coupe, built once. */
export const baseCoupe = () => (cached ??= buildBase())
