// The rules stay hidden until an inspection goes through them, one at a time. Its result
// is about the car it saw: change the car, and it needs a new inspection.

import { useEffect, useMemo, useState } from 'react'
import { BOX_MAX_M } from '../../core'
import { coupeChecks, type CoupeCheck, type CoupeGeometry, type Mark } from './coupe'

export type Kind = 'signature' | 'wheel'
export interface Inspection {
  rules: CoupeCheck[]
  status: 'pending' | 'running' | 'done'
  /** How many rules show their result: all of them once done. */
  painted: number
  /** Rules the last finished inspection found broken, by label. */
  before: string[]
}
/** Time each rule takes, ms: long enough to see its spinner go round. */
const TURN = 500

export function useInspections(g: CoupeGeometry) {
  const checks = useMemo(() => coupeChecks(g, BOX_MAX_M), [g])
  const [run, setRun] = useState<{ g: CoupeGeometry; kind: Kind; turn: number } | null>(null)
  const [done, setDone] = useState<Partial<Record<Kind, { g: CoupeGeometry; broken: string[] }>>>({})
  const running = run?.g === g ? run : null // a change to the car stops the inspection

  useEffect(() => {
    if (!running) return
    const { kind, turn } = running
    const rules = checks.filter((c) => c.kind === kind)
    const id = setTimeout(() => {
      if (turn < rules.length) return setRun({ g, kind, turn: turn + 1 })
      setDone((d) => ({ ...d, [kind]: { g, broken: rules.filter((c) => !c.pass).map((c) => c.label) } }))
      setRun(null)
    }, turn < rules.length && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? TURN : 0)
    return () => clearTimeout(id)
  }, [running, checks, g])

  const inspection = (kind: Kind): Inspection => {
    const rules = checks.filter((c) => c.kind === kind)
    const status = running?.kind === kind ? 'running' : done[kind]?.g === g ? 'done' : 'pending'
    return { rules, status, painted: status === 'running' ? running!.turn : status === 'done' ? rules.length : 0, before: done[kind]?.broken ?? [] }
  }
  const all: Record<Kind, Inspection> = { signature: inspection('signature'), wheel: inspection('wheel') }
  const found = Object.values(all).flatMap((i) => i.rules.slice(0, i.painted)).filter((c) => !c.pass)
  const marks: ReadonlySet<Mark> = new Set(found.flatMap((c) => c.marks))

  return {
    inspections: all,
    /** Parts to paint red on the drawing: only what an inspection of this car has found. */
    marks,
    /** Rules to help fix on the sliders. None while an inspection runs. */
    toFix: running ? [] : [...all.signature.before, ...all.wheel.before],
    start: (kind: Kind) => setRun({ g, kind, turn: 0 }),
    clear: () => {
      setRun(null)
      setDone({})
    },
  }
}
