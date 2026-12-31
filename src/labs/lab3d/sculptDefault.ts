import { COUPE_UNITS, coupeCar, coupeViews, paramsFromUnits, type CoupeViews } from '../lab2d'
import { buildSculpt, type Sculpt } from './sculpt'
import { buildShape } from './shape'

let cached: { sculpt: Sculpt; views: CoupeViews } | null = null
let cachedShape: { sculpt: Sculpt; views: CoupeViews } | null = null

/** The 2D Lab's default coupe, sculpted, and its drawing for the overlay. */
export function defaultSculpt() {
  if (!cached) {
    const params = paramsFromUnits(COUPE_UNITS)
    cached = { sculpt: buildSculpt(coupeCar(params)), views: coupeViews(params) }
  }
  return cached
}

/** The same coupe as the bare shape: creased body, wheel openings, no glass or details. */
export function defaultShape() {
  if (!cachedShape) {
    const params = paramsFromUnits(COUPE_UNITS)
    cachedShape = { sculpt: buildShape(coupeCar(params)), views: coupeViews(params) }
  }
  return cachedShape
}
