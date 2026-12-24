import { BOX_CM, mToScaleCm } from '../core'
import { Stage } from '../shell/Stage'
import { STEPS } from './flow'
import { canEnter, useApp } from './store'
import { StepPanel } from './steps'

// Creator layout: step bar on top, 3D stage in the middle, controls on the right.
export function Creator() {
  const step = useApp((s) => s.step)
  const isCollect = step === 'collect'
  return (
    <div className="flex h-full flex-col">
      <StepBar />
      <div className="flex min-h-0 flex-1">
        <section className="relative min-w-0 flex-1">
          <Stage />
          <SizeReadout />
          {isCollect && <CardPreview />}
        </section>
        <aside className="flex w-80 shrink-0 flex-col border-l border-neutral-200 bg-white">
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            <StepPanel />
          </div>
          <PanelFooter />
        </aside>
      </div>
    </div>
  )
}

function StepBar() {
  const { step, draft, goTo, openGarage } = useApp()
  return (
    <nav className="flex items-center gap-2 border-b border-neutral-200 bg-white px-4 py-2 text-sm">
      <button onClick={openGarage} className="mr-2 text-neutral-500 hover:text-neutral-900">
        ← Garage
      </button>
      <ol className="flex gap-1">
        {STEPS.map((s, i) => {
          const active = s.id === step
          const enabled = canEnter(s.id, draft)
          return (
            <li key={s.id}>
              <button
                onClick={() => goTo(s.id)}
                disabled={!enabled}
                aria-current={active ? 'step' : undefined}
                className={`rounded px-3 py-1 ${active ? 'bg-neutral-900 text-white' : enabled ? 'text-neutral-700 hover:bg-neutral-100' : 'text-neutral-300'}`}
              >
                {i + 1}. {s.label}
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

function PanelFooter() {
  const { step, draft, next, back } = useApp()
  const i = STEPS.findIndex((s) => s.id === step)
  const last = i === STEPS.length - 1
  const blocked = step === 'clay' && !draft.archetype
  return (
    <footer className="flex gap-2 border-t border-neutral-200 p-4">
      <button onClick={back} className="rounded border border-neutral-300 px-4 py-2 text-sm hover:bg-neutral-50">
        Back
      </button>
      <button
        onClick={next}
        disabled={blocked || last}
        className="flex-1 rounded bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:bg-neutral-300"
      >
        {last ? 'Save to garage · v1.0' : `Next: ${STEPS[i + 1].label}`}
      </button>
    </footer>
  )
}

// Car size at 1:64. Real meters come from the draft once Shape has data.
function SizeReadout({ lengthM, widthM }: { lengthM?: number; widthM?: number }) {
  const cm = (m?: number) => (m === undefined ? '—' : mToScaleCm(m).toFixed(1))
  return (
    <div className="pointer-events-none absolute bottom-4 left-4 rounded bg-white/90 px-3 py-2 text-xs text-neutral-600 shadow-sm">
      <div>
        {cm(lengthM)} × {cm(widthM)} cm at 1:64
      </div>
      <div className="text-neutral-400">
        Box {BOX_CM.length} × {BOX_CM.width} cm
      </div>
    </div>
  )
}

function CardPreview() {
  const { draft } = useApp()
  return (
    <div className="absolute top-4 right-4 w-64 rounded border border-neutral-300 bg-white p-4 shadow">
      <div className="text-xs text-neutral-400">No. 001</div>
      <div className="mt-8 aspect-[8/5] rounded bg-neutral-100" />
      <div className="mt-3 font-semibold">{draft.name || 'Unnamed'}</div>
      <div className="text-sm text-neutral-500">{draft.tagline || 'Tagline'}</div>
    </div>
  )
}
