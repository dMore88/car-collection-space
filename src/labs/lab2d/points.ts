// The 34 anchors on the page: their codes, their names and their sliders. One anchor
// has one name and the same sliders in every view that shows it.

import type { ControlKey } from './controls'
import { PLAN_KEYS, POINT_KEYS, type BodyKey, type PlanKey, type PointKey } from './car'
import type { LinePart } from './coupe'

/** Anchors that set a size of the car, and the ones that bend a line. */
export type SizeAnchor = 'frontWheel' | 'rearWheel' | 'sill' | 'bodySide' | 'cabinSide'
export type AnchorKey = PointKey | BodyKey | PlanKey | SizeAnchor | LinePart
export type Move = 'x' | 'y' | 'z' | 'round'
export const MOVES: Move[] = ['x', 'y', 'z', 'round']
export const MOVE_LABEL: Record<Move, string> = { x: 'Left / right', y: 'Up / down', z: 'In / out', round: 'Round' }

/** The sliders of each side point. Where a measure has its own slider, that one is used. */
export function pointControls(k: PointKey): [x: ControlKey, y: ControlKey, round: ControlKey] {
  const x = k === 'frontBumper' ? 'frontOverhang' : k === 'rearBumper' ? 'rearOverhang' : (`${k}:x` as const)
  const y = k === 'roofEnd' ? 'cabinHeight' : (`${k}:y` as const)
  return [x, y, `${k}:round`]
}
export const POINT_NAME: Record<PointKey, string> = {
  frontChin: 'Front chin', frontBumper: 'Front bumper', hoodFront: 'Hood front', cowl: 'Windshield base', roofStart: 'Roof start', roofEnd: 'Roof end',
  deckStart: 'Deck start', tailTop: 'Tail top', tailCut: 'Tail cut', rearBumper: 'Rear bumper', rearChin: 'Rear chin',
}

const isPlanKey = (k: AnchorKey): k is PlanKey => (PLAN_KEYS as readonly string[]).includes(k)
const isPointKey = (k: AnchorKey): k is PointKey => (POINT_KEYS as readonly string[]).includes(k)

const SIZE_CONTROLS: Record<SizeAnchor, Partial<Record<Move, ControlKey>>> = {
  frontWheel: { y: 'wheelDiameter' },
  rearWheel: { x: 'wheelbase', y: 'wheelDiameter' },
  sill: { y: 'rideHeight' },
  bodySide: { x: 'width' },
  cabinSide: { x: 'cabinWidth', y: 'bodyHeight' },
}
/** A line bends out from straight: the nose and the tail to the side, the others up. */
const BEND_CONTROLS: Record<LinePart, Partial<Record<Move, ControlKey>>> = { nose: { x: 'nose' }, hood: { y: 'hood' }, windshield: { y: 'windshield' }, roof: { y: 'roof' }, tail: { x: 'tail' } }

export const isSizeAnchor = (k: AnchorKey): k is SizeAnchor => k in SIZE_CONTROLS
export const isBend = (k: AnchorKey): k is LinePart => k in BEND_CONTROLS

/** Each way an anchor moves, and its slider. */
export function anchorControls(k: AnchorKey): Partial<Record<Move, ControlKey>> {
  if (isSizeAnchor(k)) return SIZE_CONTROLS[k]
  if (isBend(k)) return BEND_CONTROLS[k]
  if (isPointKey(k)) {
    const [x, y, round] = pointControls(k)
    return { x, y, round }
  }
  if (isPlanKey(k)) return { x: `${k}X`, y: `${k}Y`, z: `${k}Z`, round: `${k}Round` }
  return { x: `${k}:x`, y: `${k}:y`, z: `${k}:z`, round: `${k}:round` }
}

const POINT_CODE = Object.fromEntries(POINT_KEYS.map((k, i) => [k, String(i + 1)])) as Record<PointKey, string>
const OTHERS: Record<Exclude<AnchorKey, PointKey>, [code: string, name: string]> = {
  frontWheel: ['D1', 'Front wheel'], rearWheel: ['D2', 'Rear wheel'], sill: ['D3', 'Sill'], bodySide: ['D4', 'Body side'], cabinSide: ['D5', 'Cabin side'],
  nose: ['B1', 'Nose'], hood: ['B2', 'Hood'], windshield: ['B3', 'Windshield'], roof: ['B4', 'Roof'], tail: ['B5', 'Tail'],
  windshieldFoot: ['R1', 'Windshield, bottom corner'], windshieldTop: ['R2', 'Windshield, top corner'], rearWindowTop: ['R3', 'Rear window, top corner'], rearWindowFoot: ['R4', 'Rear window, bottom corner'],
  shoulderFront: ['S1', 'Shoulder, front wheel'], shoulderMiddle: ['S2', 'Shoulder, door'], shoulderRear: ['S3', 'Shoulder, rear wheel'],
  front: ['W1', 'Widest line, nose'], middle: ['W2', 'Widest line, door'], rear: ['W3', 'Widest line, tail'],
  tuckFront: ['T1', 'Lower tuck, nose'], tuckMiddle: ['T2', 'Lower tuck, door'], tuckRear: ['T3', 'Lower tuck, tail'],
}

export interface Anchor {
  key: AnchorKey
  code: string
  name: string
}
const anchor = (key: AnchorKey): Anchor => {
  const [code, name] = isPointKey(key) ? [POINT_CODE[key], POINT_NAME[key]] : OTHERS[key]
  return { key, code, name }
}

/** The panel: every anchor once, by part of the car. */
export type PartId = 'wheels' | 'front' | 'cabin' | 'sides' | 'rear'
export const ANCHOR_PARTS: { id: PartId; title: string; anchors: Anchor[] }[] = (
  [
    ['wheels', 'Wheels', ['frontWheel', 'rearWheel']],
    ['front', 'Front', ['frontChin', 'frontBumper', 'hoodFront', 'nose', 'hood', 'front', 'tuckFront']],
    ['cabin', 'Cabin', ['cowl', 'roofStart', 'roofEnd', 'windshield', 'roof', 'windshieldFoot', 'windshieldTop', 'rearWindowTop', 'rearWindowFoot', 'cabinSide']],
    ['sides', 'Sides', ['shoulderFront', 'shoulderMiddle', 'shoulderRear', 'middle', 'tuckMiddle', 'sill', 'bodySide']],
    ['rear', 'Rear', ['deckStart', 'tailTop', 'tailCut', 'rearBumper', 'rearChin', 'tail', 'rear', 'tuckRear']],
  ] satisfies [PartId, string, AnchorKey[]][]
).map(([id, title, keys]) => ({ id, title, anchors: keys.map(anchor) }))
export const ANCHORS = Object.fromEntries(ANCHOR_PARTS.flatMap((p) => p.anchors).map((a) => [a.key, a])) as Record<AnchorKey, Anchor>
export const partOf = (k: AnchorKey): PartId => ANCHOR_PARTS.find((p) => p.anchors.some((a) => a.key === k))!.id
