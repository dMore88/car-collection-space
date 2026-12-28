// Top right corner of the drawing: one icon per list. An inspection shows nothing about the
// car until you run it; the measures are always there.

import { useState, type ReactNode } from 'react'
import { SCALE, mToScaleCm, mToUnits } from '../../core'
import type { CoupeCheck } from './coupe'
import { formatUnits } from './format'
import type { Inspection, Kind } from './useInspections'

type Panel = Kind | 'measures'

const TITLE: Record<Panel, string> = { signature: 'Car shape inspection', wheel: 'Car size inspection', measures: 'Measures' }
const ICON: Record<Panel, ReactNode> = {
  signature: (
    <>
      <path d="M2 15v-2.6c0-.6.4-1 1-1.2l3.6-.9C8.2 8.2 9.8 7 12.2 7c3 0 5.2 1.6 7 3.3l1.9.6c.6.2.9.6.9 1.2V15h-2M9 15h6M2 15h3" />
      <circle cx="7" cy="15" r="2" />
      <circle cx="17.5" cy="15" r="2" />
    </>
  ),
  wheel: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4.5" />
      <path d="M12 7.5V12M12 12l4.3 1.4M12 12l2.6 3.6M12 12l-2.6 3.6M12 12l-4.3-1.4" />
    </>
  ),
  measures: <path d="M2.5 8.5h19v7h-19zM6.5 8.5v3M10.2 8.5v4M13.8 8.5v3M17.5 8.5v4" />,
}
const statusOf = ({ rules, status }: Inspection) => {
  const broken = status === 'done' ? rules.filter((c) => !c.pass).length : 0
  return { broken, text: status === 'pending' ? 'Not inspected' : status === 'running' ? 'Checking…' : broken ? `${broken} broken` : 'All OK' }
}

function Rule({ rule, state, wasBroken }: { rule: CoupeCheck; state: 'waiting' | 'checking' | 'done'; wasBroken: boolean }) {
  if (state !== 'done')
    return (
      <li className={`-mx-2 flex gap-1.5 rounded px-2 py-0.5 ${state === 'checking' ? 'bg-blue-50 text-neutral-900' : 'text-neutral-500'}`}>
        <span aria-hidden="true" className="flex w-3 shrink-0 items-center justify-center">
          {state === 'checking' ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-blue-200 border-t-blue-600" /> : '·'}
        </span>
        <span className="flex-1">{rule.label}</span>
        {wasBroken && <span className="shrink-0">was broken</span>}
      </li>
    )
  return (
    <li className="py-0.5">
      <div className={`flex gap-1.5 ${rule.pass ? 'text-neutral-900' : 'font-semibold text-red-600'}`}>
        <span className={`w-3 shrink-0 ${rule.pass ? 'text-green-700' : ''}`}>
          <span aria-hidden="true">{rule.pass ? '✓' : '✗'}</span>
          <span className="sr-only">{rule.pass ? 'OK: ' : 'Broken: '}</span>
        </span>
        <span className="flex-1">{rule.label}</span>
        <span className="max-w-[45%] text-right tabular-nums">{rule.value}</span>
      </div>
      {!rule.pass && <p className="pl-[18px] text-neutral-600">{rule.why}</p>}
    </li>
  )
}

interface InspectionsProps {
  inspections: Record<Kind, Inspection>
  /** Left out while this car type has no rules yet: only the measures show. */
  onRun?: (kind: Kind) => void
  sizes: [label: string, meters: number][]
  /** What goes beside the icons. */
  children?: ReactNode
}

export function Inspections({ inspections, onRun, sizes, children }: InspectionsProps) {
  const [open, setOpen] = useState<Panel | null>(null)
  const current = open && open !== 'measures' ? inspections[open] : null
  const busy = Object.values(inspections).some((i) => i.status === 'running')
  const colorOf = (i: Inspection) => (i.status !== 'done' ? 'text-neutral-500' : statusOf(i).broken ? 'text-red-600' : 'text-green-700')

  return (
    <div
      className="absolute right-4 top-4 flex max-h-[calc(100%-2rem)] flex-col items-end gap-3 text-xs"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(null)
      }}
    >
      <div className="flex gap-2.5">
        {children}
        {(onRun ? (['signature', 'wheel', 'measures'] as const) : (['measures'] as const)).map((panel) => {
          const list = panel === 'measures' ? null : inspections[panel]
          const { broken, text } = list ? statusOf(list) : { broken: 0, text: '' }
          const red = broken > 0
          return (
            <button
              key={panel}
              type="button"
              title={TITLE[panel]}
              aria-label={list ? `${TITLE[panel]}: ${text}` : TITLE[panel]}
              aria-expanded={open === panel}
              onClick={() => setOpen(open === panel ? null : panel)}
              className={`relative flex h-10 w-10 items-center justify-center rounded-lg border ${red ? 'bg-red-50 text-red-600 hover:bg-red-100' : 'bg-white text-neutral-900 hover:bg-neutral-50'} ${open === panel ? 'border-neutral-900' : red ? 'border-red-600' : 'border-neutral-300'}`}
            >
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {ICON[panel]}
              </svg>
              {list && (
                <span aria-hidden="true" className={`absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full text-[11px] font-semibold leading-none text-white ${list.status !== 'done' ? 'bg-neutral-500' : red ? 'bg-red-600' : 'bg-green-700'}`}>
                  {list.status === 'pending' ? '?' : list.status === 'running' ? '…' : broken || '✓'}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {open && (
        <section aria-label={TITLE[open]} className="min-h-0 w-80 overflow-y-auto rounded-lg border border-neutral-300 bg-white px-4 py-3.5 shadow-lg">
          <h2 className="mb-2 flex justify-between font-semibold">
            {TITLE[open]}
            {current && (
              <span aria-live="polite" className={colorOf(current)}>
                {statusOf(current).text}
              </span>
            )}
          </h2>
          {!current ? (
            <table className="w-full tabular-nums">
              <thead>
                <tr className="text-right text-neutral-500">
                  <td />
                  <th scope="col" className="py-1 font-normal">Wheels</th>
                  <th scope="col" className="py-1 font-normal">Real</th>
                  <th scope="col" className="py-1 font-normal">1:{SCALE}</th>
                </tr>
              </thead>
              <tbody>
                {sizes.map(([label, m]) => (
                  <tr key={label} className="border-t border-neutral-100 text-right">
                    <th scope="row" className="py-1 text-left font-normal">{label}</th>
                    <td className="font-semibold">{formatUnits(mToUnits(m))}</td>
                    <td className="text-neutral-600">{m.toFixed(2)} m</td>
                    <td className="text-neutral-600">{mToScaleCm(m).toFixed(1)} cm</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <>
              <ul className="space-y-0.5">
                {current.rules.map((rule, i) => (
                  <Rule key={rule.label} rule={rule} state={i < current.painted ? 'done' : current.status === 'running' && i === current.painted ? 'checking' : 'waiting'} wasBroken={current.before.includes(rule.label)} />
                ))}
              </ul>
              <button type="button" aria-disabled={busy} onClick={() => !busy && onRun?.(open as Kind)} className="mt-3 w-full rounded bg-neutral-900 px-2 py-1.5 font-medium text-white hover:bg-neutral-700 aria-disabled:opacity-40">
                Run inspection
              </button>
            </>
          )}
        </section>
      )}
    </div>
  )
}
