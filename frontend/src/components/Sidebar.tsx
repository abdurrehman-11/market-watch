import { Link, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  Building2,
  Users,
  Activity,
  Settings,
  ChevronLeft,
  ChevronRight,
  LogOut
} from 'lucide-react'
import { clsx } from 'clsx'

interface SidebarProps {
  isCollapsed?: boolean
  onToggle?: () => void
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
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  { name: 'Businesses', href: '/businesses', icon: Building2 },
  { name: 'Competitors', href: '/competitors', icon: Users },
  { name: 'Changes', href: '/changes', icon: Activity },
  { name: 'Settings', href: '/settings', icon: Settings },
]

export function Sidebar({ isCollapsed = false, onToggle, profileName = 'Market Watch User', profileEmail = 'admin@marketwatch.app', onLogout }: SidebarProps) {
  const location = useLocation()

  return (
    <aside
      className={clsx(
        'fixed inset-y-0 left-0 z-50 bg-slate-950 text-white transition-all duration-300 flex flex-col',
        isCollapsed ? 'w-20' : 'w-64'
      )}
      aria-label="Main navigation"
    >
      <div className="flex flex-col h-full">
        <div className={clsx('flex items-center justify-between h-16 px-4 border-b border-slate-800', isCollapsed && 'justify-center')}>
          <Link to="/" className={clsx('flex items-center gap-2 font-bold text-xl text-white transition-opacity', isCollapsed && 'opacity-0 w-0')}>
            <span className="text-purple-400">▣</span>
            <span>Market Watch</span>
          </Link>
          <button
            onClick={onToggle}
            className={clsx('text-slate-400 hover:text-white transition-colors p-1 rounded', isCollapsed && 'ml-auto')}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!isCollapsed}
          >
            {isCollapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
          </button>
        </div>

        <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto" role="navigation" aria-label="Main">
          <ul className="space-y-1" role="list">
            {navigation.map((item) => {
              const isActive = location.pathname === item.href
              return (
                <li key={item.name}>
                  <Link
                    to={item.href}
                    className={clsx(
                      'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200',
                      isActive
                        ? 'bg-purple-600/20 text-purple-300'
                        : 'text-slate-300 hover:bg-slate-800/50 hover:text-white',
                      isCollapsed && 'justify-center'
                    )}
                    aria-current={isActive ? 'page' : undefined}
                    title={isCollapsed ? item.name : undefined}
                  >
                    <item.icon size={20} className={clsx('flex-shrink-0', isActive && 'text-purple-300')} aria-hidden="true" />
                    <span className={clsx('truncate', isCollapsed && 'hidden')}>{item.name}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="border-t border-slate-800 p-3">
          {!isCollapsed && (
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
              title={isCollapsed ? 'Log out' : undefined}
              aria-label="Log out"
              className={clsx(
                'flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-slate-800/50 hover:text-white',
                isCollapsed && 'justify-center px-0'
              )}
            >
              <LogOut size={18} className="flex-shrink-0 text-purple-300" aria-hidden="true" />
              {!isCollapsed && <span>Log out</span>}
            </button>
          )}
        </div>
      </div>
    </aside>
  )
}