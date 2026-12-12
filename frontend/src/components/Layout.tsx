import { useState, useEffect } from 'react'
import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { clsx } from 'clsx'
import { api } from '@/lib/api'

export function Layout() {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [profileName, setProfileName] = useState('Market Watch User')
  const [profileEmail, setProfileEmail] = useState('admin@marketwatch.app')
  const [profileLoaded, setProfileLoaded] = useState(false)

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setIsMobileMenuOpen(false)
      }
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const profile = await api.settings.getProfile()
        if (profile.name) {
          setProfileName(profile.name)
        }
        // Use a generic email since we don't have user accounts
        setProfileEmail('marketwatch.app')
      } catch (error) {
        console.warn('Failed to load profile:', error)
      } finally {
        setProfileLoaded(true)
      }
    }
    fetchProfile()
  }, [])

  const toggleSidebar = () => {
    if (window.innerWidth < 1024) {
      setIsMobileMenuOpen(!isMobileMenuOpen)
    } else {
      setIsSidebarCollapsed(!isSidebarCollapsed)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar
        isCollapsed={isSidebarCollapsed || isMobileMenuOpen}
        onToggle={toggleSidebar}
        profileName={profileLoaded ? profileName : 'Loading...'}
        profileEmail={profileLoaded ? profileEmail : ''}
      />
      
      <div
        className={clsx(
          'transition-all duration-300 min-h-screen',
          isSidebarCollapsed ? 'lg:pl-20' : 'lg:pl-64'
        )}
      >
        <header className="sticky top-0 z-40 bg-white border-b border-slate-200 lg:hidden">
          <div className="flex items-center justify-between h-16 px-4">
            <button
              onClick={toggleSidebar}
              className="text-slate-600 hover:text-slate-900 p-2 rounded-lg hover:bg-slate-100"
              aria-label="Open menu"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <h1 className="text-xl font-bold text-slate-900">Market Watch</h1>
            <div className="w-10" />
          </div>
        </header>

        <main className="lg:pt-0" role="main">
          <Outlet />
        </main>

        {isMobileMenuOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/50 lg:hidden"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-hidden="true"
          />
        )}
      </div>
    </div>
  )
}