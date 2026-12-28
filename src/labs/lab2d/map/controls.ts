// Every control of the 2D Workshop for a car that has a map: its name, its sliders, and how far it carries its neighbors.
// Sizes are in wheels. Everything else is in pixels, from where the default car has it.

import { COUPE_RANGE, type CoupeParams } from '../coupe'

export type SizeKey = keyof CoupeParams
export type Move = 'size' | 'along' | 'out' | 'up' | 'bend' | 'round'

export interface Slider {
  /** Its name in the car file, such as `rearWindowEnd.along`. A size uses the size's own name. */
  id: string
  move: Move
  label: string
  min: number
  max: number
  step: number
  /** Out is toward the front for the points ahead of the center: there the slider runs against x. */
  flip?: true
  /** Where the default car has it. */
  start: number
}
export interface Control {
  key: string
  name: string
  /** The point of the map that shows it on the drawing. */
  at: string
  sliders: Slider[]
}
export type PartId = 'wheels' | 'front' | 'cabin' | 'sideWindow' | 'rearWindow' | 'sides' | 'rear'

const LABEL: Record<Move, string> = { size: '', along: 'Forward / back', out: 'In / out', up: 'Up / down', bend: 'Straight to curved', round: 'Sharp to soft' }
type Range = [min: number, max: number]
type Moves = Partial<Record<'along' | 'out' | 'up', Range>>

const slider = (key: string, move: Move, [min, max]: Range, more: Partial<Slider> = {}): Slider => ({ id: `${key}.${move}`, move, label: LABEL[move], min, max, step: 1, start: 0, ...more })
const sizeSlider = (size: SizeKey, label: string, move: Move = 'size'): Slider => ({ id: size, move, label, ...COUPE_RANGE[size], start: 0 })
/** A point, with one slider for each way it moves. */
const point = (at: string, name: string, moves: Moves, more: { key?: string; ahead?: true; round?: number; first?: Slider; last?: Slider } = {}): Control => {
  const key = more.key ?? at
  const list = (['along', 'out', 'up'] as const).flatMap((m) => (moves[m] ? [slider(key, m, moves[m], m === 'out' && more.ahead ? { flip: true } : {})] : []))
  return { key, name, at, sliders: [...(more.first ? [more.first] : []), ...list, ...(more.last ? [more.last] : []), ...(more.round === undefined ? [] : [slider(key, 'round', [0, 10], { start: more.round })])] }
}
const curve = (at: string, name: string, key: string): Control => ({ key, name, at, sliders: [slider(key, 'bend', [0, 10], { start: 5 })] })
const size = (key: SizeKey, name: string, ends: string, at: string): Control => ({ key, name, at, sliders: [sizeSlider(key, ends)] })

