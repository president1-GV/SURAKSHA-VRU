'use client'

import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/client'
import type { RiskEventRow } from '@/lib/types'
import { ModeBadge, RiskBadge } from '@/components/status-badge'

export default function RiskEventsPage() {
  const [events, setEvents] = useState<RiskEventRow[]>([])
  const [selected, setSelected] = useState<RiskEventRow | null>(null)
  const [filterLevel, setFilterLevel] = useState<string>('ALL')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    const supabase = createClient()
    let query = supabase
      .from('risk_events')
      .select('*')
      .order('event_timestamp', { ascending: false })
      .limit(100)
    if (filterLevel !== 'ALL') {
      query = query.eq('risk_level', filterLevel)
    }
    const { data, error: err } = await query
    if (err) setError(err.message)
    setEvents((data as RiskEventRow[]) ?? [])
    setLoading(false)
  }, [filterLevel])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load()
    }, 0)
    const supabase = createClient()
    const ch = supabase
      .channel('risk-events-page')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'risk_events' }, () => {
        void load()
      })
      .subscribe()
    return () => {
      window.clearTimeout(timer)
      supabase.removeChannel(ch)
    }
  }, [load])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Risk Events &amp; Explanations</h1>
          <p className="text-sm text-slate-600">Every event carries explicit evidence, TTC/PET, calibration state, and limitations.</p>
        </div>
        <select
          value={filterLevel}
          onChange={(e) => setFilterLevel(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
        >
          <option value="ALL">All levels</option>
          <option value="HIGH">HIGH</option>
          <option value="MEDIUM">MEDIUM</option>
          <option value="LOW">LOW</option>
          <option value="UNKNOWN">UNKNOWN / DEGRADED</option>
        </select>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-800">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-2">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading risk events…</div>
          ) : events.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No risk events match the current filter.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Time</th>
                    <th className="px-4 py-2.5">Type</th>
                    <th className="px-4 py-2.5">Risk</th>
                    <th className="px-4 py-2.5">TTC</th>
                    <th className="px-4 py-2.5">PET</th>
                    <th className="px-4 py-2.5">Mode</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {events.map((ev) => (
                    <tr
                      key={ev.id}
                      onClick={() => setSelected(ev)}
                      className={`cursor-pointer hover:bg-slate-50 ${selected?.id === ev.id ? 'bg-teal-50/70' : ''}`}
                    >
                      <td className="px-4 py-2.5 text-xs text-slate-600 whitespace-nowrap">
                        {new Date(ev.event_timestamp).toLocaleString()}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-900">{ev.event_type}</td>
                      <td className="px-4 py-2.5"><RiskBadge level={ev.risk_level} /></td>
                      <td className="px-4 py-2.5 font-mono text-xs">{ev.ttc_seconds !== null ? `${ev.ttc_seconds.toFixed(2)}s` : '—'}</td>
                      <td className="px-4 py-2.5 font-mono text-xs">{ev.pet_seconds !== null ? `${ev.pet_seconds.toFixed(2)}s` : '—'}</td>
                      <td className="px-4 py-2.5"><ModeBadge mode={ev.processing_mode} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Event Explanation</h2>
          {!selected ? (
            <p className="mt-3 text-xs text-slate-500">Select a risk event row to inspect its explanation, evidence, calibration confidence, and limitations.</p>
          ) : (
            <div className="mt-3 space-y-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <RiskBadge level={selected.risk_level} />
                <ModeBadge mode={selected.processing_mode} />
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600">
                  {selected.calibration_status}
                </span>
              </div>
              <p className="text-sm font-medium text-slate-900">{selected.explanation?.summary ?? selected.event_type}</p>
              <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3 font-mono text-[11px]">
                <div>Score: {selected.risk_score ?? 'N/A'}</div>
                <div>Conf: {(selected.confidence * 100).toFixed(0)}%</div>
                <div>TTC: {selected.ttc_seconds !== null ? `${selected.ttc_seconds.toFixed(2)}s` : 'N/A'}</div>
                <div>PET: {selected.pet_seconds !== null ? `${selected.pet_seconds.toFixed(2)}s` : 'N/A'}</div>
              </div>
              {selected.explanation?.evidence && selected.explanation.evidence.length > 0 && (
                <div>
                  <div className="font-semibold text-slate-700">Evidence</div>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-600">
                    {selected.explanation.evidence.map((item, idx) => <li key={idx}>{item}</li>)}
                  </ul>
                </div>
              )}
              {selected.recommended_action && (
                <div>
                  <div className="font-semibold text-slate-700">Recommended action</div>
                  <p className="mt-1 text-slate-600">{selected.recommended_action}</p>
                </div>
              )}
              {selected.explanation?.limitations && selected.explanation.limitations.length > 0 && (
                <div>
                  <div className="font-semibold text-amber-800">Limitations</div>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-amber-900">
                    {selected.explanation.limitations.map((item, idx) => <li key={idx}>{item}</li>)}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
