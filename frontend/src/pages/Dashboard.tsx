import { Navbar } from '../components/Navbar'

export default function Dashboard() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <h1 className="text-2xl font-bold text-gray-900">Market Watch</h1>
        <p className="mt-1 text-sm text-gray-600">
          AI-powered competitor intelligence for small businesses.
        </p>
      </div>
    </div>
  )
}
