import { useRouteError, isRouteErrorResponse } from 'react-router-dom'
import { AlertTriangle, Home, RotateCcw } from 'lucide-react'
import { Link } from 'react-router-dom'

export function ErrorBoundary() {
  const error = useRouteError()

  const is404 = isRouteErrorResponse(error) && error.status === 404
  const isNetworkError = isRouteErrorResponse(error) && error.status === 0

  if (is404) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center">
        <div className="max-w-md">
          <div className="text-9xl font-bold text-purple-100 mb-4">404</div>
          <h1 className="text-3xl font-bold text-slate-900 mb-3">Page Not Found</h1>
          <p className="text-slate-500 mb-8">
            Sorry, we couldn't find the page you're looking for. It might have been moved,
            doesn't exist, or you may have mistyped the URL.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              to="/dashboard"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-purple-600 text-white font-medium rounded-lg hover:bg-purple-700 transition-colors"
            >
              <Home size={20} />
              Go to Dashboard
            </Link>
            <button
              onClick={() => window.history.back()}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-slate-100 text-slate-700 font-medium rounded-lg hover:bg-slate-200 transition-colors"
            >
              <RotateCcw size={20} />
              Go Back
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (isNetworkError) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center">
        <div className="max-w-md">
          <AlertTriangle className="w-16 h-16 text-amber-500 mx-auto mb-4" />
          <h1 className="text-3xl font-bold text-slate-900 mb-3">Network Error</h1>
          <p className="text-slate-500 mb-8">
            Unable to connect to the server. Please check your internet connection and try again.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-purple-600 text-white font-medium rounded-lg hover:bg-purple-700 transition-colors"
          >
            <RotateCcw size={20} />
            Reload Page
          </button>
        </div>
      </div>
    )
  }

  console.error('Route error:', error)

  const errorMessage = error instanceof Error ? error.message : String(error)
  const errorStack = error instanceof Error ? error.stack : undefined

  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center">
      <div className="max-w-md">
        <AlertTriangle className="w-16 h-16 text-red-500 mx-auto mb-4" />
        <h1 className="text-3xl font-bold text-slate-900 mb-3">Something Went Wrong</h1>
        <p className="text-slate-500 mb-8">
          An unexpected error occurred. Our team has been notified. Please try again later.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            to="/dashboard"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-purple-600 text-white font-medium rounded-lg hover:bg-purple-700 transition-colors"
          >
            <Home size={20} />
            Go to Dashboard
          </Link>
          <button
            onClick={() => window.location.reload()}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-slate-100 text-slate-700 font-medium rounded-lg hover:bg-slate-200 transition-colors"
          >
            <RotateCcw size={20} />
            Reload Page
          </button>
        </div>
        {import.meta.env.DEV && (
          <details className="mt-8 text-left p-4 bg-slate-100 rounded-lg text-sm">
            <summary className="font-medium text-slate-700 cursor-pointer mb-2">Error Details (Development)</summary>
            <pre className="text-red-600 overflow-auto max-h-64">{errorMessage}</pre>
            {errorStack && (
              <pre className="text-slate-500 overflow-auto max-h-64 mt-2">{errorStack}</pre>
            )}
          </details>
        )}
      </div>
    </div>
  )
}