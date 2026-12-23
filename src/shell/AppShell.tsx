import { NavLink, Outlet } from 'react-router'

const links = [
  { to: '/', label: 'App' },
  { to: '/lab/2d', label: '2D Lab' },
  { to: '/lab/3d', label: '3D Lab' },
]

export function AppShell() {
  return (
    <div className="flex h-full flex-col bg-neutral-100 text-neutral-900">
      <header className="flex items-center gap-6 border-b border-neutral-200 bg-white px-4 py-2">
        <span className="text-sm font-semibold">Car Collection Space</span>
        <nav className="flex gap-1 text-sm">
          {links.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end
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
