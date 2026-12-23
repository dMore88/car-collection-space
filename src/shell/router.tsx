import { createBrowserRouter } from 'react-router'
import { AppShell } from './AppShell'
import { NotFound } from './NotFound'

// Each route lazy-loads its page from the owning folder, so three.js
// only ships to the routes that use it.
export const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { path: '/', lazy: () => import('../app/AppPage').then((m) => ({ Component: m.AppPage })) },
      { path: '/lab/2d', lazy: () => import('../labs/lab2d/Lab2DPage').then((m) => ({ Component: m.Lab2DPage })) },
      { path: '/lab/3d', lazy: () => import('../labs/lab3d/Lab3DPage').then((m) => ({ Component: m.Lab3DPage })) },
      { path: '*', Component: NotFound },
    ],
  },
])
