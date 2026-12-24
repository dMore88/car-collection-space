// Is this car still its archetype? Pure, no React. The 2D Lab and the 3D Lab can
// both ask, so a JSON edited by hand gets the same answer in both. Drafted here
// for src/core. Only the coupe has rules for now.

import { BOX_MAX_M, mToUnits } from '../../core'
import { bodyOutOfRange } from './body'
import { PLAN_KEYS, isCar } from './car'
import { COUPE_RANGE, coupeChecks, coupeParams, crossedPoints, drawCoupe, outlinesOf } from './coupe'
import type { Check } from './model'
import { anchorsOutOfRange } from './plan'

const check = (label: string, pass: boolean, value = pass ? 'yes' : 'no'): Check => ({ kind: 'signature', label, pass, value })

/** Every check of the car's archetype. The car is fine when all of them pass. */
export function checkArchetype(car: unknown): Check[] {
  if (!isCar(car)) return [check('The car is complete', false)]
  const complete = check('The car is complete', true)
  if (car.archetype !== 'coupe') return [complete, check(`Rules for ${car.archetype}`, false, 'not ready yet')]
  const order = check('Points are in order', crossedPoints(car).length === 0)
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
  const far = bodyOutOfRange(car, outlinesOf(car))
  const skin = check('Body points are in the coupe’s range', far.length === 0, far.join(', ') || 'yes')
  const outside = Object.entries(coupeParams(car)).filter(([k, v]) => {
    const { min, max } = COUPE_RANGE[k as keyof typeof COUPE_RANGE]
    return mToUnits(v) < min - 1e-3 || mToUnits(v) > max + 1e-3
  })
  const range = check('Sizes are in the coupe’s range', outside.length === 0, outside.map(([k]) => k).join(', ') || 'yes')
  const rules = coupeChecks(drawCoupe(car), BOX_MAX_M).filter((c) => c.label !== order.label).map(({ kind, label, pass, value }) => ({ kind, label, pass, value }))
  return [complete, order, anchors, within, reach, skin, range, ...rules]
}
