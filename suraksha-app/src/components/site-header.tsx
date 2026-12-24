import Link from 'next/link'
import { ShieldCheck } from 'lucide-react'

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-700 text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-bold tracking-tight text-slate-900">SURAKSHA-VRU</div>
            <div className="text-[11px] font-medium text-slate-500">India VRU Safety Platform</div>
          </div>
        </Link>
        <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
          <Link href="/technology" className="hover:text-teal-700 transition-colors">
            Technology
          </Link>
          <Link href="/research" className="hover:text-teal-700 transition-colors">
            Research & Data
          </Link>
          <Link href="/privacy" className="hover:text-teal-700 transition-colors">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-teal-700 transition-colors">
            Scope & Terms
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          <Link
            href="/auth/login"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
          >
            Sign in
          </Link>
          <Link
            href="/dashboard"
            className="rounded-lg bg-teal-700 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-teal-800 transition-colors"
          >
            Dashboard
          </Link>
        </div>
      </div>
    </header>
  )
}
