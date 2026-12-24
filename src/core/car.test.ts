import { describe, expect, it } from 'vitest'
import { CAR_LINES, CAR_SIZES, POINT_KEYS, isCar } from './car'

const all = <T>(keys: readonly string[], value: T) => Object.fromEntries(keys.map((k) => [k, value]))
const car = (plan?: unknown) => ({
  schema: 2,
  archetype: 'coupe',
  points: all(POINT_KEYS, { x: 1, y: 1, round: 5 }),
  lines: all(CAR_LINES, 5),
  sizes: all(CAR_SIZES, 1),
  ...(plan === undefined ? {} : { plan }),
})
const plan = { front: { x: 0.094, z: 0.517, round: 2 }, middle: { x: 1.868, z: 0.74, round: 6 }, rear: { x: 3.979, z: 0.756, round: 7 } }

describe('isCar and the top view', () => {
  it('accepts a car with no top view yet', () => expect(isCar(car())).toBe(true))
  it('accepts a full top view', () => expect(isCar(car(plan))).toBe(true))
  it.each([
    ['null', null],
    ['a missing point', { front: plan.front, rear: plan.rear }],
    ['no width', { ...plan, middle: { ...plan.middle, z: 0 } }],
    ['a width that is not a number', { ...plan, front: { ...plan.front, z: NaN } }],
    ['round out of range', { ...plan, rear: { ...plan.rear, round: 11 } }],
  ])('rejects %s', (_, bad) => expect(isCar(car(bad))).toBe(false))
})
