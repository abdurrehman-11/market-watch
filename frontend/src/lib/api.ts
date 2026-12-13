export const API_BASE = import.meta.env.VITE_API_BASE ?? '/api'

export const AUTH_TOKEN_KEY = 'market_watch_access_token'
export const AUTH_TOKEN_CLEARED_EVENT = 'market-watch:token-cleared'

const PUBLIC_PATHS = ['/', '/landing', '/login', '/signup']
let unauthorizedRedirectInProgress = false

export function getAccessToken(): string | null {
  return localStorage.getItem(AUTH_TOKEN_KEY)
}

export function setAccessToken(token: string): void {
  localStorage.setItem(AUTH_TOKEN_KEY, token)
}

export function clearAccessToken(): void {
  localStorage.removeItem(AUTH_TOKEN_KEY)
  window.dispatchEvent(new Event(AUTH_TOKEN_CLEARED_EVENT))
}

function handleUnauthorized(path: string): void {
  // Login/signup failures are shown on those pages themselves; only an
  // expired/invalid session on a protected page triggers the redirect.
  const isCredentialAttempt = path.startsWith('/auth/login') || path.startsWith('/auth/signup')
  if (isCredentialAttempt) return

  clearAccessToken()

  // A failed session probe (/auth/me) only means the stored token is no
  // longer valid. AuthContext reacts by clearing the user, after which the
  // route guards render the public page or redirect to /login as
  // appropriate. Hard-navigating here would bounce visitors off public
  // pages (e.g. the landing page at / and /landing) whenever an expired
  // token happened to be stored.
  const isSessionProbe = path.startsWith('/auth/me')
  if (isSessionProbe) return

  const onPublicPage = PUBLIC_PATHS.includes(window.location.pathname)
  if (!onPublicPage && !unauthorizedRedirectInProgress) {
    unauthorizedRedirectInProgress = true
    window.location.assign('/login')
  }
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof Error)) return fallback
  if (error.message.includes('Failed to fetch')) {
    return 'Cannot reach the server. Check your connection (and that the backend is running), then try again.'
  }

  const jsonStart = error.message.indexOf('{')
  if (jsonStart === -1) return fallback

  try {
    const parsed = JSON.parse(error.message.slice(jsonStart)) as { detail?: unknown }
    if (typeof parsed.detail === 'string' && parsed.detail) {
      return parsed.detail
    }
    if (Array.isArray(parsed.detail) && parsed.detail.length > 0) {
      const messages = parsed.detail.map((item) => {
        const loc = (item as { loc?: unknown[] })?.loc
        const msg = (item as { msg?: string })?.msg
        const field = Array.isArray(loc) ? String(loc[loc.length - 1]) : null
        return field && msg ? `${field}: ${msg}` : msg ?? 'Invalid input'
      })
      return messages.join('. ')
    }
  } catch {
    return fallback
  }
  return fallback
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined),
  }
  const token = getAccessToken()
  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  })
  if (res.status === 401) {
    handleUnauthorized(path)
  }
  if (!res.ok) {
    throw new Error(`API ${res.status} ${await res.text()}`)
  }
  return res.json()
}

export interface Business {
  id: string
  name: string
  website: string | null
  industry: string | null
  location: string | null
  created_at: string
}

export interface BusinessCreate {
  name: string
  website?: string
  industry?: string
  location?: string
}

export interface Competitor {
  id: string
  business_id: string
  name: string
  website: string
  source: string
  discovered_at: string
  last_scanned_at: string | null
}

export interface CompetitorCreate {
  business_id: string
  name: string
  website: string
  source?: string
}

export interface Monitor {
  id: string
  business_id: string
  competitor_id: string | null
  url: string
  selector: string | null
  cron: string
  enabled: boolean
  last_checked_at: string | null
}

export interface MonitorCreate {
  business_id: string
  competitor_id?: string
  url: string
  selector?: string
  cron?: string
}

export interface Change {
  id: string
  monitor_id: string
  field: string
  old_value: string | null
  new_value: string | null
  diff: string
  detected_at: string
  ai_explained: boolean
}

export interface Insight {
  id: string
  business_id: string
  change_id: string | null
  title: string
  explanation: string
  category: string
  severity: 'low' | 'medium' | 'high'
  actionable: boolean
  confidence: number
  evidence_refs: Record<string, unknown> | null
  created_at: string
}

