// The sliders of the page: every measure someone can change, and how far each one goes.

import { BODY_RANGE, type BodyControl } from './body'
import { COUPE_RANGE, LINE_MAX, POINT_RANGE, type CoupeParams, type LineKey, type PointControl } from './coupe'
import type { TopKey } from './plan'

export type ControlKey = keyof CoupeParams | LineKey | TopKey | PointControl | BodyControl

export const isSize = (k: ControlKey): k is keyof CoupeParams => k in COUPE_RANGE
export const isTop = (k: ControlKey): k is TopKey => /^(front|middle|rear)(Z|X|Round)$/.test(k)
export const isPoint = (k: ControlKey): k is PointControl => k in POINT_RANGE
export const isBody = (k: ControlKey): k is BodyControl => k in BODY_RANGE
export const isLine = (k: ControlKey): k is LineKey => !isSize(k) && !isTop(k) && !isPoint(k) && !isBody(k)
export const rangeOf = (k: ControlKey) => (isSize(k) ? COUPE_RANGE[k] : isPoint(k) ? POINT_RANGE[k] : isBody(k) ? BODY_RANGE[k] : { min: 0, max: LINE_MAX, step: 1 })
