'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/client'
import type { AlertRow, CameraRow, RiskEventRow } from '@/lib/types'

export default function AnalyticsPage() {
  const [events, setEvents] = useState<RiskEventRow[]>([])
  const [cameras, setCameras] = useState<CameraRow[]>([])
  const [alerts, setAlerts] = useState<AlertRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const supabase = createClient()
    Promise.all([
      supabase.from('risk_events').select('*').limit(1000),
      supabase.from('cameras').select('*'),
      supabase.from('alerts').select('*').limit(1000),
    ])
      .then(([evRes, camRes, alRes]) => {
        if (evRes.error || camRes.error || alRes.error) {
          setError(evRes.error?.message || camRes.error?.message || alRes.error?.message || 'Query error')
        }
        setEvents((evRes.data as RiskEventRow[]) ?? [])
        setCameras((camRes.data as CameraRow[]) ?? [])
        setAlerts((alRes.data as AlertRow[]) ?? [])
      })
      .finally(() => setLoading(false))
  }, [])

  const riskCounts = {
    HIGH: events.filter((e) => e.risk_level === 'HIGH').length,
    MEDIUM: events.filter((e) => e.risk_level === 'MEDIUM').length,
    LOW: events.filter((e) => e.risk_level === 'LOW').length,
    UNKNOWN: events.filter((e) => e.risk_level === 'UNKNOWN').length,
  }
  const realCount = events.filter((e) => e.processing_mode === 'REAL').length
  const simCount = events.filter((e) => e.processing_mode !== 'REAL').length
  const alertAck = alerts.filter((a) => a.delivery_status === 'ACKNOWLEDGED').length
  const alertFailed = alerts.filter((a) => a.delivery_status === 'FAILED').length
  const totalEvents = events.length || 1

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Safety Analytics</h1>
        <p className="text-sm text-slate-600">Computed exclusively from real Supabase records. Zero placeholder statistics.</p>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-800">{error}</div>}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Computing distributions from Supabase…
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-sm font-semibold text-slate-900">Risk-State Distribution ({events.length} events)</h2>
            <div className="mt-4 space-y-3 text-xs">
              {(
                [
                  ['HIGH (HIGH RISK)', riskCounts.HIGH, 'bg-red-600'],
                  ['MEDIUM (CAUTION)', riskCounts.MEDIUM, 'bg-amber-500'],
                  ['LOW (NORMAL)', riskCounts.LOW, 'bg-emerald-600'],
                  ['UNKNOWN (DEGRADED)', riskCounts.UNKNOWN, 'bg-slate-500'],
                ] as const
              ).map(([label, count, color]) => (
                <div key={label}>
                  <div className="flex justify-between font-medium text-slate-700">
                    <span>{label}</span>
                    <span className="font-mono">{count}</span>
                  </div>
                  <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${color}`}
                      style={{ width: `${events.length === 0 ? 0 : Math.round((count / totalEvents) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-sm font-semibold text-slate-900">Data Provenance &amp; Operational Health</h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <SummaryBox label="REAL events" value={realCount} />
              <SummaryBox label="SIMULATED / DEMO" value={simCount} />
              <SummaryBox label="Registered cameras" value={cameras.length} />
              <SummaryBox label="Calibrated cameras" value={cameras.filter((c) => c.calibration_status === 'CALIBRATED').length} />
              <SummaryBox label="Alerts ACKNOWLEDGED" value={alertAck} />
              <SummaryBox label="Alerts FAILED" value={alertFailed} />
            </div>
            <p className="text-[11px] text-slate-500">
              Fatality reduction and yielding impact require a controlled multi-period field evaluation with documented exposure counts.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}

function SummaryBox({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className="mt-1 text-xl font-bold text-slate-900">{value}</div>
    </div>
  )
}
