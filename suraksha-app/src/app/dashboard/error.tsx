'use client'

import { useEffect } from 'react'
import Link from 'next/link'

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('Dashboard error:', error.digest ?? error.message)
  }, [error])

  return (
    <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
      <h2 className="text-lg font-bold text-slate-900">Dashboard module failed to load</h2>
      <p className="mt-2 text-sm text-slate-600">
        Please retry or inspect System Health to verify database and authentication connectivity.
      </p>
      {error.digest && (
        <p className="mt-2 font-mono text-[11px] text-slate-400">Ref: {error.digest}</p>
      )}
      <div className="mt-5 flex justify-center gap-3">
        <button
          onClick={reset}
          className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
        >
          Retry
        </button>
        <Link
          href="/dashboard/health"
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          System Health
        </Link>
      </div>
    </div>
  )
}
