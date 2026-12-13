import { useContext, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bell,
  CheckCircle,
  ChevronDown,
  Globe,
  Menu,
  Moon,
  Radar,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  X,
} from 'lucide-react'
import { clsx } from 'clsx'
import { ThemeContext } from '@/context/ThemeContext'
import { useAuth } from '@/context/useAuth'

const features = [
  {
    icon: Search,
    title: 'Competitor discovery',
    description:
      'Search for competitors in your market, review the results, and add the businesses that actually compete with you to your watchlist.',
  },
  {
    icon: Globe,
    title: 'Public-page monitoring',
    description:
      'Map a competitor website, pick the pages that matter, and collect them with a scan. Every observation keeps its source URL and timestamp as a snapshot.',
  },
  {
    icon: Activity,
    title: 'Deterministic change detection',
    description:
      'Python compares snapshots and flags real price and availability changes. The AI explains verified changes — it never decides whether a change happened.',
  },
  {
    icon: Sparkles,
    title: 'Grounded AI insights',
    description:
      'Generate explanations and recommended actions tied to collected evidence. Prices and availability are never invented, and currencies are never mixed.',
  },
  {
    icon: BarChart3,
    title: 'Price trend charts',
    description:
      'Follow collected prices over time for each competitor and product in one dashboard chart, in light or dark theme.',
  },
  {
    icon: Bell,
    title: 'Telegram alerts',
    description:
      'Choose which events notify you — scan completions, price changes, availability changes, and new insights — via Telegram when the bot is configured on the server.',
  },
]

const steps = [
  {
    title: 'Create your account',
    description: 'Sign up once. Your businesses are scoped to your account and never shared with other users.',
  },
  {
    title: 'Add your business',
    description: 'Create a business profile with your website, industry, and location so scans have something to benchmark against.',
  },
  {
    title: 'Discover competitors and scan',
    description: 'Find competitors, add them, and run a scan to snapshot their public product pages.',
  },
  {
    title: 'Review changes and act',
    description: 'Changes are detected automatically. Read the grounded AI explanation, check the evidence, and decide your response.',
  },
]

const faqs = [
  {
    question: 'What does Market Watch actually monitor?',
    answer:
      'Public competitor pages: product names, prices with their currencies, and availability, stored as timestamped snapshots that keep the source URL. Nothing is collected behind a login — only publicly available pages.',
  },
  {
    question: 'How are changes detected?',
    answer:
      'Deterministically, in Python. Each new scan is compared against previous snapshots, so a price change is only reported when the collected values really differ. Missing availability is treated as unknown rather than out of stock, and different currencies are never compared as if they were equal.',
  },
  {
    question: 'Where do the AI insights come from?',
    answer:
      'Insights and recommendations are generated from verified change observations. The model explains what changed and drafts a suggested action; it does not invent observations, publish anything, contact businesses, or change prices on its own. You stay in control.',
  },
  {
    question: 'Do I need to add a business before scanning?',
    answer:
      'Yes. Scans and insights run against a business profile, so create your account, add your business, then discover and add competitors before your first scan.',
  },
  {
    question: 'Can I control notifications?',
    answer:
      'Yes. In Settings you can toggle Telegram notifications per event type — scan completed, price increase or decrease, availability change, and new insight. Telegram alerts work when a bot token and chat ID are configured on the server, and there is a test button in Settings to verify the connection.',
  },
  {
    question: 'Who can see my monitoring data?',
    answer:
      'Only you. Businesses, competitors, scans, snapshots, and insights are scoped to the account that owns them.',
  },
]

const anchorLinkClass =
  'flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'

