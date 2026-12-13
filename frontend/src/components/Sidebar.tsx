import { Link, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  Building2,
  Users,
  Activity,
  Settings,
  ChevronLeft,
  ChevronRight,
  LogOut,
  X
} from 'lucide-react'
import { clsx } from 'clsx'

interface SidebarProps {
  /** Desktop icon-only collapse (lg and up). */
  isCollapsed?: boolean
  /** Mobile drawer visibility (below lg). */
  isMobileOpen?: boolean
  onToggle?: () => void
  /** Called when a nav link is selected (used to close the mobile drawer). */
  onNavigate?: () => void
  profileName?: string
  profileEmail?: string
  onLogout?: () => void
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'MW'
  return parts.slice(0, 2).map((part) => part[0]!.toUpperCase()).join('')
}

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Businesses', href: '/businesses', icon: Building2 },
  { name: 'Competitors', href: '/competitors', icon: Users },
  { name: 'Changes', href: '/changes', icon: Activity },
  { name: 'Settings', href: '/settings', icon: Settings },
]

export function Sidebar({ isCollapsed = false, isMobileOpen = false, onToggle, onNavigate, profileName = 'Market Watch User', profileEmail = 'admin@marketwatch.app', onLogout }: SidebarProps) {
  const location = useLocation()
  // Icon-only rendering applies to the collapsed desktop rail only; the
  // mobile drawer always shows labels when open.
  const effectiveCollapsed = isCollapsed && !isMobileOpen

  return (
    <aside
      id="app-sidebar"
      className={clsx(
        'fixed inset-y-0 left-0 z-50 bg-slate-950 text-white transition-transform duration-300 flex flex-col',
        isMobileOpen ? 'translate-x-0' : '-translate-x-full',
        'lg:translate-x-0',
        effectiveCollapsed ? 'lg:w-20' : 'lg:w-64',
        'w-64'
      )}
      aria-label="Main navigation"
    >
      <div className="flex flex-col h-full">
        <div className={clsx('flex items-center justify-between h-16 px-4 border-b border-slate-800', effectiveCollapsed && 'justify-center')}>
          <Link to="/dashboard" onClick={onNavigate} className={clsx('flex items-center gap-2 font-bold text-xl text-white transition-opacity min-w-0', effectiveCollapsed && 'opacity-0 w-0')}>
            <span className="text-purple-400">▣</span>
            <span className="truncate">Market Watch</span>
          </Link>
          <button
            onClick={onToggle}
            className="lg:hidden flex h-11 w-11 flex-shrink-0 items-center justify-center text-slate-300 hover:text-white transition-colors rounded-lg"
            aria-label="Close menu"
          >
            <X size={22} aria-hidden="true" />
          </button>
          <button
            onClick={onToggle}
            className={clsx('hidden lg:flex h-11 w-11 flex-shrink-0 items-center justify-center text-slate-400 hover:text-white transition-colors rounded-lg', effectiveCollapsed && 'ml-auto')}
            aria-label={effectiveCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!effectiveCollapsed}
          >
            {effectiveCollapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
          </button>
        </div>

        <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto" role="navigation" aria-label="Main">
          <ul className="space-y-1" role="list">
            {navigation.map((item) => {
              const isActive = location.pathname === item.href || (item.href === '/dashboard' && location.pathname === '/')
              return (
                <li key={item.name}>
                  <Link
                    to={item.href}
                    onClick={onNavigate}
                    className={clsx(
                      'flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium transition-all duration-200',
                      isActive
                        ? 'bg-purple-600/20 text-purple-300'
                        : 'text-slate-300 hover:bg-slate-800/50 hover:text-white',
                      effectiveCollapsed && 'justify-center'
                    )}
                    aria-current={isActive ? 'page' : undefined}
                    title={effectiveCollapsed ? item.name : undefined}
                  >
                    <item.icon size={20} className={clsx('flex-shrink-0', isActive && 'text-purple-300')} aria-hidden="true" />
                    <span className={clsx('truncate', effectiveCollapsed && 'hidden')}>{item.name}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="border-t border-slate-800 p-3">
          {!effectiveCollapsed && (
            <div className="flex items-center gap-3 px-3 py-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-purple-600/30 flex-shrink-0">
                <span className="text-purple-300 font-medium text-sm">{getInitials(profileName)}</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate">{profileName}</p>
                <p className="text-xs text-slate-400 truncate">{profileEmail}</p>
              </div>
            </div>
          )}
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              title={effectiveCollapsed ? 'Log out' : undefined}
              aria-label="Log out"
              className={clsx(
                'flex w-full items-center gap-2.5 rounded-lg px-3 py-3 text-sm font-medium text-slate-300 transition hover:bg-slate-800/50 hover:text-white',
                effectiveCollapsed && 'justify-center px-0'
              )}
            >
              <LogOut size={18} className="flex-shrink-0 text-purple-300" aria-hidden="true" />
              {!effectiveCollapsed && <span>Log out</span>}
            </button>
          )}
        </div>
      </div>
    </aside>
  )
}
