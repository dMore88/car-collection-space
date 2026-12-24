import { NavLink, Outlet } from 'react-router'

const labs = [
  { to: '/lab/2d', label: '2D' },
  { to: '/lab/3d', label: '3D' },
]

// Internal shell for /lab/*: reachable by URL only, never linked from the app.
export function LabShell() {
  return (
    <div className="flex h-full flex-col bg-neutral-100 text-neutral-900">
      {/* React hoists this into <head>; the host also sends X-Robots-Tag. */}
      <meta name="robots" content="noindex, nofollow" />
      <header className="flex items-center gap-4 border-b border-neutral-200 bg-white px-4 py-2">
        <span className="text-sm font-semibold">Car Collection Space</span>
        <span className="text-xs uppercase tracking-wide text-neutral-400">Lab</span>
        <nav className="flex gap-1 text-sm">
          {labs.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `rounded px-2 py-1 ${isActive ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:bg-neutral-100'}`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="relative min-h-0 flex-1">
        <Outlet />
      </main>
    </div>
  )
}
