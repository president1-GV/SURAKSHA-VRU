'use client'

import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { createClient } from '@/lib/client'
import type { CameraRow } from '@/lib/types'

const HotspotMap = dynamic(
  () => import('@/components/hotspot-map').then((m) => m.HotspotMap),
  { ssr: false, loading: () => <div className="flex h-[460px] items-center justify-center rounded-xl border border-slate-200 bg-white text-sm text-slate-500">Loading OpenStreetMap…</div> }
)

export default function HotspotsPage() {
  const [cameras, setCameras] = useState<CameraRow[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const supabase = createClient()
    supabase
      .from('cameras')
      .select('*')
      .then(({ data, error: err }) => {
        if (err) setError(err.message)
        setCameras((data as CameraRow[]) ?? [])
      })
  }, [])

  const mappedCount = cameras.filter((c) => c.latitude !== null && c.longitude !== null).length

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Geographic Site &amp; Hotspot Map</h1>
        <p className="text-sm text-slate-600">
          Powered by Leaflet + OpenStreetMap (ODbL attribution). Showing {mappedCount} geocoded camera site(s) from Supabase.
        </p>
      </div>
      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-800">{error}</div>}
      <HotspotMap cameras={cameras} />
    </div>
  )
}
