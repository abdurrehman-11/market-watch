import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { Layout } from './components/Layout'
import { ErrorBoundary } from './components/ErrorBoundary'
import Dashboard from './pages/Dashboard'
import Businesses from './pages/Businesses'
import Competitors from './pages/Competitors'
import Changes from './pages/Changes'
import Settings from './pages/Settings'
import NotFound from './pages/NotFound'
import { ThemeProvider } from './context/ThemeProvider'

const router = createBrowserRouter([
  {
    element: <Layout />,
    errorElement: <ErrorBoundary />,
    children: [
      { path: '/', element: <Dashboard /> },
      { path: '/businesses', element: <Businesses /> },
      { path: '/competitors', element: <Competitors /> },
      { path: '/changes', element: <Changes /> },
      { path: '/settings', element: <Settings /> },
      { path: '*', element: <NotFound /> },
    ],
  },
])

export default function App() {
  return (
    <ThemeProvider>
      <RouterProvider router={router} fallbackElement={<div className="min-h-screen flex items-center justify-center">Loading...</div>} />
    </ThemeProvider>
  )
}