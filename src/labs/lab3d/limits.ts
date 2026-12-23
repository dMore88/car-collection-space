import type { LimitParam, LimitsFile, LimitRange } from '../../core'
import { BOX_MAX_M, SCALE } from '../../core'
import type { ParamKey, Params } from './params'
import { PARAM_KEYS } from './params'

/** Overall size in real meters. Wheels stick out when an overhang is shorter than the wheel radius. */
export function overallSize(p: Params) {
  const r = p.wheelDiameter / 2
  const length = Math.max(p.frontOverhang, r) + p.wheelbase + Math.max(p.rearOverhang, r)
  return { length, width: p.width, height: p.roofHeight }
}

export function carFitsBox(p: Params) {
  const s = overallSize(p)
  return { length: s.length <= BOX_MAX_M.length, width: s.width <= BOX_MAX_M.width }
}

/** Things that break the stand-in, shown in the panel. Not limits: the Lab is free. */
export function warnings(p: Params): string[] {
  const out: string[] = []
  const r = p.wheelDiameter / 2
  const archTop = r + r * 1.05
  if (archTop > p.beltHeight - 0.03) out.push('Wheel arch cuts through the beltline')
  if (p.frontOverhang < r || p.rearOverhang < r) out.push('Wheels stick out past the bumper')
  if (p.beltHeight <= p.rideHeight + 0.15) out.push('Body side too thin')
  if (p.roofHeight <= p.beltHeight + 0.15) out.push('Cabin too low')
  if (p.cowl >= p.wheelbase + p.rearOverhang - 0.3) out.push('Cowl behind the tail')
  if (p.wheelDiameter * 0.33 * 2 > p.width - 0.2) out.push('Wheels wider than the body')
  return out
}

const LENGTH_KEYS: ParamKey[] = ['frontOverhang', 'wheelbase', 'rearOverhang']

/**
 * Build limits.json from the captured ranges, clamped so the worst case still
 * fits the 8 × 5 cm box at 1:64. Length parts give up range in proportion to
 * how much range they have above their minimum.
 */
export function buildLimits(limits: Record<ParamKey, LimitRange>): LimitsFile {
  const params = Object.fromEntries(PARAM_KEYS.map((k) => [k, { ...limits[k] }])) as Record<ParamKey, LimitRange>
  const clamped = new Set<LimitParam>()

  // Wheels can define the ends when overhangs are short.
  const rMax = params.wheelDiameter.max / 2
  const end = (k: ParamKey, edge: 'min' | 'max') => (k === 'wheelbase' ? params[k][edge] : Math.max(params[k][edge], rMax))

  const sumMax = LENGTH_KEYS.reduce((a, k) => a + end(k, 'max'), 0)
  let excess = sumMax - BOX_MAX_M.length
  if (excess > 1e-6) {
    const slack = LENGTH_KEYS.map((k) => Math.max(0, params[k].max - params[k].min))
    const totalSlack = slack.reduce((a, b) => a + b, 0)
    LENGTH_KEYS.forEach((k, i) => {
      if (totalSlack <= 0) return
      const cut = Math.min(slack[i], (excess * slack[i]) / totalSlack)
      if (cut > 0) {
        params[k].max -= cut
        clamped.add(k)
      }
    })
    excess = LENGTH_KEYS.reduce((a, k) => a + end(k, 'max'), 0) - BOX_MAX_M.length
    // Mins alone don't fit: scale everything down to the box.
    if (excess > 1e-6) {
      const f = BOX_MAX_M.length / LENGTH_KEYS.reduce((a, k) => a + end(k, 'max'), 0)
      LENGTH_KEYS.forEach((k) => {
        params[k].min *= f
        params[k].max *= f
        clamped.add(k)
      })
    }
  }

  if (params.width.max > BOX_MAX_M.width) {
    params.width.max = BOX_MAX_M.width
    params.width.min = Math.min(params.width.min, params.width.max)
    clamped.add('width')
  }

  for (const k of PARAM_KEYS) {
    const r = params[k]
    r.default = Math.min(Math.max(r.default, r.min), r.max)
    r.min = round(r.min)
    r.max = round(r.max)
    r.default = round(r.default)
  }

  return {
    schema: 1,
    archetype: 'coupe',
    scale: SCALE,
    box: { lengthM: BOX_MAX_M.length, widthM: BOX_MAX_M.width },
    params,
    clamped: [...clamped],
  }
}

const round = (v: number) => Math.round(v * 1000) / 1000
