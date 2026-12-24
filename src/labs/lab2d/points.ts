// The eleven side points on the page: their names and their three sliders.

import type { ControlKey } from './appLimits'
import type { PointKey } from './car'
import type { LinePart } from './coupe'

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
