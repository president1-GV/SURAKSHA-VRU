import Link from 'next/link'
import { BrandLogo } from '@/components/brand-logo'

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <BrandLogo size={48} className="mx-auto" />
        <h1 className="mt-4 text-2xl font-bold text-slate-900">404 — Page not found</h1>
        <p className="mt-2 text-sm text-slate-600">
          The requested SURAKSHA-VRU route does not exist.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/"
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
          >
            Home
          </Link>
          <Link
            href="/dashboard"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Dashboard
          </Link>
        </div>
      </div>
    </div>
  )
}
