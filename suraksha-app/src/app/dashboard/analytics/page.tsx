'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/client'
import type { AlertRow, CameraRow, RiskEventRow } from '@/lib/types'
import { IntersectionMovementDiagram } from '@/components/intersection-movement-diagram'

type ModeFilter = 'ALL' | 'REAL' | 'SIMULATED_DEMO'

export default function AnalyticsPage() {
  const [events, setEvents] = useState<RiskEventRow[]>([])
  const [cameras, setCameras] = useState<CameraRow[]>([])
  const [alerts, setAlerts] = useState<AlertRow[]>([])
  const [modeFilter, setModeFilter] = useState<ModeFilter>('ALL')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const supabase = createClient()
    Promise.all([
      supabase.from('risk_events').select('*').order('event_timestamp', { ascending: false }).limit(1000),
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

  const filteredEvents = events.filter((e) => {
    if (modeFilter === 'REAL') return e.processing_mode === 'REAL'
    if (modeFilter === 'SIMULATED_DEMO') return e.processing_mode !== 'REAL'
    return true
  })

  const riskCounts = {
    HIGH: filteredEvents.filter((e) => e.risk_level === 'HIGH').length,
    MEDIUM: filteredEvents.filter((e) => e.risk_level === 'MEDIUM').length,
    LOW: filteredEvents.filter((e) => e.risk_level === 'LOW').length,
    UNKNOWN: filteredEvents.filter((e) => e.risk_level === 'UNKNOWN').length,
  }
  const realCount = events.filter((e) => e.processing_mode === 'REAL').length
  const simCount = events.filter((e) => e.processing_mode !== 'REAL').length
  const alertAck = alerts.filter((a) => a.delivery_status === 'ACKNOWLEDGED').length
  const alertFailed = alerts.filter((a) => a.delivery_status === 'FAILED').length
  const totalFiltered = filteredEvents.length || 1
  const truncated = events.length >= 1000 || alerts.length >= 1000

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Safety Analytics</h1>
          <p className="text-sm text-slate-600">Computed exclusively from real Supabase records. Zero placeholder statistics.</p>
        </div>
        <select
          aria-label="Filter analytics by processing mode"
          value={modeFilter}
          onChange={(e) => setModeFilter(e.target.value as ModeFilter)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
        >
          <option value="ALL">Mode: All records</option>
          <option value="REAL">Mode: REAL only</option>
          <option value="SIMULATED_DEMO">Mode: SIMULATED / DEMO only</option>
        </select>
      </div>

      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-800">{error}</div>}
      {truncated && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">
          Results are capped at the latest 1,000 rows per table. Narrow queries or export via scheduled backend aggregation for larger histories.
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Computing distributions from Supabase…
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="md:col-span-2">
            <IntersectionMovementDiagram
              modeLabel={modeFilter === 'ALL' ? 'All modes' : modeFilter}
              counts={{
                high: riskCounts.HIGH,
                medium: riskCounts.MEDIUM,
                low: riskCounts.LOW,
                unknown: riskCounts.UNKNOWN,
                realCount,
                simCount,
                cameraCount: cameras.length,
                calibratedCount: cameras.filter((c) => c.calibration_status === 'CALIBRATED').length,
              }}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-sm font-semibold text-slate-900">
              Risk-State Distribution ({filteredEvents.length} events · {modeFilter === 'ALL' ? 'All modes' : modeFilter})
            </h2>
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
                      style={{ width: `${filteredEvents.length === 0 ? 0 : Math.round((count / totalFiltered) * 100)}%` }}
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

          <div className="md:col-span-2 rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Evidence-Based Intervention Recommendations (Engineering Review Triggers)
              </h2>
              <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
                Advisory Only — Not Automatic Infrastructure Decisions
              </span>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Observed Pattern</th>
                    <th className="px-3 py-2">Current Count</th>
                    <th className="px-3 py-2">Recommended Authority Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="px-3 py-2 font-medium text-slate-900">Repeated crossing conflicts (HIGH risk)</td>
                    <td className="px-3 py-2 font-mono">{riskCounts.HIGH}</td>
                    <td className="px-3 py-2 text-slate-600">Review zebra crossing placement, refuge island, or signal timing (qualified traffic engineer required).</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-slate-900">Developing conflicts (CAUTION)</td>
                    <td className="px-3 py-2 font-mono">{riskCounts.MEDIUM}</td>
                    <td className="px-3 py-2 text-slate-600">Review approach speed calming, advance warning signage, and sightline obstructions.</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-slate-900">Poor visibility / unreliable tracking (UNKNOWN / DEGRADED)</td>
                    <td className="px-3 py-2 font-mono">{riskCounts.UNKNOWN}</td>
                    <td className="px-3 py-2 text-slate-600">Inspect street lighting, lens cleanliness, rain protection, and parked-vehicle occlusion.</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-slate-900">Uncalibrated cameras</td>
                    <td className="px-3 py-2 font-mono">{cameras.filter((c) => c.calibration_status !== 'CALIBRATED').length}</td>
                    <td className="px-3 py-2 text-slate-600">Complete ≥4-point ground-plane homography survey before enabling metric TTC alerts.</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-slate-900">Alert delivery failures</td>
                    <td className="px-3 py-2 font-mono">{alertFailed}</td>
                    <td className="px-3 py-2 text-slate-600">Check edge-to-beacon connectivity, power backup, and hardware heartbeat status.</td>
                  </tr>
                </tbody>
              </table>
            </div>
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
