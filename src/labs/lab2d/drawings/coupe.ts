// The coupe, as approved: a low cabin and a roof that falls to the tail in one sweep.

import type { XYZ } from '../body'
import type { CoupeParams, LinePart } from '../coupe'
import type { Top } from '../plan'
import type { Bends, Cuts, Detail, Drawing, EndArt, Seg, XY } from './drawing'

/** Default proportions in wheel units: the default wheel is exactly one unit. */
export const COUPE_UNITS: Record<keyof CoupeParams, number> = {
  wheelbase: 4,
  frontOverhang: 1.2,
  rearOverhang: 1.4,
  rideHeight: 0.25,
  bodyHeight: 1.2,
  cabinHeight: 0.55,
  width: 2.7,
  cabinWidth: 1.9,
  wheelDiameter: 1,
}
export const DEFAULT_TOP: Top = { frontZ: 5, frontX: 5, frontRound: 2, middleZ: 5, middleX: 5, middleRound: 6, rearZ: 5, rearX: 5, rearRound: 7 }

// ── Side outline ─────────────────────────────────────────────────────────

// The car's points as drawn: bending a line never moves one of them. The other two,
// the trunk start and the tail cut, come from the tail cut.
const FRONT_LOW: XY = [8, 17.4]
const NOSE: XY = [0, 54]
const HOOD_FRONT: XY = [27, 75]
const COWL: XY = [153, 97]
const ROOF_START: XY = [219, 129.8]
const ROOF_TOP: XY = [261, 135.2]
const TAIL_TOP: XY = [456, 102.8]
const REAR_BUMPER: XY = [471.2, 72]
const REAR_LOW: XY = [459.5, 17.4]

const ROOF_FRONT: Seg = [ROOF_START, [232, 133.4], [246, 135.2], ROOF_TOP]
const LINES: Record<LinePart, Bends> = {
  nose: {
    straight: [[FRONT_LOW, NOSE], [NOSE, HOOD_FRONT]],
    drawn: [[FRONT_LOW, [1.4, 41]], [[1.4, 41], NOSE], [NOSE, [8, 65.4]], [[8, 65.4], HOOD_FRONT]],
    curved: [[FRONT_LOW, [3, 26], [0, 40], NOSE], [NOSE, [0, 65], [11, 71], HOOD_FRONT]],
  },
  hood: {
    straight: [[HOOD_FRONT, COWL]],
    drawn: [[HOOD_FRONT, [57, 85.6], [103, 92.8], COWL]],
    curved: [[HOOD_FRONT, [48, 89], [100, 96.4], COWL]],
  },
  windshield: {
    straight: [[COWL, ROOF_START]],
    drawn: [[COWL, [175, 110], [197, 123.6], ROOF_START]],
    curved: [[COWL, [166, 112], [190, 125.4], ROOF_START]],
  },
  roof: {
    straight: [[ROOF_START, ROOF_TOP], [ROOF_TOP, TAIL_TOP]],
    drawn: [ROOF_FRONT, [ROOF_TOP, [302, 135.2], [395, 116.5], TAIL_TOP]],
    curved: [ROOF_FRONT, [ROOF_TOP, [325, 135.2], [402, 122], TAIL_TOP]],
  },
  tail: {
    straight: [[TAIL_TOP, REAR_BUMPER], [REAR_BUMPER, REAR_LOW]],
    drawn: [[TAIL_TOP, [464.5, 92.5]], [[464.5, 92.5], REAR_BUMPER], [REAR_BUMPER, [468.6, 44]], [[468.6, 44], REAR_LOW]],
    curved: [[TAIL_TOP, [465, 99], [471.2, 88], REAR_BUMPER], [REAR_BUMPER, [471.2, 50], [468, 30], REAR_LOW]],
  },
}
const CUTS: Record<LinePart, Cuts> = {
  nose: { pieces: 4, at: [[1, { corner: [8, 65.4] }], [0, { corner: [1.4, 41] }]] },
  hood: { pieces: 1, at: [] },
  windshield: { pieces: 1, at: [] },
  roof: { pieces: 3, at: [[1, { t: 0.7 }]] },
  tail: { pieces: 4, at: [[1, { corner: [468.6, 44] }], [0, { corner: [464.5, 92.5] }]] },
}

