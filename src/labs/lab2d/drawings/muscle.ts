// The muscle car, as approved on the canvas (Muscle D): a long hood, a cabin set back over a
// short trunk that kicks up at the end, and a line on the side that rises over the rear wheel.

import type { XYZ } from '../body'
import type { LinePart } from '../coupe'
import type { Bends, Cuts, Detail, Drawing, EndArt, Seg, XY } from './drawing'

// ── Side outline ─────────────────────────────────────────────────────────

const FRONT_LOW: XY = [12.5, 19.2]
const NOSE: XY = [0, 69]
const HOOD_FRONT: XY = [9, 83]
const COWL: XY = [162, 93]
const ROOF_START: XY = [212, 123]
const ROOF_TOP: XY = [268, 129]
const TRUNK: XY = [397, 98]
const KICK: XY = [451, 95.6] // the trunk lid starts to rise here
const TAIL_TOP: XY = [472, 100.4]
const TAIL_CUT: XY = [467, 84]
const REAR_BUMPER: XY = [475, 62]
const REAR_LOW: XY = [462.6, 18.8]

const ROOF_FRONT: Seg = [ROOF_START, [217, 126], [240, 129], ROOF_TOP]
const LID: Seg[] = [[TRUNK, KICK], [KICK, TAIL_TOP]]
const LINES: Record<LinePart, Bends> = {
  nose: {
    straight: [[FRONT_LOW, NOSE], [NOSE, HOOD_FRONT]],
    drawn: [[FRONT_LOW, [8, 42]], [[8, 42], NOSE], [NOSE, [3.4, 79]], [[3.4, 79], HOOD_FRONT]],
    curved: [[FRONT_LOW, [7, 32], [0, 52], NOSE], [NOSE, [0, 77], [2.6, 81.4], HOOD_FRONT]],
  },
  hood: {
    straight: [[HOOD_FRONT, COWL]],
    drawn: [[HOOD_FRONT, [57, 89], [109, 92], COWL]],
    curved: [[HOOD_FRONT, [42, 93], [106, 96.4], COWL]],
  },
  windshield: {
    straight: [[COWL, ROOF_START]],
    drawn: [[COWL, [178.7, 103.4], [195.3, 113.4], ROOF_START]],
    curved: [[COWL, [173, 106.4], [192, 118], ROOF_START]],
  },
  roof: {
    straight: [ROOF_FRONT, [ROOF_TOP, TRUNK], ...LID],
    drawn: [ROOF_FRONT, [ROOF_TOP, [315, 129], [355, 113], TRUNK], ...LID],
    curved: [ROOF_FRONT, [ROOF_TOP, [335, 129], [376, 114], TRUNK], ...LID],
  },
  tail: {
    straight: [[TAIL_TOP, REAR_BUMPER], [REAR_BUMPER, REAR_LOW]],
    drawn: [[TAIL_TOP, TAIL_CUT], [TAIL_CUT, REAR_BUMPER], [REAR_BUMPER, [473, 44]], [[473, 44], REAR_LOW]],
    curved: [[TAIL_TOP, [472, 94], [466, 90], TAIL_CUT], [TAIL_CUT, [468, 76], [475, 71], REAR_BUMPER], [REAR_BUMPER, [475, 56], [474.6, 50], [473, 44]], [[473, 44], [471, 35], [468, 26], REAR_LOW]],
  },
}
const CUTS: Record<LinePart, Cuts> = {
  nose: { pieces: 4, at: [[1, { corner: [3.4, 79] }], [0, { corner: [8, 42] }]] },
  hood: { pieces: 1, at: [] },
  windshield: { pieces: 1, at: [] },
  roof: { pieces: 4, at: [] },
  tail: { pieces: 4, at: [[1, { corner: [473, 44] }], [0, { corner: TAIL_CUT }]] },
}

// ── Front and rear views ─────────────────────────────────────────────────