export interface InsightGenerate {
  business_id: string
  change_ids?: string[]
  generate_strategic?: boolean
}

export interface InsightGenerateResponse {
  insights_created: number
  insight_ids: string[]
}

export interface ScanRun {
  business_id: string
  monitor_ids?: string[]
}

export interface ScanRunResponse {
  id: string
  business_id: string
  status: 'pending' | 'running' | 'completed' | 'failed' | 'partial'
  competitors_scanned: number
  pages_scraped: number
  products_extracted: number
  changes_detected: number
  error_message: string | null
  started_at: string
  completed_at: string | null
}

export interface ScanResult {
  scans_run: number
  changes_detected: number
  changes: Change[]
}

export interface ProductSnapshot {
  id: string
  scan_run_id: string
  competitor_id: string
  product_name: string | null
  product_url: string | null
  price: string | null
  currency: string | null
  availability: string
  source_url: string
  collected_at: string
  is_demo_data: boolean
  extraction_method: string
}

export interface SearchRequest {
  query: string
  limit?: number
  include_domains?: string[]
  exclude_domains?: string[]
  fast_mode?: boolean
}

export interface SearchLink {
  url: string
  title: string | null
  description: string | null
  markdown_content: string | null
  html_content: string | null
}

export interface SearchResult {
  json_content: string | null
  json_hosted_url: string | null
  links: SearchLink[]
  size_exceeded: boolean
  credits_consumed: number
}

export interface SearchResponse {
  id: string
  object: string
  created: number
  metadata: Record<string, unknown>
  query: string
  credits_consumed: number
  result: SearchResult
  storage: Record<string, unknown> | null
}

export interface MapRequest {
  url: string
  search_query?: string
  top_n?: number
  include_subdomain?: boolean
  include_urls?: string[]
  exclude_urls?: string[]
  cursor?: string
}

export interface MapResponse {
  id: string
  urls_count: number
  urls: string[]
  cursor: string | null
  credits_consumed: number | null
  cost_usd: number | null
  storage: Record<string, unknown> | null
}

export interface ScrapeRequest {
  url_to_scrape: string
  formats?: string[]
  wait_before_scraping?: number
  remove_css_selectors?: string
  actions?: Record<string, unknown>[]
  country?: string
  transformer?: string
  remove_images?: boolean
  remove_class_names?: string[]
  parser_id?: string
  llm_extract_schema?: Record<string, unknown>
  links_on_page_query?: string
  include_links?: string[]
  exclude_links?: string[]
  screen_type?: string
  screenshot_full_page?: boolean
  storage_expires_in?: string
}

export interface ScrapeResult {
  html_content: string | null
  markdown_content: string | null
  text_content: string | null
  json_content: string | null
  screenshot_hosted_url: string | null
  html_hosted_url: string | null
  markdown_hosted_url: string | null
  text_hosted_url: string | null
  links_on_page: string[]
  page_metadata: {
    status_code: number | null
    title: string | null
  }
}

export interface ScrapeResponse {
  id: string
  object: string
  created: number
  metadata: Record<string, unknown>
  url_to_scrape: string | null
  result: ScrapeResult
  credits_consumed: number | null
  cost_usd: number | null
}

export interface ErrorResponse {
  error: string
  code: string
  status_code: number
}

export interface AuthUser {
  id: string
  name: string
  email: string
  created_at: string
}

export interface TokenResponse {
  access_token: string
  token_type: string
  user: AuthUser
}

export interface Profile {
  name: string | null
  website: string | null
  industry: string | null
  location: string | null
  created_at: string | null
}

export interface ProfileUpdate {
  name?: string
  website?: string
  industry?: string
  location?: string
}

export interface IntegrationStatus {
  name: string
  configured: boolean
  description: string
}

export interface IntegrationStatusResponse {
  integrations: IntegrationStatus[]
}

export interface ScanSettingsResponse {
  max_competitors_per_run: number
  max_pages_per_competitor: number
  default_cron: string
}

export interface ExportData {
  business: Record<string, unknown>
  competitors: Record<string, unknown>[]
  monitors: Record<string, unknown>[]
  scans: Record<string, unknown>[]
  snapshots: Record<string, unknown>[]
  changes: Record<string, unknown>[]
  insights: Record<string, unknown>[]
  exported_at: string
}

