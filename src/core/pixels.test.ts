import { describe, expect, it } from 'vitest'
import { UNIT_M } from './measures'
import { BOX_PX, WHEEL_PX, fitsBoxPx, mToPx, pxToM } from './pixels'

describe('pixels', () => {
  it('has a box of 8 × 6 × 4 wheels', () => {
    expect([BOX_PX.length, BOX_PX.width, BOX_PX.height].map((v) => v / WHEEL_PX)).toEqual([8, 6, 4])
  })
  it('checks all three sizes of a car, and its limits are allowed', () => {
    expect(fitsBoxPx({ ...BOX_PX })).toBe(true)
    for (const side of ['length', 'width', 'height'] as const) expect(fitsBoxPx({ ...BOX_PX, [side]: BOX_PX[side] + 1 })).toBe(false)
  })
  it('brings old meters over and back', () => {
    expect(mToPx(UNIT_M)).toBe(100)
    expect(pxToM(mToPx(4.158))).toBeCloseTo(4.158, 9)
  })
})