// A solid car has one outline from both ends, so both views share it.
const BODY: EndArt['body'] = [
  'M 0,129 C 14,129 30,128.6 43,127.4 Q 45.8,123.2 48.6,119.2 C 53.9,111.5 59.2,103.6 64.5,95.6 C 72,94.2 80,92.9 87.6,91.5 Q 88.8,88.5 90,85 C 92,77.3 94,69.7 96,62 L 94,42 C 92,35.2 90,28.4 88,21.6 Q 87.5,19.8 87,18 L 0,18',
  'M 0,129 C 18,129 32,128.2 40,125.6 Q 45.6,123.6 48.6,119.2 C 53.9,111.5 59.2,103.6 64.5,95.6 C 69.6,94.7 74.8,93.7 80,92.6 Q 88,91.6 90,85 C 92,77.3 94,69.7 96,62 L 94,42 C 92,35.2 90,28.4 88,21.6 Q 86.8,18 82,18 L 0,18',
  'M 0,129 C 16,129 28,127.2 36,123.2 Q 44,119 50,111.6 C 55,105.2 59,100 63.6,96 C 71,93 78,89.4 83,83.4 Q 88,77.6 91,71 C 94,67 96,64 96,60 L 95,46 C 94,36 91.6,29 89,25 Q 85.6,18 77,18 L 0,18',
]
const FRONT: EndArt = {
  body: BODY,
  glass: [
    'M 0,123 C 13,123 26,122.6 38,121.6 Q 40.2,118.4 42.4,115 L 55.6,95 Q 55.6,95 55.6,95 C 38,92.6 18,92 0,92',
    'M 0,123 C 18,123 28,122.4 35,120.6 Q 39.6,119 42.4,115 L 55.6,95 Q 55.6,95 55.6,95 C 38,92.6 18,92 0,92',
    'M 0,123 C 14,123 24,121.6 30,118.6 Q 37,115 42,109 L 50,99.4 Q 54,94.6 46,93.8 C 34,92.5 18,92 0,92',
  ],
  rest: ['M 44,92.6 L 34,82 L 0,82', 'M 58,55 L 95,57', 'M 0,42 L 94,42'],
}
const REAR: EndArt = {
  body: BODY,
  glass: [
    'M 0,122.4 C 13,122.4 25,122 36.6,121 Q 38.8,118 41,114.8 L 49.6,104 Q 49.6,104 49.6,104 C 32,102.4 16,102 0,102',
    'M 0,122.4 C 18,122.4 27,121.8 34,120 Q 38.4,118.6 41,114.8 L 49.6,104 Q 49.6,104 49.6,104 C 32,102.4 16,102 0,102',
    'M 0,122.4 C 13,122.4 22,121.2 28,118.6 Q 34,116 38.4,111.4 L 44,106.6 Q 47.4,103.4 40,102.9 C 30,102.3 16,102 0,102',
  ],
  rest: ['M 0,95 L 76,95 L 88.6,90', 'M 0,85 L 90,85', 'M 0,60 L 95.8,60', 'M 0,47 L 94.5,47'],
}

const DETAILS: Detail[] = [
  { name: 'headlight', face: 'front', corners: [[62, 77], [80, 78.4], [84, 66], [59, 62]], depth: -1 },
  { name: 'grille', face: 'front', corners: [[0, 77], [58, 77], [50, 48], [0, 48]], open: true, depth: -1 },
  { name: 'grilleInner', face: 'front', corners: [[0, 72], [51, 72], [45, 53], [0, 53]], open: true, depth: -2 },
  { name: 'foglight', face: 'front', corners: [[70, 50], [88, 51], [88, 45.6], [70, 45.6]], depth: -1 },
  { name: 'intake', face: 'front', corners: [[0, 35], [60, 35], [52, 25], [0, 25]], open: true, depth: -2 },
  { name: 'taillightInner', face: 'rear', corners: [[41, 82], [51.5, 82], [51.5, 63], [41, 63]], depth: -0.5 },
  { name: 'taillightMiddle', face: 'rear', corners: [[56, 82], [66.5, 82], [66.5, 63], [56, 63]], depth: -0.5 },
  { name: 'taillight', face: 'rear', corners: [[71, 82], [82, 82], [84.5, 63], [71, 63]], depth: -0.5 },
  { name: 'plate', face: 'rear', corners: [[0, 42], [22, 42], [20, 29], [0, 29]], open: true, depth: -1 },
  { name: 'exhaust', face: 'rear', corners: [[48, 30], [66, 30], [66, 23.4], [48, 23.4]], depth: -2 },
  { name: 'handle', face: 'side', corners: [[269, 85], [286, 85.6], [286, 81.6], [269, 81]], depth: 1 },
  { name: 'scoop', face: 'side', corners: [[301, 60], [319, 70], [315, 52], [300, 50]], depth: -2 },
]

