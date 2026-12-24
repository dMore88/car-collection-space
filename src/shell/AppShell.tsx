import { Outlet } from 'react-router'

// User-facing shell: app name only. No links to the labs from here.
export function AppShell() {
  return (
    <div className="flex h-full flex-col bg-neutral-100 text-neutral-900">
      <header className="flex items-center border-b border-neutral-200 bg-white px-4 py-2">
        <span className="text-sm font-semibold">Car Collection Space</span>
      </header>
      <main className="relative min-h-0 flex-1">
        <Outlet />
      </main>
    </div>
  )
}
