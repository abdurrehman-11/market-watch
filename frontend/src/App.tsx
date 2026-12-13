import type { ReactNode } from 'react'
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation } from 'react-router-dom'
import { Layout } from './components/Layout'
import { ErrorBoundary } from './components/ErrorBoundary'
import Dashboard from './pages/Dashboard'
import Businesses from './pages/Businesses'
import Competitors from './pages/Competitors'
import Changes from './pages/Changes'
import Settings from './pages/Settings'
import NotFound from './pages/NotFound'
import Login from './pages/Login'
import Signup from './pages/Signup'
import Landing from './pages/Landing'
import { ThemeProvider } from './context/ThemeProvider'
import { AuthProvider } from './context/AuthContext'
import { useAuth } from './context/useAuth'

function AuthSplash() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950">
      <div className="h-10 w-10 animate-spin rounded-full border-2 border-purple-500/30 border-t-purple-500" role="status" aria-label="Loading" />
    </div>
  )
}

function PublicRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isInitializing } = useAuth()

  if (isInitializing) return <AuthSplash />
  if (isAuthenticated) return <Navigate to="/dashboard" replace />
  return <>{children}</>
}

function ProtectedLayoutRoute() {
  const { isAuthenticated, isInitializing } = useAuth()
  const location = useLocation()

  if (isInitializing) return <AuthSplash />
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location }} />
  return <Outlet />
}

// `/` is the public landing page. Signed-in visitors are sent straight to
// the app at /dashboard so existing bookmarks to the home route keep
// landing on the dashboard.
function RootRoute() {
  const { isAuthenticated, isInitializing } = useAuth()

  if (isInitializing) return <AuthSplash />
  if (isAuthenticated) return <Navigate to="/dashboard" replace />
  return <Landing />
}

const router = createBrowserRouter([
  {
    path: '/',
    element: <RootRoute />,
    errorElement: <ErrorBoundary />,
  },
  {
    path: '/landing',
    element: <Landing />,
    errorElement: <ErrorBoundary />,
  },
  {
    path: '/login',
    element: (
      <PublicRoute>
        <Login />
      </PublicRoute>
    ),
  },
  {
    path: '/signup',
    element: (
      <PublicRoute>
        <Signup />
      </PublicRoute>
    ),
  },
  {
    element: <ProtectedLayoutRoute />,
    errorElement: <ErrorBoundary />,
    children: [
      {
        element: <Layout />,
        children: [
          { path: '/dashboard', element: <Dashboard /> },
          { path: '/businesses', element: <Businesses /> },
          { path: '/competitors', element: <Competitors /> },
          { path: '/changes', element: <Changes /> },
          { path: '/settings', element: <Settings /> },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
])

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <RouterProvider router={router} fallbackElement={<div className="min-h-screen flex items-center justify-center">Loading...</div>} />
      </AuthProvider>
    </ThemeProvider>
  )
}
