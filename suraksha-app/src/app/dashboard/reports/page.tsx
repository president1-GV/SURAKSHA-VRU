'use client'

import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { createClient } from '@/lib/client'
import type { RiskEventRow } from '@/lib/types'
import { escapeCsvCell } from '@/lib/risk-math'

export default function ReportsPage() {
  const [events, setEvents] = useState<RiskEventRow[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const supabase = createClient()
    supabase
      .from('risk_events')
      .select('*')
      .order('event_timestamp', { ascending: false })
      .limit(500)
      .then(({ data, error: err }) => {
        if (err) setError(err.message)
        setEvents((data as RiskEventRow[]) ?? [])
      })
  }, [])

  const realEvents = events.filter((e) => e.processing_mode === 'REAL')
  const simEvents = events.filter((e) => e.processing_mode !== 'REAL')

  function exportCsv() {
    const header = [
      'id',
      'event_timestamp',
      'event_type',
      'risk_level',
      'risk_score',
      'ttc_seconds',
      'pet_seconds',
      'confidence',
      'calibration_status',
      'processing_mode',
      'review_status',
    ].join(',')
    const rows = events.map((ev) =>
      [
        ev.id,
        ev.event_timestamp,
        ev.event_type,
        ev.risk_level,
        ev.risk_score,
        ev.ttc_seconds,
        ev.pet_seconds,
        ev.confidence,
        ev.calibration_status,
        ev.processing_mode,
        ev.review_status,
      ]
        .map(escapeCsvCell)
        .join(',')
    )
    const csv = [header, ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `suraksha-vru-events-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Safety Reports &amp; Export</h1>
          <p className="text-sm text-slate-600">Separates REAL records from SIMULATED / DEMO records cleanly. CSV export neutralizes formula injection.</p>
        </div>
        <button
          onClick={exportCsv}
          disabled={events.length === 0}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          Export CSV ({events.length})
        </button>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-800">{error}</div>}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Total exported window</div>
          <div className="mt-2 text-3xl font-bold text-slate-900">{events.length}</div>
        </div>
        <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-5">
          <div className="text-xs font-medium text-teal-800">REAL events</div>
          <div className="mt-2 text-3xl font-bold text-teal-900">{realEvents.length}</div>
        </div>
        <div className="rounded-xl border border-violet-200 bg-violet-50/70 p-5">
          <div className="text-xs font-medium text-violet-800">SIMULATED / DEMO events</div>
          <div className="mt-2 text-3xl font-bold text-violet-900">{simEvents.length}</div>
        </div>
      </div>
    </div>
  )
}