export const PARTS: { id: PartId; title: string; controls: Control[] }[] = [
  { id: 'wheels', title: 'Wheels', controls: [size('wheelbase', 'Wheelbase', 'Short to long', 'rearWheel'), size('wheelDiameter', 'Wheel size', 'Small to big', 'frontWheel')] },
  {
    id: 'front', title: 'Front', controls: [
      point('frontChin', 'Front chin', { out: [-8, 20], up: [-2, 18] }, { ahead: true }),
      point('frontBumper', 'Front bumper', { up: [-12, 12] }, { round: 10, first: sizeSlider('frontOverhang', LABEL.out, 'out') }),
      point('hoodFront', 'Hood front', { out: [-12, 25], up: [-10, 10] }, { ahead: true, round: 4 }),
      point('hoodSide', 'Hood, front corner', { out: [-15, 15] }),
      curve('noseTop', 'Nose curve', 'nose'),
      curve('hoodMiddle', 'Hood curve', 'hood'),
      point('frontCorner', 'Body edge, front', { out: [-12, 10], up: [-8, 8] }),
      point('lowFrontCorner', 'Lower body, front', { out: [-12, 10], up: [-8, 8] }),
    ],
  },
  {
    id: 'cabin', title: 'Windshield and roof', controls: [
      size('cabinWidth', 'Cabin width', 'Narrow to wide', 'beltMiddle'),
      point('cowl', 'Windshield base', { out: [-20, 20], up: [-6, 6] }, { ahead: true, round: 0 }),
      point('roofStart', 'Roof start', { out: [-20, 20], up: [-8, 4] }, { ahead: true, round: 10 }),
      point('roofTop', 'Roof top', { along: [-20, 30] }, { last: sizeSlider('cabinHeight', LABEL.up, 'up') }),
      curve('windshieldMiddle', 'Windshield curve', 'windshield'),
      curve('roofRear', 'Roof curve', 'roof'),
      point('windshieldFoot', 'Windshield, bottom corner', { along: [-6, 10], out: [-15, 6], up: [-3, 4] }),
      point('windshieldTop', 'Windshield, top corner', { along: [-10, 12], out: [-12, 6], up: [-5, 2] }),
    ],
  },
  {
    id: 'sideWindow', title: 'Side window', controls: [
      { key: 'pillar', name: 'Pillar', at: 'windowFrontHigh', sliders: [slider('pillar', 'size', [-3, 6], { label: 'Thin to thick' })] },
      point('windowTip', 'Side window, rear tip', { along: [-30, 24], up: [-8, 4] }),
    ],
  },
  {
    id: 'rearWindow', title: 'Rear window and trunk', controls: [
      point('roofEnd', 'Rear window, start', { along: [-30, 60], up: [-8, 6] }, { round: 10 }),
      point('rearWindowEnd', 'Rear window, end', { along: [-75, 8], up: [-8, 10] }, { round: 10 }),
      point('rearWindowTop', 'Rear window, top corner', { along: [-12, 20], out: [-15, 6], up: [-5, 2] }),
      point('rearWindowFoot', 'Rear window, bottom corner', { along: [-20, 25], out: [-22, 5], up: [-3, 4] }),
      point('tailLipCorner', 'Trunk, rear corner', { out: [-15, 12], up: [-5, 5] }),
    ],
  },
  {
    id: 'sides', title: 'Sides', controls: [
      size('width', 'Body width', 'Narrow to wide', 'edgeBehindRear'),
      size('bodyHeight', 'Body height', 'Low to high', 'pillarFoot'),
      size('rideHeight', 'Ride height', 'Low to high', 'sillMiddle'),
      point('shoulderFront', 'Shoulder, front wheel', { out: [-10, 8], up: [-6, 6] }),
      point('shoulderMiddle', 'Shoulder, door', { out: [-8, 10], up: [-8, 6] }),
      point('shoulderRear', 'Shoulder, rear wheel', { out: [-10, 8], up: [-6, 6] }),
      point('edgeMiddle', 'Body edge, door', { out: [-8, 12], up: [-10, 10] }),
      point('lowMiddle', 'Lower body, door', { out: [-10, 10], up: [-8, 8] }),
    ],
  },
  {
    id: 'rear', title: 'Rear', controls: [
      point('tailTop', 'Tail top', { out: [-12, 10], up: [-8, 12] }, { round: 0 }),
      point('tailCut', 'Tail cut', { out: [-14, 8], up: [-8, 6] }, { round: 0 }),
      point('rearBumper', 'Rear bumper', { up: [-12, 10] }, { round: 3, first: sizeSlider('rearOverhang', LABEL.out, 'out') }),
      point('rearChin', 'Rear chin', { out: [-20, 8], up: [-2, 18] }),
      curve('tailLow', 'Tail curve', 'tail'),
      point('rearCorner', 'Body edge, rear', { out: [-12, 10], up: [-8, 8] }),
      point('lowRearCorner', 'Lower body, rear', { out: [-12, 10], up: [-8, 8] }),
    ],
  },
]
/** Every corner at once, lamps and grille too. In the middle, each corner is as its own slider says. */
export const WHOLE = slider('car', 'round', [0, 10], { start: 5 })

export const CONTROLS = Object.fromEntries(PARTS.flatMap((p) => p.controls).map((c) => [c.key, c])) as Record<string, Control>
export const SLIDERS = Object.fromEntries([...Object.values(CONTROLS).flatMap((c) => c.sliders), WHOLE].map((s) => [s.id, s])) as Record<string, Slider>
export const isSize = (id: string): id is SizeKey => id in COUPE_RANGE
export const partOf = (key: string): PartId => PARTS.find((p) => p.controls.some((c) => c.key === key))!.id

