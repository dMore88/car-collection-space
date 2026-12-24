import { describe, expect, it } from 'vitest'
import { BODY_KEYS, CAR_LINES, CAR_SIZES, POINT_KEYS, isCar } from './car'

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

describe('isCar and the body points', () => {
  const body = all(BODY_KEYS, { x: 1, y: 0.8, z: 0.7, round: 5 })
  const withBody = (b: unknown) => ({ ...car(plan), body: b })
  it('accepts all ten', () => expect(isCar(withBody(body))).toBe(true))
  it.each([
    ['null', null],
    ['a missing point', { ...body, tuckRear: undefined }],
    ['no height', { ...body, shoulderFront: { x: 1, z: 0.7, round: 5 } }],
    ['no width', { ...body, shoulderFront: { x: 1, y: 0.8, z: 0, round: 5 } }],
    ['round out of range', { ...body, windshieldTop: { x: 1, y: 0.8, z: 0.7, round: 11 } }],
  ])('rejects %s', (_, bad) => expect(isCar(withBody(bad))).toBe(false))
  it('accepts a height on the top view points', () => expect(isCar(car({ ...plan, middle: { ...plan.middle, y: 0.6 } }))).toBe(true))
  it('rejects a height that is not a number', () => expect(isCar(car({ ...plan, middle: { ...plan.middle, y: '0.6' } }))).toBe(false))
})