// The tail cut, at its drawn depth: the roof settles into a small lip…
const LIP: [Seg, Seg] = [[ROOF_TOP, [297, 135.2], [349, 122.8], [397, 109.6]], [[397, 109.6], [415, 104.8], [435, 102.8], TAIL_TOP]]
// …and the panel under it moves in, from the first point to the second.
const NOTCH: [XY, XY] = [[464.5, 92.5], [454, 91.6]]

// ── Front and rear views ─────────────────────────────────────────────────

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
    'M 0,84.6 L 45,84.6',
    'M 0,52 L 93,52',
  ],
}

const DETAILS: Detail[] = [
  { name: 'headlight', face: 'front', corners: [[49, 64.4], [80, 76], [83, 70], [58, 60.6]], depth: -1 },
  { name: 'grille', face: 'front', corners: [[0, 53], [42, 53], [50, 43], [42, 26.4], [0, 26.4]], open: true, depth: -2 },
  { name: 'intake', face: 'front', corners: [[62, 39], [87, 42], [84, 27.6], [65, 26.4]], depth: -2 },
  { name: 'taillight', face: 'rear', corners: [[40, 87.6], [78, 87], [83, 79.4], [51, 80.6]], depth: -0.5 },
  { name: 'plate', face: 'rear', corners: [[0, 73], [27, 73], [24, 59], [0, 59]], open: true, depth: -1 },
  { name: 'diffuser', face: 'rear', corners: [[0, 34], [50, 34], [56, 20], [0, 20]], open: true, depth: -2 },
  { name: 'exhaust', face: 'rear', corners: [[62, 29], [80, 29], [78, 22.6], [64, 22.6]], depth: -2 },
  { name: 'handle', face: 'side', corners: [[263, 86.6], [280, 87.2], [280, 83], [263, 82.4]], depth: 1 },
]

// ── The body between the outlines ────────────────────────────────────────

