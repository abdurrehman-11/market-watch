import { Link } from 'react-router-dom'

export function Navbar() {
  return (
    <nav className="bg-white border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex">
            <div className="flex-shrink-0 flex items-center">
              <Link to="/" className="flex items-center gap-2 text-xl font-bold text-gray-900">
                <span>🏷️</span> Market Watch
              </Link>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/" className="px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-md">
              Dashboard
            </Link>
            <Link to="/businesses" className="px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-md">
              Businesses
            </Link>
            <Link to="/competitors" className="px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-md">
              Competitors
            </Link>
            <Link to="/changes" className="px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-md">
              Changes
            </Link>
          </div>
        </div>
      </div>
    </nav>
  )
}