export interface NotificationPreferences {
  telegram_enabled: boolean
  notify_scan_complete: boolean
  notify_price_increase: boolean
  notify_price_decrease: boolean
  notify_availability_change: boolean
  notify_new_insight: boolean
}

export interface NotificationPreferencesUpdate {
  telegram_enabled?: boolean
  notify_scan_complete?: boolean
  notify_price_increase?: boolean
  notify_price_decrease?: boolean
  notify_availability_change?: boolean
  notify_new_insight?: boolean
}

export interface TelegramStatus {
  configured: boolean
  bot_token_set: boolean
  chat_id_set: boolean
}

export interface TelegramTestResponse {
  ok: boolean
  message_id: number | null
  error: string | null
}

export interface TelegramTestRequest {
  chat_id: string
  bot_token: string
  message?: string
}

export const api = {
  auth: {
    signup: (data: { name: string; email: string; password: string }) =>
      request<TokenResponse>('/auth/signup', { method: 'POST', body: JSON.stringify(data) }),
    login: (data: { email: string; password: string }) =>
      request<TokenResponse>('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
    me: () => request<AuthUser>('/auth/me'),
  },

  businesses: {
    list: () => request<Business[]>('/businesses'),
    create: (data: BusinessCreate) => request<Business>('/businesses', { method: 'POST', body: JSON.stringify(data) }),
  },
  competitors: {
    list: () => request<Competitor[]>('/competitors'),
    discover: (data: SearchRequest) => request<SearchResponse>('/competitors/discover', { method: 'POST', body: JSON.stringify(data) }),
    create: (data: CompetitorCreate) => request<Competitor>('/competitors', { method: 'POST', body: JSON.stringify(data) }),
  },
  monitors: {
    list: () => request<Monitor[]>('/monitors'),
    create: (data: MonitorCreate) => request<Monitor>('/monitors', { method: 'POST', body: JSON.stringify(data) }),
  },
  scans: {
    run: (data: ScanRun) => request<ScanResult>('/scans/run', { method: 'POST', body: JSON.stringify(data) }),
    listRuns: (businessId: string, limit?: number) => request<ScanRunResponse[]>(`/scans/runs?business_id=${businessId}${limit ? `&limit=${limit}` : ''}`),
  },
  changes: {
    list: () => request<Change[]>('/changes'),
  },
  insights: {
    list: () => request<Insight[]>('/insights'),
    get: (id: string) => request<Insight>(`/insights/${id}`),
    generate: (data: InsightGenerate) => request<InsightGenerateResponse>('/insights/generate', { method: 'POST', body: JSON.stringify(data) }),
  },
  snapshots: {
    list: () => request<ProductSnapshot[]>('/snapshots'),
  },
  olostep: {
    search: (data: SearchRequest) => request<SearchResponse>('/olostep/search', { method: 'POST', body: JSON.stringify(data) }),
    map: (data: MapRequest) => request<MapResponse>('/olostep/map', { method: 'POST', body: JSON.stringify(data) }),
    scrape: (data: ScrapeRequest) => request<ScrapeResponse>('/olostep/scrape', { method: 'POST', body: JSON.stringify(data) }),
  },
  settings: {
    getProfile: () => request<Profile>('/settings/profile'),
    updateProfile: (data: ProfileUpdate) => request<Profile>('/settings/profile', { method: 'PATCH', body: JSON.stringify(data) }),
    getIntegrations: () => request<IntegrationStatusResponse>('/settings/integrations'),
    getScanSettings: () => request<ScanSettingsResponse>('/settings/scan'),
    exportData: () => request<ExportData>('/settings/export'),
    getTelegramStatus: () => request<TelegramStatus>('/settings/telegram/status'),
    sendTestTelegram: () => request<TelegramTestResponse>('/settings/telegram/test', { method: 'POST' }),
    getNotificationPreferences: () => request<NotificationPreferences>('/settings/notifications'),
    updateNotificationPreferences: (data: NotificationPreferencesUpdate) => request<NotificationPreferences>('/settings/notifications', { method: 'PATCH', body: JSON.stringify(data) }),
  },
  telegram: {
    test: (data: TelegramTestRequest) => request<TelegramTestResponse>('/telegram/test', { method: 'POST', body: JSON.stringify(data) }),
    testConfigured: () => request<TelegramTestResponse>('/telegram/test-configured', { method: 'POST' }),
  },
}