// The approved coupe, in meters: one row per cut, front to back, and in it the eight
// lines from the center of the roof down to the center of the floor.
const GRID: XYZ[][] = [
  [[0.053, 0.5861, 0], [0.056, 0.58, 0.17], [0.062, 0.567, 0.27], [0.062, 0.545, 0.34], [0.04, 0.5, 0.367], [0.052, 0.35, 0.35], [0.082, 0.205, 0.32], [0.0712, 0.1704, 0]], // nose face
  [[0.15, 0.6542, 0], [0.15, 0.64, 0.215], [0.146, 0.625, 0.345], [0.135, 0.605, 0.49], [0.094, 0.508, 0.5084], [0.108, 0.345, 0.5], [0.142, 0.19, 0.47], [0.15, 0.166, 0]], // nose corner
  [[0.2401, 0.7015, 0], [0.25, 0.7, 0.25], [0.29, 0.7105, 0.43], [0.36, 0.7085, 0.742], [0.4, 0.518, 0.8094], [0.4, 0.335, 0.8], [0.4, 0.182, 0.77], [0.36, 0.16, 0]], // hood front
  [[0.756, 0.8291, 0], [0.756, 0.825, 0.32], [0.756, 0.813, 0.475], [0.756, 0.785, 0.758], [0.756, 0.53, 0.8505], [0.756, 0.335, 0.838], [0.756, 0.18, 0.812], [0.756, 0.1575, 0]], // front axle
  [[1.13, 0.8816, 0], [1.13, 0.875, 0.4], [1.13, 0.866, 0.525], [1.13, 0.8, 0.738], [1.13, 0.54, 0.8483], [1.13, 0.335, 0.822], [1.13, 0.18, 0.8], [1.13, 0.1575, 0]], // front arch end
  [[1.3573, 0.9043, 0], [1.475, 0.9035, 0.505], [1.505, 0.893, 0.56], [1.47, 0.812, 0.715], [1.45, 0.545, 0.7991], [1.45, 0.335, 0.77], [1.45, 0.18, 0.765], [1.45, 0.1575, 0]], // windshield base
  [[1.9408, 1.2097, 0], [2.03, 1.176, 0.362], [1.99, 0.9135, 0.597], [1.95, 0.815, 0.686], [1.92, 0.548, 0.741], [1.92, 0.335, 0.722], [1.92, 0.18, 0.728], [1.92, 0.1575, 0]], // roof start
  [[2.3122, 1.26, 0], [2.36, 1.203, 0.396], [2.35, 0.9135, 0.592], [2.35, 0.818, 0.704], [2.35, 0.548, 0.7859], [2.35, 0.335, 0.762], [2.35, 0.18, 0.758], [2.35, 0.1575, 0]], // roof end
  [[2.82, 1.1974, 0], [2.92, 1.125, 0.352], [2.9, 0.9135, 0.573], [2.9, 0.822, 0.742], [2.9, 0.545, 0.8493], [2.9, 0.335, 0.824], [2.9, 0.18, 0.8], [2.9, 0.1575, 0]], // rear roof
  [[3.3, 1.0803, 0], [3.3, 1.032, 0.428], [3.29, 0.912, 0.556], [3.276, 0.82, 0.752], [3.276, 0.542, 0.8505], [3.276, 0.335, 0.836], [3.276, 0.18, 0.806], [3.276, 0.1575, 0]], // rear axle
  [[3.8, 0.9685, 0], [3.68, 0.945, 0.5], [3.67, 0.9, 0.56], [3.65, 0.818, 0.735], [3.64, 0.542, 0.838], [3.64, 0.335, 0.822], [3.64, 0.18, 0.788], [3.64, 0.1575, 0]], // rear arch end
  [[4.0255, 0.9582, 0], [4.005, 0.946, 0.34], [3.965, 0.915, 0.48], [3.915, 0.828, 0.65], [3.88, 0.548, 0.7773], [3.88, 0.34, 0.755], [3.87, 0.185, 0.725], [3.88, 0.163, 0]], // tail top
  [[4.0081, 0.8545, 0], [3.998, 0.845, 0.34], [3.985, 0.828, 0.46], [3.985, 0.768, 0.61], [3.979, 0.56, 0.7047], [3.965, 0.345, 0.69], [3.945, 0.19, 0.655], [3.99, 0.168, 0]], // tail corner
  [[4.158, 0.6738, 0], [4.136, 0.668, 0.27], [4.112, 0.652, 0.38], [4.098, 0.62, 0.445], [4.094, 0.56, 0.462], [4.083, 0.35, 0.445], [4.04, 0.2, 0.42], [4.056, 0.1704, 0]], // tail face
]
// How sharp every point is: along its line, then across it. 0 is soft, 1 is a corner.
const ALONG = [
  [0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4],
  [0, 0.3, 0.3, 0.3, 0.6, 0.3, 0.3, 0.3],
  [0, 0.6, 0.6, 0.6, 0.3, 0.18, 0.18, 0.18],
  [0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0],
  [1, 0.7, 0.7, 0.7, 0, 0.21, 0.21, 0.21],
  [0.1, 0.4, 0.4, 0.4, 0, 0.12, 0.12, 0.12],
  [0, 0, 0, 0, 0.2, 0, 0, 0],
  [0, 0.2, 0.2, 0.2, 0.06, 0.06, 0.06, 0.06],
  [0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0],
  [1, 1, 1, 1, 0, 0.4, 0.4, 0.4],
  [1, 1, 1, 1, 0, 0.6, 0.6, 0.6],
  [0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6],
]
const ACROSS = [
  [0, 0, 0.2, 0.3, 0.2, 0.3, 0.8, 0],
  [0, 0, 0.3, 0.4, 0.2, 0.3, 0.8, 0],
  [0, 0, 0.5, 0.6, 0.1, 0.2, 0.8, 0],
  [0, 0, 0.5, 0.5, 0, 0.1, 0.8, 0],
  [0, 0.1, 0.5, 0.4, 0, 0.1, 0.8, 0],
  [0, 0.5, 0.6, 0.3, 0, 0.2, 0.8, 0],
  [0, 0.6, 0.7, 0.3, 0, 0.2, 0.8, 0],
  [0, 0.6, 0.7, 0.3, 0, 0.2, 0.8, 0],
  [0, 0.6, 0.7, 0.4, 0, 0.1, 0.8, 0],
  [0, 0.5, 0.5, 0.5, 0, 0.1, 0.8, 0],
  [0, 0.4, 0.3, 0.5, 0, 0.1, 0.8, 0],
  [0, 0.3, 0.3, 0.6, 0.1, 0.2, 0.8, 0],
  [0, 0.2, 0.2, 0.6, 0.2, 0.3, 0.8, 0],
  [0, 0, 0.2, 0.4, 0.2, 0.3, 0.8, 0],
]

