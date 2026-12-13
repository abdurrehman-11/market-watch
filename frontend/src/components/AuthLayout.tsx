import type { ReactNode } from 'react'
import { Radar } from 'lucide-react'

export const authInputClass =
  'w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-11 pr-11 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-purple-400 focus:bg-white focus:ring-4 focus:ring-purple-500/10'

export const authInputErrorClass = 'border-rose-300 focus:border-rose-400 focus:ring-rose-500/10'

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-950 px-4 py-10">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(88,28,135,0.35),_transparent_55%),radial-gradient(ellipse_at_bottom_right,_rgba(30,64,175,0.30),_transparent_55%)]"
        aria-hidden="true"
      />
      <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-purple-600/25 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute -bottom-24 -right-16 h-80 w-80 rounded-full bg-blue-600/20 blur-3xl" aria-hidden="true" />

      <div className="relative w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-600 shadow-lg shadow-purple-600/30">
            <Radar className="h-6 w-6 text-white" aria-hidden="true" />
          </div>
          <p className="text-xl font-bold tracking-tight text-white">
            Market<span className="text-purple-400"> Watch</span>
          </p>
          <p className="mt-1.5 text-sm text-slate-400">Competitor intelligence for small businesses</p>
        </div>

        <div className="rounded-2xl bg-white p-8 shadow-2xl shadow-black/50 sm:p-10">{children}</div>
      </div>
    </div>
  )
}
