import { createBrowserRouter, redirect } from 'react-router'
import { AppShell } from './AppShell'
import { LabShell } from './LabShell'
import { NotFound } from './NotFound'

// Each route lazy-loads its page from the owning folder, so three.js
// only ships to the routes that use it.
export const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { path: '/', lazy: () => import('../app/AppPage').then((m) => ({ Component: m.AppPage })) },
      { path: '*', Component: NotFound },
    ],
  },
  {
    path: '/lab',
    element: <LabShell />,
    children: [
      { index: true, loader: () => redirect('/lab/2d') },
      { path: '2d', lazy: () => import('../labs/lab2d/Lab2DPage').then((m) => ({ Component: m.Lab2DPage })) },
      { path: '3d', lazy: () => import('../labs/lab3d/Lab3DPage').then((m) => ({ Component: m.Lab3DPage })) },
    ],
  },
])