export const COUPE: Drawing = {
  units: COUPE_UNITS,
  top: DEFAULT_TOP,
  sheet: { front: 85, wheelbase: 285, rear: 101.2, ride: 16, belt: 98, roof: 135.2, halfWidth: 93, halfCabin: 65, shoulder: { from: 88, over: 7 }, widest: 52 },
  points: {
    frontChin: FRONT_LOW, frontBumper: NOSE, hoodFront: HOOD_FRONT, cowl: COWL, roofStart: ROOF_START, roofEnd: ROOF_TOP, tailTop: TAIL_TOP, rearBumper: REAR_BUMPER, rearChin: REAR_LOW,
  },
  lines: LINES,
  cuts: CUTS,
  tailCut: { lip: LIP, notch: NOTCH },
  window: { tip: 356, foot: [342, 102.4], pillarTop: 274, pillarFoot: [283, 99.8], rearPillar: 0.035 },
  side: {
    lines: ['M 171,98 C 165.6,80 164.6,56 167,34 Q 168,25 176,25 L 269,25 Q 280,25 286,34 L 298,54 Q 301,60 299.6,67 C 297,80 291,91 283,99.8'],
    shapes: ['M 411.6,52 L 480,52', 'M 191,99 L 189,107 L 194,110.6 L 206,109 L 207,101.4 L 201,99.2 Z'],
    around: ['headlight', 'intake', 'taillight'],
  },
  ends: { front: FRONT, rear: REAR },
  mirror: { path: 'M 63.5,100.6 L 72,103 L 74,109.6 L 90,109.6 L 93.6,105 L 90,100.6 L 74,100 Z', foot: 63.5, y: 100, x: 198 },
  details: DETAILS,
  plan: {
    place: {
      front: { z: [0.4, 0.608, 0.88], x: [0.05, 0.213, 0.6] },
      middle: { z: [0.8, 0.87, 1], x: [0.22, 0.4217, 0.72] },
      rear: { z: [0.55, 0.889, 0.96], x: [0.4, 0.6843, 0.95] },
    },
    glass: { cabinBow: 0.19, roofBow: 0.128, cabinBack: 0.933, cabinBackBow: 0.14, roofBack: 0.291, roofBackBow: -0.07, roofShare: 0.668 },
  },
  body: {
    grid: GRID,
    along: ALONG,
    across: ACROSS,
    base: { front: 0.756, wheelbase: 2.52, rear: 0.882, ride: 0.1575, body: 0.756, cabin: 0.3465, cabinWidth: 1.197, wheelRadius: 0.315 },
  },
  round: {
    windshieldFoot: 5, windshieldTop: 4, rearWindowTop: 4, rearWindowFoot: 6, shoulderFront: 5, shoulderMiddle: 7, shoulderRear: 5, tuckFront: 7, tuckMiddle: 8, tuckRear: 7,
  },
}