// ── The body between the outlines ────────────────────────────────────────

const GRID: XYZ[][] = [
  [[0.02, 0.742, 0], [0.022, 0.735, 0.2], [0.026, 0.725, 0.33], [0.03, 0.7, 0.43], [0.03, 0.6, 0.5], [0.045, 0.4, 0.48], [0.095, 0.225, 0.44], [0.124, 0.2006, 0]], // nose face
  [[0.05, 0.79, 0], [0.055, 0.785, 0.3], [0.062, 0.775, 0.5], [0.072, 0.745, 0.68], [0.0803, 0.6155, 0.745], [0.1, 0.41, 0.73], [0.14, 0.215, 0.68], [0.19, 0.197, 0]], // nose corner
  [[0.0895, 0.819, 0], [0.1, 0.82, 0.32], [0.14, 0.82, 0.52], [0.2, 0.8, 0.77], [0.3, 0.6155, 0.851], [0.3, 0.41, 0.84], [0.3, 0.205, 0.79], [0.3, 0.189, 0]], // hood front
  [[0.945, 0.886, 0], [0.945, 0.885, 0.36], [0.945, 0.88, 0.56], [0.945, 0.855, 0.8], [0.945, 0.6155, 0.945], [0.945, 0.41, 0.93], [0.945, 0.205, 0.88], [0.945, 0.189, 0]], // front axle
  [[1.34, 0.907, 0], [1.34, 0.905, 0.42], [1.34, 0.9, 0.6], [1.34, 0.865, 0.805], [1.34, 0.6155, 0.944], [1.34, 0.41, 0.928], [1.34, 0.205, 0.88], [1.34, 0.189, 0]], // front arch end
  [[1.6186, 0.916, 0], [1.72, 0.945, 0.58], [1.76, 0.935, 0.652], [1.72, 0.87, 0.8], [1.7, 0.6155, 0.917], [1.7, 0.41, 0.9], [1.7, 0.205, 0.865], [1.7, 0.189, 0]], // windshield base
  [[2.1212, 1.2285, 0], [2.2, 1.19, 0.405], [2.2, 0.935, 0.652], [2.2, 0.875, 0.795], [2.3197, 0.6155, 0.886], [2.3, 0.41, 0.868], [2.3, 0.205, 0.845], [2.3, 0.189, 0]], // roof start
  [[2.6842, 1.2915, 0], [2.72, 1.235, 0.425], [2.7, 0.935, 0.655], [2.7, 0.878, 0.81], [2.75, 0.6155, 0.913], [2.75, 0.41, 0.9], [2.75, 0.205, 0.862], [2.75, 0.189, 0]], // roof end
  [[3.1, 1.243, 0], [3.12, 1.19, 0.41], [3.1, 0.935, 0.645], [3.1, 0.885, 0.82], [3.15, 0.6155, 0.94], [3.15, 0.41, 0.925], [3.15, 0.205, 0.875], [3.15, 0.189, 0]], // rear roof
  [[3.6, 1.118, 0], [3.6, 1.075, 0.47], [3.6, 0.945, 0.63], [3.78, 0.895, 0.82], [3.78, 0.6155, 0.945], [3.78, 0.41, 0.93], [3.78, 0.205, 0.88], [3.78, 0.189, 0]], // rear axle
  [[3.9857, 0.966, 0], [3.9, 0.955, 0.555], [3.92, 0.93, 0.64], [4.15, 0.89, 0.8], [4.17, 0.6155, 0.94], [4.17, 0.41, 0.925], [4.17, 0.205, 0.87], [4.17, 0.189, 0]], // rear arch end
  [[4.7571, 0.9912, 0], [4.74, 0.975, 0.4], [4.72, 0.945, 0.6], [4.64, 0.885, 0.75], [4.58, 0.6155, 0.823], [4.57, 0.41, 0.81], [4.53, 0.21, 0.765], [4.5, 0.189, 0]], // tail top
  [[4.7057, 0.8287, 0], [4.7, 0.82, 0.4], [4.695, 0.81, 0.6], [4.7, 0.78, 0.7], [4.7, 0.6, 0.77], [4.69, 0.41, 0.755], [4.63, 0.215, 0.71], [4.6, 0.193, 0]], // tail corner
  [[4.788, 0.6155, 0], [4.782, 0.61, 0.3], [4.775, 0.6, 0.45], [4.768, 0.585, 0.53], [4.765, 0.56, 0.56], [4.755, 0.41, 0.54], [4.68, 0.22, 0.5], [4.6605, 0.1968, 0]], // tail face
]
// How sharp every point is: along its line, then across it. 0 is soft, 1 is a corner.
const ALONG = [
  [0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4],
  [0, 0.3, 0.3, 0.3, 0.6, 0.3, 0.3, 0.3],
  [0.8, 0.8, 0.6, 0.6, 0.3, 0.18, 0.18, 0.18],
  [0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0],
  [1, 0.7, 0.7, 0.7, 0, 0.21, 0.21, 0.21],
  [0.1, 0.4, 0.4, 0.4, 0, 0.12, 0.12, 0.12],
  [0, 0, 0, 0, 0.2, 0, 0, 0],
  [0, 0.2, 0.2, 0.2, 0.06, 0.06, 0.06, 0.06],
  [0, 0, 0, 0, 0, 0, 0, 0],
  [1, 1, 0.7, 0, 0, 0, 0, 0],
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

export const MUSCLE: Drawing = {
  units: { wheelbase: 4.5, frontOverhang: 1.5, rearOverhang: 1.6, rideHeight: 0.3, bodyHeight: 1.2, cabinHeight: 0.55, width: 3, cabinWidth: 2.1, wheelDiameter: 1.1 },
  top: { frontZ: 5, frontX: 5, frontRound: 2, middleZ: 5, middleX: 5, middleRound: 10, rearZ: 5, rearX: 5, rearRound: 3 },
  sheet: { front: 95, wheelbase: 282, rear: 98, ride: 18, belt: 96, roof: 129, halfWidth: 96, halfCabin: 65, shoulder: { from: 86, over: 7 }, widest: 62 },
  points: {
    frontChin: FRONT_LOW, frontBumper: NOSE, hoodFront: HOOD_FRONT, cowl: COWL, roofStart: ROOF_START, roofEnd: ROOF_TOP, tailTop: TAIL_TOP, rearBumper: REAR_BUMPER, rearChin: REAR_LOW,
  },
  lines: LINES,
  cuts: CUTS,
  window: { tip: 331, foot: [315, 97], pillarTop: 285, pillarFoot: [294, 96.6], rearPillar: 0.05 },
  side: {
    lines: ['M 171,93.2 C 166,72 166,52 168,33 Q 169,26 176,26 L 282,26 Q 290,26 292,34 L 300,62 L 294,96.6', 'M 139,70 L 287,64 C 323,63.6 337,86 377,88 C 421,89 449,87 469,83'],
    shapes: ['M 9,44 L 55,48', 'M 201,97 L 198,104.6 L 213,107 L 217,99 Z'],
    around: ['headlight', 'taillight'],
  },
  ends: { front: FRONT, rear: REAR },
  mirror: { path: 'M 64,96 L 71,99 L 73,105.6 L 90,105.6 L 93,101 L 88,97 L 74,96.6 Z', foot: 64, y: 98, x: 207 },
  details: DETAILS,
  plan: {
    place: {
      front: { z: [0.6, 0.8125, 0.92], x: [0.05, 0.134, 0.5] },
      middle: { z: [0.86, 0.9375, 1], x: [0.25, 0.48, 0.75] },
      rear: { z: [0.65, 0.833, 0.95], x: [0.5, 0.867, 0.97] },
    },
    glass: { cabinBow: 0.2, roofBow: 0.12, cabinBack: 'trunk', cabinBackBow: 0.05, roofBack: 0.19, roofBackBow: -0.03, roofShare: 0.66 },
  },
  body: {
    grid: GRID,
    along: ALONG,
    across: ACROSS,
    base: { front: 0.945, wheelbase: 2.835, rear: 1.008, ride: 0.189, body: 0.756, cabin: 0.3465, cabinWidth: 1.323, wheelRadius: 0.3465 },
    trunkCut: 10,
  },
  round: {
    windshieldFoot: 5, windshieldTop: 4, rearWindowTop: 4, rearWindowFoot: 3, shoulderFront: 5, shoulderMiddle: 7, shoulderRear: 5, tuckFront: 7, tuckMiddle: 8, tuckRear: 7,
  },
}