function DashboardPreview() {
  return (
    <div aria-hidden="true" className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-2xl shadow-purple-600/10 dark:border-slate-700 dark:bg-slate-900">
      <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-950">
        <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
        <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
        <span className="h-2.5 w-2.5 rounded-full bg-green-400" />
        <span className="ml-2 truncate text-xs font-medium text-slate-500 dark:text-slate-400">Market Watch dashboard</span>
      </div>
      <div className="grid gap-3 p-4 sm:p-5 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950 lg:col-span-3">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Price trends</p>
            <span className="flex-shrink-0 rounded-full bg-purple-50 px-2 py-0.5 text-[11px] font-medium text-purple-700 dark:bg-purple-900/20 dark:text-purple-300">
              From scan snapshots
            </span>
          </div>
          <svg viewBox="0 0 300 110" className="h-28 w-full sm:h-32" role="presentation">
            {[24, 52, 80].map((y) => (
              <line key={y} x1="8" x2="292" y1={y} y2={y} stroke="currentColor" strokeOpacity="0.12" strokeDasharray="3 3" />
            ))}
            <polyline
              points="10,82 70,64 130,70 190,42 250,36 292,24"
              fill="none"
              stroke="#9333ea"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polyline
              points="10,90 70,80 130,84 190,66 250,60 292,50"
              fill="none"
              stroke="#3b82f6"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="292" cy="24" r="4" fill="#9333ea" />
            <circle cx="292" cy="50" r="4" fill="#3b82f6" />
          </svg>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-purple-600" /> Competitor A
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-blue-500" /> Competitor B
            </span>
          </div>
        </div>
        <div className="flex flex-col gap-3 lg:col-span-2">
          <div className="rounded-xl border border-purple-200 bg-purple-50 p-4 dark:border-purple-800 dark:bg-purple-950/40">
            <p className="flex items-center gap-2 text-sm font-semibold text-purple-900 dark:text-purple-200">
              <Sparkles className="h-4 w-4 flex-shrink-0" aria-hidden="true" /> Latest insight
            </p>
            <p className="mt-2 text-sm leading-relaxed text-purple-800 dark:text-purple-300">
              A monitored competitor changed a price. Open the evidence, then decide your response.
            </p>
            <span className="mt-3 inline-flex rounded-lg bg-purple-600 px-3 py-1.5 text-xs font-medium text-white">
              Review evidence
            </span>
          </div>
          <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-4 text-[12px] leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
            <ShieldCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-green-600 dark:text-green-400" aria-hidden="true" />
            <span>Deterministic detection · grounded explanations · source evidence kept</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function Landing() {
  const { isAuthenticated } = useAuth()
  const themeContext = useContext(ThemeContext)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false,
  )

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'))
    })
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])

  const toggleTheme = () => {
    if (themeContext) {
      themeContext.toggleTheme()
      return
    }
    const next = !document.documentElement.classList.contains('dark')
    document.documentElement.classList.toggle('dark', next)
    localStorage.setItem('theme', next ? 'dark' : 'light')
  }

  const primaryHref = isAuthenticated ? '/dashboard' : '/signup'
  const primaryLabel = isAuthenticated ? 'Go to dashboard' : 'Get started'

  return (
    <div className="min-h-screen overflow-x-clip bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/85 backdrop-blur dark:border-slate-800 dark:bg-slate-950/85">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex min-w-0 items-center gap-2.5" aria-label="Market Watch home">
            <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-purple-600 text-white shadow-lg shadow-purple-600/25">
              <Radar className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="truncate text-lg font-bold tracking-tight">
              Market<span className="text-purple-600 dark:text-purple-400"> Watch</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-2 md:flex" aria-label="Landing">
            <a href="#features" className={anchorLinkClass}>Features</a>
            <a href="#how-it-works" className={anchorLinkClass}>How it works</a>
            <a href="#faq" className={anchorLinkClass}>FAQ</a>
          </nav>

          <div className="flex flex-shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              {isDark ? <Sun className="h-5 w-5" aria-hidden="true" /> : <Moon className="h-5 w-5" aria-hidden="true" />}
            </button>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="hidden min-h-11 items-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-purple-700 sm:inline-flex"
              >
                Go to dashboard <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <div className="hidden items-center gap-2 sm:flex">
                <Link
                  to="/login"
                  className="inline-flex min-h-11 items-center rounded-lg px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Log in
                </Link>
                <Link
                  to="/signup"
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-purple-700"
                >
                  Get started <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            )}
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-expanded={mobileOpen}
              aria-controls="landing-mobile-menu"
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white md:hidden"
            >
              {mobileOpen ? <X className="h-6 w-6" aria-hidden="true" /> : <Menu className="h-6 w-6" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div id="landing-mobile-menu" className="border-t border-slate-200 dark:border-slate-800 md:hidden">
            <nav className="flex flex-col gap-1 p-4" aria-label="Landing mobile">
              <a href="#features" onClick={() => setMobileOpen(false)} className={anchorLinkClass}>Features</a>
              <a href="#how-it-works" onClick={() => setMobileOpen(false)} className={anchorLinkClass}>How it works</a>
              <a href="#faq" onClick={() => setMobileOpen(false)} className={anchorLinkClass}>FAQ</a>
              <div className="mt-2 flex flex-col gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                {isAuthenticated ? (
                  <Link
                    to="/dashboard"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-purple-700"
                  >
                    Go to dashboard <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/signup"
                      onClick={() => setMobileOpen(false)}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-purple-700"
                    >
                      Get started <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link
                      to="/login"
                      onClick={() => setMobileOpen(false)}
                      className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      Log in
                    </Link>
                  </>
                )}
              </div>
            </nav>
          </div>
        )}
      </header>

      <main>
        <section className="relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(147,51,234,0.14),_transparent_55%)] dark:bg-[radial-gradient(ellipse_at_top,_rgba(147,51,234,0.22),_transparent_55%)]"
          />
          <div className="relative mx-auto grid w-full max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-2 lg:px-8 lg:py-24">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-2 rounded-full border border-purple-200 bg-purple-50 px-3 py-1.5 text-xs font-semibold text-purple-700 dark:border-purple-800 dark:bg-purple-950/40 dark:text-purple-300">
                <Radar className="h-3.5 w-3.5" aria-hidden="true" /> Competitor intelligence for small businesses
              </p>
              <h1 className="mt-6 text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl lg:text-[3.4rem]">
                Know what your competitors change — before it costs you.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-400 sm:text-lg">
                Market Watch discovers competitors, scans their public pages, detects price and
                availability changes from collected snapshots, and explains what matters — so you
                can react with evidence instead of guesswork.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link
                  to={primaryHref}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-purple-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-purple-600/25 transition hover:bg-purple-700"
                >
                  {primaryLabel} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 px-6 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  See how it works
                </a>
              </div>
              <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-500 dark:text-slate-400">
                {['Public-page monitoring', 'Deterministic change detection', 'AI explanations grounded in collected data'].map((item) => (
                  <li key={item} className="flex items-center gap-1.5">
                    <CheckCircle className="h-4 w-4 flex-shrink-0 text-green-600 dark:text-green-400" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="min-w-0">
              <DashboardPreview />
              <p className="sr-only">
                Illustration of the Market Watch dashboard showing a price trend chart, the latest
                AI insight, and a note that detection is deterministic with source evidence kept.
              </p>
            </div>
          </div>
        </section>

        <section id="features" className="scroll-mt-20 bg-slate-50 py-16 dark:bg-slate-900/50 sm:py-20 lg:py-24">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Everything you need to watch your market</h2>
              <p className="mt-4 text-slate-600 dark:text-slate-400">
                One monitoring profile, from discovery to decision — built so every reported change
                traces back to a collected page.
              </p>
            </div>
            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((feature) => (
                <article
                  key={feature.title}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300">
                    <feature.icon className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{feature.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="how-it-works" className="scroll-mt-20 py-16 sm:py-20 lg:py-24">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">How it works</h2>
              <p className="mt-4 text-slate-600 dark:text-slate-400">
                From signup to your first detected change in four steps.
              </p>
            </div>
            <ol className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((step, index) => (
                <li key={step.title} className="min-w-0 rounded-2xl border border-slate-200 p-6 dark:border-slate-800">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-purple-600 text-sm font-bold text-white">
                    {index + 1}
                  </span>
                  <h3 className="mt-4 font-semibold">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{step.description}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="faq" className="scroll-mt-20 bg-slate-50 py-16 dark:bg-slate-900/50 sm:py-20 lg:py-24">
          <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-center text-3xl font-bold tracking-tight sm:text-4xl">Frequently asked questions</h2>
            <div className="mt-10 space-y-3">
              {faqs.map((faq, index) => {
                const open = openFaq === index
                return (
                  <div key={faq.question} className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
                    <h3>
                      <button
                        type="button"
                        onClick={() => setOpenFaq(open ? null : index)}
                        aria-expanded={open}
                        aria-controls={`faq-panel-${index}`}
                        className="flex min-h-12 w-full items-center justify-between gap-4 rounded-xl px-5 py-3 text-left font-medium"
                      >
                        <span>{faq.question}</span>
                        <ChevronDown
                          className={clsx('h-5 w-5 flex-shrink-0 text-slate-400 motion-safe:transition-transform', open && 'rotate-180')}
                          aria-hidden="true"
                        />
                      </button>
                    </h3>
                    {open && (
                      <p id={`faq-panel-${index}`} className="px-5 pb-5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                        {faq.answer}
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        <section className="py-16 sm:py-20 lg:py-24">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="rounded-3xl bg-gradient-to-r from-purple-700 to-indigo-700 px-5 py-12 text-center text-white sm:px-10 sm:py-16">
              <h2 className="mx-auto max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">Start watching your market</h2>
              <p className="mx-auto mt-4 max-w-xl text-purple-100">
                Add your business, discover competitors, and run your first scan to see detected
                changes with the evidence behind them.
              </p>
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap">
                <Link
                  to={primaryHref}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-purple-700 shadow-lg transition hover:bg-purple-50"
                >
                  {primaryLabel} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                {!isAuthenticated && (
                  <Link
                    to="/login"
                    className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/40 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                  >
                    Log in
                  </Link>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-10 sm:px-6 lg:flex-row lg:items-start lg:justify-between lg:px-8">
          <div className="min-w-0">
            <Link to="/" className="flex items-center gap-2.5" aria-label="Market Watch home">
              <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-purple-600 text-white">
                <Radar className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <span className="text-base font-bold tracking-tight">
                Market<span className="text-purple-600 dark:text-purple-400"> Watch</span>
              </span>
            </Link>
            <p className="mt-3 max-w-xs text-sm text-slate-500 dark:text-slate-400">
              Competitor intelligence for small businesses.
            </p>
          </div>
          <nav className="flex flex-wrap gap-x-2 gap-y-1" aria-label="Footer">
            <a href="#features" className={anchorLinkClass}>Features</a>
            <a href="#how-it-works" className={anchorLinkClass}>How it works</a>
            <a href="#faq" className={anchorLinkClass}>FAQ</a>
            {isAuthenticated ? (
              <Link to="/dashboard" className={anchorLinkClass}>Dashboard</Link>
            ) : (
              <>
                <Link to="/login" className={anchorLinkClass}>Log in</Link>
                <Link to="/signup" className={anchorLinkClass}>Sign up</Link>
              </>
            )}
          </nav>
        </div>
        <div className="border-t border-slate-200 dark:border-slate-800">
          <p className="mx-auto w-full max-w-7xl px-4 py-5 text-center text-xs text-slate-500 dark:text-slate-500 sm:px-6 sm:text-left lg:px-8">
            © {new Date().getFullYear()} Market Watch. Monitor public competitor pages and act on verified changes.
          </p>
        </div>
      </footer>
    </div>
  )
}
