import { createBrowserRouter, Navigate } from 'react-router-dom'
import useAuthStore from './store/authStore'

import LandingPage   from './pages/LandingPage'
import LoginPage     from './pages/LoginPage'
import RegisterPage  from './pages/RegisterPage'
import DashboardPage from './pages/DashboardPage'
import BuilderPage   from './pages/BuilderPage'
import AppLayout     from './components/layout/AppLayout'
import BotLayout     from './components/layout/BotLayout'

function RequireAuth({ children }) {
  const token = useAuthStore(s => s.token)
  if (!token) return <Navigate to="/login" replace />
  return children
}

function RequireGuest({ children }) {
  const token = useAuthStore(s => s.token)
  if (token) return <Navigate to="/dashboard" replace />
  return children
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: <LandingPage />,
  },
  {
    path: '/login',
    element: <RequireGuest><LoginPage /></RequireGuest>,
  },
  {
    path: '/register',
    element: <RequireGuest><RegisterPage /></RequireGuest>,
  },
  {
    path: '/',
    element: <RequireAuth><AppLayout /></RequireAuth>,
    children: [
      { path: 'dashboard', element: <DashboardPage /> },
    ],
  },
  {
    path: '/bots/:id',
    element: <RequireAuth><BotLayout /></RequireAuth>,
    children: [
      { index: true,       element: <Navigate to="builder" replace /> },
      { path: 'builder',   element: <BuilderPage /> },
      { path: 'leads',     element: <Navigate to="../builder?panel=leads" relative="path" replace /> },
      { path: 'connect',   element: <Navigate to="../builder?panel=connect" relative="path" replace /> },
      { path: 'settings',  element: <Navigate to="../builder?panel=settings" relative="path" replace /> },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
])
