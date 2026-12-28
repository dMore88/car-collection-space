import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { BOX_MAX_M } from '../../core'
import { COUPE_UNITS, buildCoupe, coupeChecks, paramsFromUnits } from './coupe'
import { Inspections } from './Inspections'
import { useInspections, type Inspection, type Kind } from './useInspections'

const broken = buildCoupe(paramsFromUnits(COUPE_UNITS), undefined, undefined, { 'tailTop:y': 4 })

it('a broken car says nothing until it is inspected', () => {
  expect(coupeChecks(broken, BOX_MAX_M).some((c) => !c.pass)).toBe(true)
  let seen!: ReturnType<typeof useInspections>
  const Probe = () => {
    seen = useInspections(broken, coupeChecks(broken, BOX_MAX_M))
    return null
  }
  renderToStaticMarkup(createElement(Probe))
  expect([seen.marks.size, seen.toFix]).toEqual([0, []])
  for (const i of Object.values(seen.inspections)) expect([i.status, i.painted, i.before]).toEqual(['pending', 0, []])
})

it('the badges: ? before, … while it runs, then the count or a check', () => {
  const rules = coupeChecks(broken, BOX_MAX_M)
  const of = (kind: Kind, status: Inspection['status']): Inspection => {
    const own = rules.filter((c) => c.kind === kind)
    return { rules: own, status, painted: status === 'done' ? own.length : 0, before: [] }
  }
  const labels = (status: Inspection['status']) => {
    const html = renderToStaticMarkup(createElement(Inspections, { inspections: { signature: of('signature', status), wheel: of('wheel', status) }, onRun: () => {}, sizes: [] }))
    return [...html.matchAll(/aria-label="([^"]+)"/g)].map((m) => m[1])
  }
  expect(labels('pending')).toEqual(['Car shape inspection: Not inspected', 'Car size inspection: Not inspected', 'Measures'])
  expect(labels('running')).toEqual(['Car shape inspection: Checking…', 'Car size inspection: Checking…', 'Measures'])
  expect(labels('done')).toEqual(['Car shape inspection: 1 broken', 'Car size inspection: All OK', 'Measures'])
})