/** How much of a control's move each point takes. The ones left out stay where they are. */
export const CARRY: Record<string, Record<string, number>> = {
  frontChin: { frontChin: 1, chinCorner: 1, sillFrontCorner: 0.5, noseLow: 0.3, lowNose: 0.3 },
  frontBumper: { frontBumper: 1, noseEdge: 0.8, frontCorner: 0.4, noseLow: 0.4, noseTop: 0.4 },
  hoodFront: { hoodFront: 1, hoodSide: 1, noseTop: 0.5, hoodCorner: 0.5, noseCorner: 0.3, shoulderNose: 0.3, hoodMiddle: 0.4, hoodSideMiddle: 0.4 },
  hoodSide: { hoodSide: 1, hoodCorner: 0.8, hoodSideMiddle: 0.5 },
  frontCorner: { frontCorner: 1, edgeNoseSide: 0.8, noseEdge: 0.5, edgeFrontArch: 0.3, noseCorner: 0.4, lowFrontCorner: 0.3 },
  lowFrontCorner: { lowFrontCorner: 1, lowNose: 0.5, lowFrontArch: 0.4, sillFrontCorner: 0.7, chinCorner: 0.4, sillFrontArch: 0.3 },
  cowl: {
    cowl: 1, windshieldBase: 1, windshieldFoot: 1, windshieldLowSide: 0.75, windshieldSide: 0.5, windshieldHighSide: 0.25, windshieldMiddle: 0.5, hoodMiddle: 0.2, hoodSideMiddle: 0.2,
    windowFront: 0.8, windowFrontLow: 0.65, windowFrontHigh: 0.42, windowFrontTop: 0.2, shoulderDoorFront: 0.4,
  },
  roofStart: {
    roofStart: 1, windshieldHeader: 1, windshieldTop: 1, windshieldHighSide: 0.75, windshieldSide: 0.5, windshieldLowSide: 0.25, windshieldMiddle: 0.5, roofSideFront: 0.6, roofSide: 0.2,
    windowFrontLow: 0.25, windowFrontHigh: 0.5, windowFrontTop: 0.75, windowRise: 0.9, windowTop: 0.35,
  },
  roofTop: { roofTop: 1, roofSideFront: 0.4, roofSide: 1, windowTop: 0.6 },
  windshieldFoot: { windshieldFoot: 1, windshieldBase: 0.5, windshieldLowSide: 0.75, windshieldSide: 0.5, windshieldHighSide: 0.25, hoodSideMiddle: 0.3 },
  windshieldTop: { windshieldTop: 1, windshieldHeader: 0.55, windshieldHighSide: 0.75, windshieldSide: 0.5, windshieldLowSide: 0.25, roofSideFront: 0.7, roofSide: 0.3 },
  tailLipCorner: { tailLipCorner: 1, tailLip: 0.7, tailCutCorner: 0.8, tailCutSide: 0.6 },
  shoulderFront: { shoulderFront: 1, shoulderNose: 0.5, shoulderBehindFront: 0.8, shoulderDoorFront: 0.3, fenderFrontHigh: 0.3, fenderRearHigh: 0.4 },
  shoulderMiddle: { shoulderMiddle: 1, shoulderDoorFront: 0.6, shoulderDoorRear: 0.6, doorFrontHigh: 0.3, doorRearHigh: 0.3 },
  shoulderRear: { shoulderRear: 1, shoulderBeforeRear: 0.8, shoulderBehindRear: 0.8, shoulderDoorRear: 0.3, tailCorner: 0.3, quarterFrontHigh: 0.4, quarterRearHigh: 0.4 },
  edgeMiddle: { edgeMiddle: 1, edgeDoorFront: 0.6, edgeDoorRear: 0.6, doorFrontHigh: 0.3, doorRearHigh: 0.3, edgeBehindFront: 0.15, edgeRearArch: 0.15 },
  lowMiddle: { lowMiddle: 1, lowDoorFront: 0.7, lowDoorRear: 0.7, doorFrontLow: 0.6, doorRearLow: 0.6, doorFrontFoot: 0.4, doorFootMiddle: 0.5, doorRearFoot: 0.4 },
  tailTop: { tailTop: 1, tailLip: 1, tailLipCorner: 1, tailCut: 0.4, tailCutSide: 0.4, tailCutCorner: 0.4 },
  tailCut: { tailCut: 1, tailCutSide: 1, tailCutCorner: 0.9 },
  rearBumper: { rearBumper: 1, tailEdge: 0.8, rearCorner: 0.4, bumperLineCenter: 0.3 },
  rearChin: { rearChin: 1, rearChinCorner: 1, sillRearCorner: 0.5, tailLow: 0.3, lowTail: 0.3 },
  rearCorner: { rearCorner: 1, edgeBehindRear: 0.3, tailEdge: 0.5, bumperLineCorner: 0.7, bumperLineTail: 0.3, tailCorner: 0.3 },
  lowRearCorner: { lowRearCorner: 1, lowTail: 0.5, bumperLineCorner: 0.3, lowBehindRear: 0.4, sillRearCorner: 0.7, rearChinCorner: 0.4, sillBehindRear: 0.3 },
}
/** Which way a curved line stands out, px for one step of its slider. */
export const BEND: Record<string, Record<string, readonly [x: number, y: number]>> = {
  nose: { noseTop: [-1, 0.6], noseLow: [-0.6, 0], hoodCorner: [-0.6, 0.4] },
  hood: { hoodMiddle: [0, 1.1], hoodSideMiddle: [0, 0.9] },
  windshield: {
    windshieldMiddle: [-0.35, 0.6], windshieldLowSide: [-0.25, 0.4], windshieldSide: [-0.35, 0.6], windshieldHighSide: [-0.25, 0.4],
    windowFrontLow: [-0.2, 0.35], windowFrontHigh: [-0.3, 0.5], windowFrontTop: [-0.2, 0.35],
  },
  tail: { tailLow: [0.8, 0], lowTail: [0.7, 0], bumperLineCenter: [0.4, 0], bumperLineTail: [0.4, 0] },
}
