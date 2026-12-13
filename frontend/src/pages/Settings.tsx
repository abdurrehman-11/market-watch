import { useState, useEffect } from 'react'
import { Shield, Zap, Palette, Database, Save, Download, CheckCircle, XCircle, Loader2, Eye, EyeOff, Info, Bell, Send } from 'lucide-react'
import { api, NotificationPreferences, NotificationPreferencesUpdate, TelegramStatus, TelegramTestResponse } from '@/lib/api'
import { clsx } from 'clsx'
import { useTheme } from '@/context/useTheme'

interface Profile {
  name: string | null
  website: string | null
  industry: string | null
  location: string | null
  created_at: string | null
}

interface IntegrationStatus {
  name: string
  configured: boolean
  description: string
}

interface ScanSettings {
  max_competitors_per_run: number
  max_pages_per_competitor: number
  default_cron: string
}

type Theme = 'light' | 'dark'

export default function Settings() {
  const { theme, setTheme } = useTheme()
  const [activeTab, setActiveTab] = useState<string>('profile')
  const [profile, setProfile] = useState<Profile>({ name: null, website: null, industry: null, location: null, created_at: null })
  const [integrations, setIntegrations] = useState<IntegrationStatus[]>([])
  const [scanSettings, setScanSettings] = useState<ScanSettings>({ max_competitors_per_run: 3, max_pages_per_competitor: 10, default_cron: '0 */6 * * *' })
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  
  // Notification preferences state
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPreferences>({
    telegram_enabled: false,
    notify_scan_complete: true,
    notify_price_increase: true,
    notify_price_decrease: true,
    notify_availability_change: true,
    notify_new_insight: true,
  })
  const [telegramStatus, setTelegramStatus] = useState<TelegramStatus>({ configured: false, bot_token_set: false, chat_id_set: false })
  const [testSending, setTestSending] = useState(false)

  // Load all settings on mount
  useEffect(() => {
    loadAllSettings()
  }, [])

  const loadAllSettings = async () => {
    setLoading(true)
    try {
      const [profileRes, integrationsRes, scanRes, notificationsRes, telegramStatusRes] = await Promise.all([
        api.settings.getProfile(),
        api.settings.getIntegrations(),
        api.settings.getScanSettings(),
        api.settings.getNotificationPreferences(),
        api.settings.getTelegramStatus(),
      ])
      setProfile(profileRes)
      setIntegrations(integrationsRes.integrations)
      setScanSettings(scanRes)
      setNotificationPrefs(notificationsRes)
      setTelegramStatus(telegramStatusRes)
    } catch (error) {
      setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Failed to load settings' })
    } finally {
      setLoading(false)
    }
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving('profile')
    setMessage(null)
    try {
      const formData = new FormData(e.currentTarget as HTMLFormElement)
      const data = {
        name: formData.get('name') as string || undefined,
        website: formData.get('website') as string || undefined,
        industry: formData.get('industry') as string || undefined,
        location: formData.get('location') as string || undefined,
      }
      const updated = await api.settings.updateProfile(data)
      setProfile(updated)
      setMessage({ type: 'success', text: 'Profile updated successfully' })
    } catch (error) {
      setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Failed to update profile' })
    } finally {
      setSaving(null)
    }
  }

  const handleThemeChange = (newTheme: Theme) => {
    setTheme(newTheme)
    localStorage.setItem('theme', newTheme)
    document.documentElement.classList.toggle('dark', newTheme === 'dark')
    setMessage({ type: 'success', text: `Switched to ${newTheme} theme` })
  }

  const handleExportData = async () => {
    setSaving('export')
    setMessage(null)
    try {
      const data = await api.settings.exportData()
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `market-watch-export-${new Date().toISOString().split('T')[0]}.json`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      setMessage({ type: 'success', text: 'Data exported successfully' })
    } catch (error) {
      setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Failed to export data' })
    } finally {
      setSaving(null)
    }
  }

  const handleSaveNotifications = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving('notifications')
    setMessage(null)
    try {
      const formData = new FormData(e.currentTarget as HTMLFormElement)
      const data: NotificationPreferencesUpdate = {
        telegram_enabled: formData.get('telegram_enabled') === 'on',
        notify_scan_complete: formData.get('notify_scan_complete') === 'on',
        notify_price_increase: formData.get('notify_price_increase') === 'on',
        notify_price_decrease: formData.get('notify_price_decrease') === 'on',
        notify_availability_change: formData.get('notify_availability_change') === 'on',
        notify_new_insight: formData.get('notify_new_insight') === 'on',
      }
      const updated = await api.settings.updateNotificationPreferences(data)
      setNotificationPrefs(updated)
      setMessage({ type: 'success', text: 'Notification preferences saved successfully' })
    } catch (error) {
      setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Failed to save notification preferences' })
    } finally {
      setSaving(null)
    }
  }

  const handleTestTelegram = async () => {
    setTestSending(true)
    setMessage(null)
    try {
      const result: TelegramTestResponse = await api.settings.sendTestTelegram()
      if (result.ok) {
        setMessage({ type: 'success', text: 'Test notification sent successfully!' })
      } else {
        setMessage({ type: 'error', text: result.error || 'Failed to send test notification' })
      }
    } catch (error) {
      setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Failed to send test notification' })
    } finally {
      setTestSending(false)
    }
  }

  const showToast = message ? (
    <div className={clsx(
      'fixed bottom-4 left-4 right-4 sm:left-auto z-50 animate-slide-in px-4 py-3 rounded-lg shadow-lg flex items-center gap-3 sm:max-w-sm',
      message.type === 'success' ? 'bg-green-600 text-white' : 'bg-red-600 text-white'
    )}>
      {message.type === 'success' ? <CheckCircle size={20} /> : <XCircle size={20} />}
      <span className="min-w-0">{message.text}</span>
      <button onClick={() => setMessage(null)} aria-label="Dismiss" className="ml-auto flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg text-white/80 hover:text-white hover:bg-white/10">✕</button>
    </div>
  ) : null

  if (loading) {
    return (
      <div className="px-4 py-6 sm:px-6 space-y-6">
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 text-purple-600 dark:text-purple-400 animate-spin" />
        </div>
      </div>
    )
  }

  return (
    <div className="px-4 py-6 sm:px-6 space-y-6">
      {showToast}
      
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Settings</h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1">Manage your account and application preferences</p>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Sidebar Navigation */}
        <aside className="lg:w-48 flex-shrink-0">
          <nav className="flex gap-1 overflow-x-auto pb-1 -mx-1 px-1 lg:mx-0 lg:px-0 lg:pb-0 lg:flex-col lg:overflow-visible" role="navigation" aria-label="Settings sections">
            {[
              { id: 'profile', label: 'Profile', icon: Shield },
              { id: 'integrations', label: 'Integrations', icon: Zap },
              { id: 'notifications', label: 'Notifications', icon: Bell },
              { id: 'appearance', label: 'Appearance', icon: Palette },
              { id: 'scan', label: 'Scan Settings', icon: Database },
              { id: 'privacy', label: 'Data & Privacy', icon: Shield },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={clsx(
                  'flex w-auto shrink-0 whitespace-nowrap lg:w-full items-center gap-3 px-4 py-3 rounded-lg text-left text-sm font-medium transition-all duration-200',
                  activeTab === tab.id
                    ? 'bg-purple-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white'
                )}
                role="tab"
                aria-selected={activeTab === tab.id}
              >
                <tab.icon size={20} className="flex-shrink-0" />
                <span>{tab.label}</span>
              </button>
            ))}
          </nav>
        </aside>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Profile Tab */}
          {activeTab === 'profile' && (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm p-4 sm:p-6">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-6">Profile</h2>
              <p className="text-slate-500 dark:text-slate-400 mb-6">Update your business profile information. This is used for identification in scans and reports.</p>
              
              <form onSubmit={handleSaveProfile} className="space-y-4 max-w-md">
                <div>
                  <label htmlFor="name" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Business Name</label>
                  <input
                    type="text"
                    id="name"
                    name="name"
                    defaultValue={profile.name || ''}
                    className="w-full px-3 py-2.5 border border-slate-300 dark:border-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                    placeholder="Enter business name"
                  />
                </div>
                <div>
                  <label htmlFor="website" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Website</label>
                  <input
                    type="url"
                    id="website"
                    name="website"
                    defaultValue={profile.website || ''}
                    className="w-full px-3 py-2.5 border border-slate-300 dark:border-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                    placeholder="https://example.com"
                  />
                </div>
                <div>
                  <label htmlFor="industry" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Industry</label>
                  <input
                    type="text"
                    id="industry"
                    name="industry"
                    defaultValue={profile.industry || ''}
                    className="w-full px-3 py-2.5 border border-slate-300 dark:border-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                    placeholder="e.g., E-commerce, SaaS, Retail"
                  />
                </div>
                <div>
                  <label htmlFor="location" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Location</label>
                  <input
                    type="text"
                    id="location"
                    name="location"
                    defaultValue={profile.location || ''}
                    className="w-full px-3 py-2.5 border border-slate-300 dark:border-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                    placeholder="e.g., San Francisco, CA"
                  />
                </div>
                <div className="pt-4">
                  <button
                    type="submit"
                    disabled={saving === 'profile'}
                    className={clsx(
                      'inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg font-medium transition-colors',
                      saving === 'profile' ? 'bg-slate-300 dark:bg-slate-700 text-slate-500 dark:text-slate-400 cursor-not-allowed' : 'bg-purple-600 text-white hover:bg-purple-700'
                    )}
                  >
                    {saving === 'profile' ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                    {saving === 'profile' ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>

              {profile.created_at && (
                <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-700 text-sm text-slate-500 dark:text-slate-400">
                  <p>Account created: {new Date(profile.created_at).toLocaleDateString()}</p>
                </div>
              )}
            </div>
          )}

          {/* Integrations Tab */}
          {activeTab === 'integrations' && (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm p-4 sm:p-6">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2">Integrations</h2>
              <p className="text-slate-500 dark:text-slate-400 mb-6">View the status of external service integrations. API keys are configured via environment variables on the server.</p>
              
              <div className="space-y-4">
                {integrations.map((integration) => (
                  <div key={integration.name} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between p-4 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-700">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className={clsx(
                        'w-10 h-10 rounded-lg flex items-center justify-center',
                        integration.configured ? 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                      )}>
                        {integration.configured ? <CheckCircle size={20} /> : <XCircle size={20} />}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-medium text-slate-900 dark:text-slate-100 break-words">{integration.name}</h3>
                        <p className="text-sm text-slate-500 dark:text-slate-400">{integration.description}</p>
                      </div>
                    </div>
                    <span className={clsx(
                      'self-start sm:self-center flex-shrink-0 whitespace-nowrap px-3 py-1 rounded-full text-xs font-medium',
                      integration.configured ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    )}>
                      {integration.configured ? 'Configured' : 'Not Configured'}
                    </span>
                  </div>
                ))}
              </div>

               <div className="mt-6 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg">
                 <h3 className="font-medium text-amber-800 dark:text-amber-200 mb-2">How to Configure</h3>
                 <p className="text-sm text-amber-700 dark:text-amber-300 mb-2">API keys must be set as environment variables on the backend server (Render):</p>
                 <ul className="text-sm text-amber-700 dark:text-amber-300 space-y-1 list-disc list-inside">
                   <li><code className="bg-amber-100 dark:bg-amber-900/40 px-1 rounded">OLOSTEP_API_KEY</code> - Required for competitor discovery and scraping</li>
                   <li><code className="bg-amber-100 dark:bg-amber-900/40 px-1 rounded">OPENAI_API_KEY</code> - Required for AI insights</li>
                   <li><code className="bg-amber-100 dark:bg-amber-900/40 px-1 rounded">TELEGRAM_BOT_TOKEN</code> + <code className="bg-amber-100 dark:bg-amber-900/40 px-1 rounded">TELEGRAM_CHAT_ID</code> - Required for notifications</li>
                 </ul>
               </div>
             </div>
           )}

           {/* Notifications Tab */}
           {activeTab === 'notifications' && (
             <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm p-4 sm:p-6">
               <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2">Notifications</h2>
               <p className="text-slate-500 dark:text-slate-400 mb-6">Configure when you receive Telegram notifications. Requires Telegram Bot Token and Chat ID to be configured on the server.</p>

               {/* Telegram Connection Status */}
               <div className="mb-6 p-4 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-700">
                 <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3 min-w-0">
                     <div className={clsx(
                       'w-10 h-10 rounded-lg flex items-center justify-center',
                       telegramStatus.configured ? 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                     )}>
                       {telegramStatus.configured ? <CheckCircle size={20} /> : <XCircle size={20} />}
                     </div>
                      <div className="min-w-0">
                        <h3 className="font-medium text-slate-900 dark:text-slate-100">Telegram Bot</h3>
                       <p className="text-sm text-slate-500 dark:text-slate-400">
                         {telegramStatus.configured 
                           ? 'Connected and ready to send notifications' 
                           : 'Not configured - set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID on the server'}
                       </p>
                     </div>
                   </div>
                   {telegramStatus.configured && (
                     <button
                       onClick={handleTestTelegram}
                       disabled={testSending || saving === 'notifications'}
                       className={clsx(
                         'inline-flex min-h-11 w-full sm:w-auto flex-shrink-0 justify-center items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors',
                         testSending ? 'bg-slate-300 dark:bg-slate-700 text-slate-500 dark:text-slate-400 cursor-not-allowed' : 'bg-purple-600 text-white hover:bg-purple-700'
                       )}
                     >
                       {testSending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                       {testSending ? 'Sending...' : 'Send Test Notification'}
                     </button>
                   )}
                 </div>
               </div>

               {/* Notification Preferences Form */}
               <form onSubmit={handleSaveNotifications} className="space-y-6 max-w-2xl">
                 <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-700">
                   <h3 className="font-medium text-slate-900 dark:text-slate-100 mb-4">Telegram Notifications</h3>
                   <label className="flex items-center justify-between gap-4 cursor-pointer">
                     <div>
                       <p className="font-medium text-slate-900 dark:text-slate-100">Enable Telegram Notifications</p>
                       <p className="text-sm text-slate-500 dark:text-slate-400">Master toggle for all Telegram notifications</p>
                     </div>
                     <input
                       type="checkbox"
                        name="telegram_enabled"
                        checked={notificationPrefs.telegram_enabled}
                        onChange={(e) => setNotificationPrefs((p) => ({ ...p, telegram_enabled: e.target.checked }))}
                       className="w-5 h-5 flex-shrink-0 text-purple-600 dark:text-purple-400 border-slate-300 dark:border-slate-600 rounded focus:ring-purple-500 focus:ring-2"
                     />
                   </label>
                 </div>

                 <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-700">
                   <h3 className="font-medium text-slate-900 dark:text-slate-100 mb-4">Scan Events</h3>
                   <div className="space-y-3">
                     <label className="flex items-center justify-between gap-4 cursor-pointer">
                       <div>
                         <p className="font-medium text-slate-900 dark:text-slate-100">Scan Completed</p>
                         <p className="text-sm text-slate-500 dark:text-slate-400">Notify when a competitor scan finishes</p>
                       </div>
                       <input
                         type="checkbox"
                          name="notify_scan_complete"
                          checked={notificationPrefs.notify_scan_complete}
                          onChange={(e) => setNotificationPrefs((p) => ({ ...p, notify_scan_complete: e.target.checked }))}
                         disabled={!notificationPrefs.telegram_enabled}
                         className="w-5 h-5 flex-shrink-0 text-purple-600 dark:text-purple-400 border-slate-300 dark:border-slate-600 rounded focus:ring-purple-500 focus:ring-2"
                       />
                     </label>
                   </div>
                 </div>

                 <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-700">
                   <h3 className="font-medium text-slate-900 dark:text-slate-100 mb-4">Price Changes</h3>
                   <div className="space-y-3">
                     <label className="flex items-center justify-between gap-4 cursor-pointer">
                       <div>
                         <p className="font-medium text-slate-900 dark:text-slate-100">Price Increase</p>
                         <p className="text-sm text-slate-500 dark:text-slate-400">Notify when a competitor raises a product price</p>
                       </div>
                       <input
                         type="checkbox"
                          name="notify_price_increase"
                          checked={notificationPrefs.notify_price_increase}
                          onChange={(e) => setNotificationPrefs((p) => ({ ...p, notify_price_increase: e.target.checked }))}
                         disabled={!notificationPrefs.telegram_enabled}
                         className="w-5 h-5 flex-shrink-0 text-purple-600 dark:text-purple-400 border-slate-300 dark:border-slate-600 rounded focus:ring-purple-500 focus:ring-2"
                       />
                     </label>
                     <label className="flex items-center justify-between gap-4 cursor-pointer">
                       <div>
                         <p className="font-medium text-slate-900 dark:text-slate-100">Price Decrease</p>
                         <p className="text-sm text-slate-500 dark:text-slate-400">Notify when a competitor lowers a product price</p>
                       </div>
                       <input
                         type="checkbox"
                          name="notify_price_decrease"
                          checked={notificationPrefs.notify_price_decrease}
                          onChange={(e) => setNotificationPrefs((p) => ({ ...p, notify_price_decrease: e.target.checked }))}
                         disabled={!notificationPrefs.telegram_enabled}
                         className="w-5 h-5 flex-shrink-0 text-purple-600 dark:text-purple-400 border-slate-300 dark:border-slate-600 rounded focus:ring-purple-500 focus:ring-2"
                       />
                     </label>
                   </div>
                 </div>

                 <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-700">
                   <h3 className="font-medium text-slate-900 dark:text-slate-100 mb-4">Availability Changes</h3>
                   <div className="space-y-3">
                     <label className="flex items-center justify-between gap-4 cursor-pointer">
                       <div>
                         <p className="font-medium text-slate-900 dark:text-slate-100">Availability Change</p>
                         <p className="text-sm text-slate-500 dark:text-slate-400">Notify when a product goes in/out of stock</p>
                       </div>
                       <input
                         type="checkbox"
                          name="notify_availability_change"
                          checked={notificationPrefs.notify_availability_change}
                          onChange={(e) => setNotificationPrefs((p) => ({ ...p, notify_availability_change: e.target.checked }))}
                         disabled={!notificationPrefs.telegram_enabled}
                         className="w-5 h-5 flex-shrink-0 text-purple-600 dark:text-purple-400 border-slate-300 dark:border-slate-600 rounded focus:ring-purple-500 focus:ring-2"
                       />
                     </label>
                   </div>
                 </div>

                 <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-700">
                   <h3 className="font-medium text-slate-900 dark:text-slate-100 mb-4">AI Insights</h3>
                   <div className="space-y-3">
                     <label className="flex items-center justify-between gap-4 cursor-pointer">
                       <div>
                         <p className="font-medium text-slate-900 dark:text-slate-100">New Insight Generated</p>
                         <p className="text-sm text-slate-500 dark:text-slate-400">Notify when AI generates a new strategic insight</p>
                       </div>
                       <input
                         type="checkbox"
                          name="notify_new_insight"
                          checked={notificationPrefs.notify_new_insight}
                          onChange={(e) => setNotificationPrefs((p) => ({ ...p, notify_new_insight: e.target.checked }))}
                         disabled={!notificationPrefs.telegram_enabled}
                         className="w-5 h-5 flex-shrink-0 text-purple-600 dark:text-purple-400 border-slate-300 dark:border-slate-600 rounded focus:ring-purple-500 focus:ring-2"
                       />
                     </label>
                   </div>
                 </div>

                  <div className="pt-4 flex flex-wrap items-center gap-4">
                   <button
                     type="submit"
                     disabled={saving === 'notifications' || !telegramStatus.configured}
                     className={clsx(
                       'inline-flex items-center gap-2 px-6 py-2.5 rounded-lg font-medium transition-colors',
                       saving === 'notifications' || !telegramStatus.configured 
                         ? 'bg-slate-300 dark:bg-slate-700 text-slate-500 dark:text-slate-400 cursor-not-allowed' 
                         : 'bg-purple-600 text-white hover:bg-purple-700'
                     )}
                   >
                     {saving === 'notifications' ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                     {saving === 'notifications' ? 'Saving...' : 'Save Changes'}
                   </button>
                   {!telegramStatus.configured && (
                     <span className="text-sm text-slate-500 dark:text-slate-400">Configure Telegram on the server to enable</span>
                   )}
                 </div>
               </form>
             </div>
           )}

           {/* Appearance Tab */}
          {activeTab === 'appearance' && (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm p-4 sm:p-6">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2">Appearance</h2>
              <p className="text-slate-500 dark:text-slate-400 mb-6">Customize the look and feel of Market Watch. Theme preference is saved in your browser.</p>
              
              <div className="grid gap-4 md:grid-cols-2 max-w-md">
                {['light', 'dark'].map((t) => (
                  <button
                    key={t}
                    onClick={() => handleThemeChange(t as Theme)}
                    className={clsx(
                      'p-6 rounded-xl border-2 transition-all duration-200 flex flex-col items-center gap-3',
                      theme === t
                        ? 'border-purple-500 bg-purple-50 dark:bg-purple-900/20'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-500'
                    )}
                  >
                    <div className={clsx(
                      'w-16 h-16 rounded-lg flex items-center justify-center',
                      t === 'light' ? 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700' : 'bg-slate-800 border border-slate-700'
                    )}>
                      {t === 'light' ? <Eye size={28} className="text-slate-600 dark:text-slate-400" /> : <EyeOff size={28} className="text-slate-400" />}
                    </div>
                    <span className={clsx('font-medium', theme === t ? 'text-purple-700 dark:text-purple-300' : 'text-slate-700 dark:text-slate-300')}>
                      {t.charAt(0).toUpperCase() + t.slice(1)} Mode
                    </span>
                    <span className={clsx('text-xs', theme === t ? 'text-purple-600 dark:text-purple-400' : 'text-slate-400')}>
                      {theme === t ? 'Active' : 'Click to enable'}
                    </span>
                  </button>
                ))}
              </div>

              <div className="mt-6 p-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-600 dark:text-slate-400">
                <p>Theme preference is stored in your browser's local storage and will persist across sessions.</p>
              </div>
            </div>
          )}

          {/* Scan Settings Tab */}
          {activeTab === 'scan' && (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm p-4 sm:p-6">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2">Scan Settings</h2>
              <p className="text-slate-500 dark:text-slate-400 mb-6">View current scan configuration limits. These are enforced by the backend and cannot be changed from the UI.</p>
              
              <div className="grid gap-4 md:grid-cols-3 max-w-2xl">
                <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-700 text-center">
                  <div className="text-3xl font-bold text-purple-600 dark:text-purple-400">{scanSettings.max_competitors_per_run}</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400 mt-1">Max Competitors per Run</div>
                </div>
                <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-700 text-center">
                  <div className="text-3xl font-bold text-purple-600 dark:text-purple-400">{scanSettings.max_pages_per_competitor}</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400 mt-1">Max Pages per Competitor</div>
                </div>
                <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-700 text-center">
                  <div className="text-sm font-mono font-bold text-purple-600 dark:text-purple-400">{scanSettings.default_cron}</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400 mt-1">Default Schedule (cron)</div>
                </div>
              </div>

              <div className="mt-6 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg">
                <h3 className="font-medium text-amber-800 dark:text-amber-200 mb-2">Limits Enforced</h3>
                <ul className="text-sm text-amber-700 dark:text-amber-300 space-y-1 list-disc list-inside">
                  <li>Maximum 3 competitors scanned per run</li>
                  <li>Maximum 10 pages scraped per run</li>
                  <li>Duplicate URLs are automatically deduplicated</li>
                  <li>Failed scrapes do not stop the entire scan</li>
                  <li>Different currencies are never compared</li>
                </ul>
                <p className="text-sm text-amber-700 dark:text-amber-300 mt-3">These limits are hardcoded in the backend for stability and API quota management.</p>
              </div>
            </div>
          )}

          {/* Data & Privacy Tab */}
          {activeTab === 'privacy' && (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm p-4 sm:p-6">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2">Data & Privacy</h2>
              <p className="text-slate-500 dark:text-slate-400 mb-6">Manage your data and export everything. Account deletion requires authentication and is not available in this single-user MVP.</p>
              
              <div className="space-y-6 max-w-2xl">
                <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-700">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <h3 className="font-medium text-slate-900 dark:text-slate-100">Export Data</h3>
                      <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Download all your business data as a JSON file including competitors, scans, snapshots, changes, and insights.</p>
                    </div>
                    <button
                      onClick={handleExportData}
                      disabled={saving === 'export'}
                      className={clsx(
                        'inline-flex min-h-11 w-full sm:w-auto flex-shrink-0 justify-center items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors',
                        saving === 'export' ? 'bg-slate-300 dark:bg-slate-700 text-slate-500 dark:text-slate-400 cursor-not-allowed' : 'bg-purple-600 text-white hover:bg-purple-700'
                      )}
                    >
                      {saving === 'export' ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
                      {saving === 'export' ? 'Exporting...' : 'Export Data'}
                    </button>
                  </div>
                </div>

                <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
                  <div className="flex items-center gap-3">
                    <Info className="w-6 h-6 text-amber-500 flex-shrink-0" />
                    <div>
                      <h3 className="font-medium text-amber-900">Account Deletion</h3>
                      <p className="text-sm text-amber-700 dark:text-amber-300">This is a single-user MVP without authentication. To delete business data, use the Business API directly with an explicit business ID. Account-wide deletion requires a proper authentication system.</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}