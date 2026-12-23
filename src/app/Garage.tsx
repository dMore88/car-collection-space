import { useApp } from './store'

// Home screen. Saved cars arrive in v1.0 (browser storage); for now, the empty state.
export function Garage() {
  const newCar = useApp((s) => s.newCar)
  return (
    <div className="mx-auto flex h-full max-w-5xl flex-col gap-6 overflow-y-auto px-8 py-10">
      <header className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Garage</h1>
          <p className="text-sm text-neutral-500">Your collection · 1:64</p>
        </div>
        <button onClick={newCar} className="rounded bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-700">
          New car
        </button>
      </header>

      <div className="grid grid-cols-3 gap-4">
        <button
          onClick={newCar}
          className="grid aspect-[8/5] place-items-center rounded border-2 border-dashed border-neutral-300 text-sm text-neutral-500 hover:border-neutral-500 hover:text-neutral-700"
        >
          Your garage is empty. Build your first car.
        </button>
        {[0, 1].map((i) => (
          <div key={i} className="aspect-[8/5] rounded border border-neutral-200 bg-neutral-50" aria-hidden />
        ))}
      </div>
    </div>
  )
}
