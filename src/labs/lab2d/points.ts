// The 24 anchors on the page: their codes, their names and their sliders. One anchor
// has one name and the same sliders in every view that shows it.

import type { ControlKey } from './appLimits'
import { BODY_KEYS, PLAN_KEYS, POINT_KEYS, type BodyKey, type PlanKey, type PointKey } from './car'
import type { LinePart } from './coupe'

export type AnchorKey = PointKey | BodyKey | PlanKey
export type Move = 'x' | 'y' | 'z' | 'round'
export const MOVES: Move[] = ['x', 'y', 'z', 'round']
export const MOVE_LABEL: Record<Move, string> = { x: 'Forward / back', y: 'Up / down', z: 'In / out', round: 'Round' }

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

/** The lines that meet at each point: what changes when it moves. */
export const POINT_PARTS: Record<PointKey, LinePart[]> = {
  frontChin: ['nose'], frontBumper: ['nose'], hoodFront: ['nose', 'hood'], cowl: ['hood', 'windshield'], roofStart: ['windshield', 'roof'], roofEnd: ['roof'],
  deckStart: ['roof'], tailTop: ['roof', 'tail'], tailCut: ['tail'], rearBumper: ['tail'], rearChin: ['tail'],
}

const isPlanKey = (k: AnchorKey): k is PlanKey => (PLAN_KEYS as readonly string[]).includes(k)
const isPointKey = (k: AnchorKey): k is PointKey => (POINT_KEYS as readonly string[]).includes(k)

/** Each way an anchor moves, and its slider. The center line has no in and out. */
export function anchorControls(k: AnchorKey): Partial<Record<Move, ControlKey>> & { round: ControlKey } {
  if (isPointKey(k)) {
    const [x, y, round] = pointControls(k)
    return { x, y, round }
  }
  if (isPlanKey(k)) return { x: `${k}X`, y: `${k}Y`, z: `${k}Z`, round: `${k}Round` }
  return { x: `${k}:x`, y: `${k}:y`, z: `${k}:z`, round: `${k}:round` }
}

export interface Anchor {
  key: AnchorKey
  code: string
  name: string
}
const BODY_NAME: Record<BodyKey, [code: string, name: string]> = {
  windshieldFoot: ['R1', 'Windshield, bottom corner'], windshieldTop: ['R2', 'Windshield, top corner'], rearWindowTop: ['R3', 'Rear window, top corner'], rearWindowFoot: ['R4', 'Rear window, bottom corner'],
  shoulderFront: ['S1', 'Shoulder, front wheel'], shoulderMiddle: ['S2', 'Shoulder, door'], shoulderRear: ['S3', 'Shoulder, rear wheel'],
  tuckFront: ['T1', 'Lower tuck, nose'], tuckMiddle: ['T2', 'Lower tuck, door'], tuckRear: ['T3', 'Lower tuck, tail'],
}
const PLAN_NAME: Record<PlanKey, [code: string, name: string]> = { front: ['W1', 'Widest line, nose'], middle: ['W2', 'Widest line, door'], rear: ['W3', 'Widest line, tail'] }
const body = (letter: string): Anchor[] => BODY_KEYS.filter((k) => BODY_NAME[k][0].startsWith(letter)).map((key) => ({ key, code: BODY_NAME[key][0], name: BODY_NAME[key][1] }))

/** All of them, line by line. */
export const ANCHOR_LINES: { line: string; anchors: Anchor[] }[] = [
  { line: 'Center line', anchors: POINT_KEYS.map((key, i) => ({ key, code: String(i + 1), name: POINT_NAME[key] })) },
  { line: 'Roof edge', anchors: body('R') },
  { line: 'Shoulder', anchors: body('S') },
  { line: 'Widest line', anchors: PLAN_KEYS.map((key) => ({ key, code: PLAN_NAME[key][0], name: PLAN_NAME[key][1] })) },
  { line: 'Lower tuck', anchors: body('T') },
]
export const ANCHORS = Object.fromEntries(ANCHOR_LINES.flatMap((l) => l.anchors).map((a) => [a.key, a])) as Record<AnchorKey, Anchor>
