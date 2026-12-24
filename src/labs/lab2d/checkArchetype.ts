// Is this car still its archetype? Pure, no React. The 2D Lab and the 3D Lab can
// both ask, so a JSON edited by hand gets the same answer in both. Drafted here
// for src/core. Only the coupe has rules for now.

import { BOX_MAX_M, mToUnits } from '../../core'
import { PLAN_KEYS, isCar, type Car } from './car'
import { COUPE_RANGE, coupeChecks, coupeParams, drawCoupe } from './coupe'
import type { Check } from './model'
import { anchorsOutOfRange } from './plan'

const check = (label: string, pass: boolean, value = pass ? 'yes' : 'no'): Check => ({ kind: 'signature', label, pass, value })

/** Points can't cross: the outline goes forward to back, up to the roof and down again. */
function inOrder({ points: p, sizes: s }: Car): boolean {
  const rising = (...v: number[]) => v.every((x, i) => i === 0 || x > v[i - 1])
  const rearAxle = s.frontAxleX + s.wheelbase
  return (
    Math.abs(p.frontBumper.x) < 1e-4 && // x is measured from here
    rising(p.frontBumper.x, p.hoodFront.x, p.cowl.x, p.roofStart.x, p.roofEnd.x, p.deckStart.x, p.tailTop.x) &&
    rising(rearAxle, p.tailCut.x, p.rearBumper.x + 1e-4) &&
    p.tailTop.x <= p.rearBumper.x + 1e-4 &&
    p.frontChin.x >= 0 && p.frontChin.x < s.frontAxleX &&
    p.rearChin.x > rearAxle && p.rearChin.x <= p.rearBumper.x + 1e-4 &&
    rising(s.rideHeight - 1e-4, p.frontChin.y, p.frontBumper.y, p.hoodFront.y, p.cowl.y, p.roofStart.y, p.roofEnd.y) &&
    rising(s.rideHeight - 1e-4, p.rearChin.y, p.rearBumper.y, p.tailCut.y, p.tailTop.y, p.deckStart.y, p.roofEnd.y)
  )
}

/** Every check of the car's archetype. The car is fine when all of them pass. */
export function checkArchetype(car: unknown): Check[] {
  if (!isCar(car)) return [check('The car is complete', false)]
  const complete = check('The car is complete', true)
  if (car.archetype !== 'coupe') return [complete, check(`Rules for ${car.archetype}`, false, 'not ready yet')]
  const order = check('Points are in order', inOrder(car))
  if (!order.pass) return [complete, order]
  const { plan } = car
  if (!plan) return [complete, order, check('It has a top view', false)]
  const rearAxle = car.sizes.frontAxleX + car.sizes.wheelbase
  const anchors = check(
    'Top view points are in order',
    plan.front.x >= 0 && plan.front.x < car.sizes.frontAxleX && plan.middle.x > car.sizes.frontAxleX && plan.middle.x < rearAxle && plan.rear.x > rearAxle && plan.rear.x <= car.points.rearBumper.x + 1e-4,
  )
  const wide = PLAN_KEYS.filter((k) => plan[k].z > car.sizes.bodyWidth / 2 + 1e-4)
  const within = check('Top view points are inside the body width', wide.length === 0, wide.join(', ') || 'yes')
  if (!anchors.pass || !within.pass) return [complete, order, anchors, within]
  const strays = anchorsOutOfRange(car, plan)
  const reach = check('Top view points are in the coupe’s range', strays.length === 0, strays.join(', ') || 'yes')
  const outside = Object.entries(coupeParams(car)).filter(([k, v]) => {
    const { min, max } = COUPE_RANGE[k as keyof typeof COUPE_RANGE]
    return mToUnits(v) < min - 1e-3 || mToUnits(v) > max + 1e-3
  })
  const range = check('Sizes are in the coupe’s range', outside.length === 0, outside.map(([k]) => k).join(', ') || 'yes')
  const rules = coupeChecks(drawCoupe(car), BOX_MAX_M).map(({ kind, label, pass, value }) => ({ kind, label, pass, value }))
  return [complete, order, anchors, within, reach, range, ...rules]
}
