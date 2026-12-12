import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { Layout } from './components/Layout'
import Dashboard from './pages/Dashboard'
import Businesses from './pages/Businesses'
import Competitors from './pages/Competitors'
import Changes from './pages/Changes'

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Dashboard /> },
      { path: '/businesses', element: <Businesses /> },
      { path: '/competitors', element: <Competitors /> },
      { path: '/changes', element: <Changes /> },
    ],
  },
])

export default function App() {
  return <RouterProvider router={router} />
}