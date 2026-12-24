'use client'

import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { createClient } from '@/lib/client'
import type { LocationRiskSummaryRow } from '@/lib/types'

const HotspotMap = dynamic(
  () => import('@/components/hotspot-map').then((m) => m.HotspotMap),
  { ssr: false, loading: () => <div className="flex h-[460px] items-center justify-center rounded-xl border border-slate-200 bg-white text-sm text-slate-500">Loading OpenStreetMap…</div> }
)

export default function HotspotsPage() {
  const [summaries, setSummaries] = useState<LocationRiskSummaryRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const supabase = createClient()
    void (async () => {
      try {
        const { data, error: err } = await supabase
          .from('v_location_risk_summary')
          .select('*')
        if (err) setError(err.message)
        setSummaries((data as LocationRiskSummaryRow[]) ?? [])
      } catch {
        setError('Failed to load site summaries.')
      } finally {
        setLoading(false)
      }
    })()
  }, [])

  const mappedCount = summaries.filter((c) => c.latitude !== null && c.longitude !== null).length

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Geographic Site &amp; Hotspot Map</h1>
        <p className="text-sm text-slate-600">
          Powered by Leaflet + OpenStreetMap (ODbL attribution). Reads <code className="font-mono text-xs">v_location_risk_summary</code> — showing {mappedCount} geocoded camera site(s) from Supabase.
        </p>
      </div>
      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-800">{error}</div>}
      {loading ? (
        <div className="flex h-[460px] items-center justify-center rounded-xl border border-slate-200 bg-white text-sm text-slate-500">
          Loading site summaries…
        </div>
      ) : (
        <>
          <HotspotMap sites={summaries} />
          <div className="flex flex-wrap gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-red-600" /> REAL high-risk events recorded</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-teal-600" /> REAL events recorded</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-violet-600" /> SIMULATED / DEMO events only</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-slate-500" /> No events recorded yet</span>
          </div>
        </>
      )}
    </div>
  )
}
