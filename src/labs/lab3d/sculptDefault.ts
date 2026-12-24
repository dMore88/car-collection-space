import { COUPE_UNITS, coupeCar, coupeViews, paramsFromUnits, type CoupeViews } from '../lab2d'
import { buildSculpt, type Sculpt } from './sculpt'

let cached: { sculpt: Sculpt; views: CoupeViews } | null = null

/** The 2D Lab's default coupe, sculpted, and its drawing for the overlay. */
export function defaultSculpt() {
  if (!cached) {
    const params = paramsFromUnits(COUPE_UNITS)
    cached = { sculpt: buildSculpt(coupeCar(params)), views: coupeViews(params) }
  }
  return cached
}
