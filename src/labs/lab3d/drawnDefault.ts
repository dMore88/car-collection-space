import { unitsToM } from '../../core'
import { coupeViews, PRESETS, type CoupeViews } from '../lab2d'
import { buildDrawnCoupe, type DrawnCoupe } from './drawnCoupe'

/** Cabin width at default size, wheel units (2D Lab default; not exported there yet). */
const CABIN_WIDTH_UNITS = 1.9

let cached: { views: CoupeViews; loft: DrawnCoupe } | null = null

/** Piece 1: the drawn coupe at its default size only. */
export function defaultDrawnCoupe() {
  if (!cached) {
    const views = coupeViews({ ...PRESETS.coupe.params, cabinWidth: unitsToM(CABIN_WIDTH_UNITS) })
    cached = { views, loft: buildDrawnCoupe(views) }
  }
  return cached
}
