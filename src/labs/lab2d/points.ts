// The 35 controls on the page: their names, their sliders and their part of the car.
// One control has one name and the same sliders in every view that shows it.

import type { ControlKey } from './controls'
import { PLAN_KEYS, POINT_KEYS, type BodyKey, type PlanKey, type PointKey } from './car'
import type { CoupeParams, LinePart } from './coupe'

/** Sizes of the car with a point of their own. The other three belong to a point: the bumpers and the roof end. */
export type SizeAnchor = Exclude<keyof CoupeParams, 'frontOverhang' | 'rearOverhang' | 'cabinHeight'>
export type AnchorKey = PointKey | BodyKey | PlanKey | SizeAnchor | LinePart
/** A point goes in and out from the center of the car, up and down, and from sharp to soft. A size and a curve have one slider. */
export type Move = 'size' | 'bend' | 'out' | 'up' | 'round'
export const MOVES: Move[] = ['size', 'bend', 'out', 'up', 'round']

const SIZE_NAME: Record<SizeAnchor, [name: string, ends: string]> = {
  wheelbase: ['Wheelbase', 'Short to long'], wheelDiameter: ['Wheel size', 'Small to big'],
  cabinWidth: ['Cabin width', 'Narrow to wide'], width: ['Body width', 'Narrow to wide'], bodyHeight: ['Body height', 'Low to high'], rideHeight: ['Ride height', 'Low to high'],
}
const BEND_NAME: Record<LinePart, string> = { nose: 'Nose curve', hood: 'Hood curve', windshield: 'Windshield curve', roof: 'Roof curve', tail: 'Tail curve' }
export const moveLabel = (k: AnchorKey, move: Move) =>
  isSizeAnchor(k) ? SIZE_NAME[k][1] : { size: '', bend: 'Straight to curved', out: 'In / out', up: 'Up / down', round: 'Sharp to soft' }[move]

export const POINT_NAME: Record<PointKey, string> = {
  frontChin: 'Front chin', frontBumper: 'Front bumper', hoodFront: 'Hood front', cowl: 'Windshield base', roofStart: 'Roof start', roofEnd: 'Roof end',
  deckStart: 'Trunk start', tailTop: 'Tail top', tailCut: 'Tail cut', rearBumper: 'Rear bumper', rearChin: 'Rear chin',
}

const isPlanKey = (k: AnchorKey): k is PlanKey => (PLAN_KEYS as readonly string[]).includes(k)
const isPointKey = (k: AnchorKey): k is PointKey => (POINT_KEYS as readonly string[]).includes(k)

export const isSizeAnchor = (k: AnchorKey): k is SizeAnchor => k in SIZE_NAME
export const isBend = (k: AnchorKey): k is LinePart => k in BEND_NAME

/**
 * Each way a control moves, and its slider. In and out is the length for the points on
 * the center line, and the width for the ones on the side. Where a measure has its own
 * slider, that one is used.
 */
export function anchorControls(k: AnchorKey): Partial<Record<Move, ControlKey>> {
  if (isSizeAnchor(k)) return { size: k }
  if (isBend(k)) return { bend: k }
  if (isPlanKey(k)) return { out: `${k}Z`, up: `${k}Y`, round: `${k}Round` }
  if (!isPointKey(k)) return { out: `${k}:z`, up: `${k}:y`, round: `${k}:round` }
  return {
    out: k === 'frontBumper' ? 'frontOverhang' : k === 'rearBumper' ? 'rearOverhang' : `${k}:x`,
    up: k === 'roofEnd' ? 'cabinHeight' : `${k}:y`,
    round: `${k}:round`,
  }
}
/** Ahead of the center of the car, out goes forward: the slider runs against x. */
const AHEAD: ControlKey[] = ['frontChin:x', 'hoodFront:x', 'cowl:x', 'roofStart:x']
export const runsForward = (k: ControlKey) => AHEAD.includes(k)

const SIDE_NAME: Record<BodyKey | PlanKey, string> = {
  windshieldFoot: 'Windshield, bottom corner', windshieldTop: 'Windshield, top corner', rearWindowTop: 'Rear window, top corner', rearWindowFoot: 'Rear window, bottom corner',
  shoulderFront: 'Shoulder, front wheel', shoulderMiddle: 'Shoulder, door', shoulderRear: 'Shoulder, rear wheel',
  front: 'Body edge, front', middle: 'Body edge, door', rear: 'Body edge, rear',
  tuckFront: 'Lower body, front', tuckMiddle: 'Lower body, door', tuckRear: 'Lower body, rear',
}

export interface Anchor {
  key: AnchorKey
  name: string
}
const anchor = (key: AnchorKey): Anchor => ({ key, name: isSizeAnchor(key) ? SIZE_NAME[key][0] : isBend(key) ? BEND_NAME[key] : isPointKey(key) ? POINT_NAME[key] : SIDE_NAME[key] })

/** The panel: every anchor once, by part of the car. */
export type PartId = 'wheels' | 'front' | 'cabin' | 'sides' | 'rear'
export const ANCHOR_PARTS: { id: PartId; title: string; anchors: Anchor[] }[] = (
  [
    ['wheels', 'Wheels', ['wheelbase', 'wheelDiameter']],
    ['front', 'Front', ['frontChin', 'frontBumper', 'hoodFront', 'nose', 'hood', 'front', 'tuckFront']],
    ['cabin', 'Cabin', ['cabinWidth', 'cowl', 'roofStart', 'roofEnd', 'windshield', 'roof', 'windshieldFoot', 'windshieldTop', 'rearWindowTop', 'rearWindowFoot']],
    ['sides', 'Sides', ['width', 'bodyHeight', 'rideHeight', 'shoulderFront', 'shoulderMiddle', 'shoulderRear', 'middle', 'tuckMiddle']],
    ['rear', 'Rear', ['deckStart', 'tailTop', 'tailCut', 'rearBumper', 'rearChin', 'tail', 'rear', 'tuckRear']],
  ] satisfies [PartId, string, AnchorKey[]][]
).map(([id, title, keys]) => ({ id, title, anchors: keys.map(anchor) }))
export const ANCHORS = Object.fromEntries(ANCHOR_PARTS.flatMap((p) => p.anchors).map((a) => [a.key, a])) as Record<AnchorKey, Anchor>
export const partOf = (k: AnchorKey): PartId => ANCHOR_PARTS.find((p) => p.anchors.some((a) => a.key === k))!.id
