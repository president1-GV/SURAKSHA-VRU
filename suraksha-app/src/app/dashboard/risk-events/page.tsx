'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Copy, Download, Eye, Film, X } from 'lucide-react'
import { createClient } from '@/lib/client'
import type { RiskEventRow } from '@/lib/types'
import { ModeBadge, RiskBadge } from '@/components/status-badge'

type DatePreset = 'ALL' | 'YESTERDAY' | '7D' | '30D' | '365D'
type ModeFilter = 'ALL' | 'REAL' | 'SIMULATED_DEMO'

function eventTypeCode(eventType: string): { code: string; className: string } {
  const t = eventType.toLowerCase()
  if (t.includes('wrong_way')) return { code: 'WW', className: 'border-red-300 bg-red-50 text-red-800' }
  if (t.includes('occlu')) return { code: 'OCC', className: 'border-amber-300 bg-amber-50 text-amber-800' }
  if (t.includes('pedestrian') || t.includes('vru')) return { code: 'VRU', className: 'border-rose-300 bg-rose-50 text-rose-800' }
  if (t.includes('near_miss') || t.includes('conflict')) return { code: 'NM', className: 'border-orange-300 bg-orange-50 text-orange-800' }
  if (t.includes('ttc')) return { code: 'TTC', className: 'border-red-300 bg-red-50 text-red-800' }
  return { code: 'EVT', className: 'border-slate-300 bg-slate-100 text-slate-700' }
}

function isSafeEvidenceUrl(url: string | null): boolean {
  if (!url) return false
  if (url.startsWith('/pipeline/')) return true
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v)
  const neutralized = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
  return `"${neutralized.replace(/"/g, '""')}"`
}

export default function RiskEventsPage() {
  const [events, setEvents] = useState<RiskEventRow[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [filterLevel, setFilterLevel] = useState<string>('ALL')
  const [modeFilter, setModeFilter] = useState<ModeFilter>('ALL')
  const [datePreset, setDatePreset] = useState<DatePreset>('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    const supabase = createClient()
    let query = supabase
      .from('risk_events')
      .select('*')
      .order('event_timestamp', { ascending: false })
      .limit(200)
    if (filterLevel !== 'ALL') {
      query = query.eq('risk_level', filterLevel)
    }
    if (modeFilter === 'REAL') {
      query = query.eq('processing_mode', 'REAL')
    } else if (modeFilter === 'SIMULATED_DEMO') {
      query = query.neq('processing_mode', 'REAL')
    }
    if (datePreset !== 'ALL') {
      const now = Date.now()
      const msMap: Record<Exclude<DatePreset, 'ALL'>, number> = {
        YESTERDAY: 24 * 60 * 60 * 1000,
        '7D': 7 * 24 * 60 * 60 * 1000,
        '30D': 30 * 24 * 60 * 60 * 1000,
        '365D': 365 * 24 * 60 * 60 * 1000,
      }
      query = query.gte('event_timestamp', new Date(now - msMap[datePreset]).toISOString())
    }
    const { data, error: err } = await query
    if (err) setError(err.message)
    else setError(null)
    setEvents((data as RiskEventRow[]) ?? [])
    setLoading(false)
  }, [filterLevel, modeFilter, datePreset])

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

  const visibleEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return events
    return events.filter(
      (ev) =>
        ev.id.toLowerCase().includes(q) ||
        ev.event_type.toLowerCase().includes(q) ||
        ev.object_classes.join(' ').toLowerCase().includes(q) ||
        (ev.explanation?.summary ?? '').toLowerCase().includes(q)
    )
  }, [events, searchQuery])

  const selectedIndex = useMemo(
    () => (selectedId ? visibleEvents.findIndex((e) => e.id === selectedId) : -1),
    [selectedId, visibleEvents]
  )
  const selected = selectedIndex >= 0 ? visibleEvents[selectedIndex] : null

  const summary = useMemo(
    () => ({
      total: visibleEvents.length,
      high: visibleEvents.filter((e) => e.risk_level === 'HIGH').length,
      medium: visibleEvents.filter((e) => e.risk_level === 'MEDIUM').length,
      real: visibleEvents.filter((e) => e.processing_mode === 'REAL').length,
      sim: visibleEvents.filter((e) => e.processing_mode !== 'REAL').length,
    }),
    [visibleEvents]
  )

  function handleCopy(id: string) {
    void navigator.clipboard?.writeText(id)
    setCopiedId(id)
    window.setTimeout(() => setCopiedId(null), 1500)
  }

  function handleExportCsv() {
    const headers = [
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
      'summary',
    ]
    const rows = visibleEvents.map((ev) => [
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
      ev.explanation?.summary ?? '',
    ])
    const csv = [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `suraksha-risk-events-${datePreset.toLowerCase()}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-5">
      {/* Header + Export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Safety Insights · Observed Events</h1>
          <p className="text-sm text-slate-600">
            Click any event row to open the Evidence Replay Modal with TTC/PET metrics, provenance, and limitations.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={visibleEvents.length === 0}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV ({visibleEvents.length})
        </button>
      </div>

      {/* Filter Bar (matching enterprise ITS layout) */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Date Range
            </span>
            {(
              [
                ['YESTERDAY', 'Yesterday'],
                ['7D', 'Last 7 Days'],
                ['30D', 'Last 30 Days'],
                ['365D', 'Last 365 Days'],
                ['ALL', 'All Time'],
              ] as Array<[DatePreset, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setDatePreset(key)}
                className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  datePreset === key
                    ? 'border-[#0f2437] bg-[#0f2437] text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by risk level"
              value={filterLevel}
              onChange={(e) => setFilterLevel(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All risk levels</option>
              <option value="HIGH">HIGH</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="LOW">LOW</option>
              <option value="UNKNOWN">UNKNOWN / DEGRADED</option>
            </select>
            <select
              aria-label="Filter by data mode"
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value as ModeFilter)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All modes</option>
              <option value="REAL">REAL only</option>
              <option value="SIMULATED_DEMO">SIMULATED / DEMO</option>
            </select>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search event ID or type…"
              className="w-48 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-teal-600"
            />
          </div>
        </div>

        {/* Events Summary Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-5">
          <SummaryPill label="Total Events" value={summary.total} tone="slate" />
          <SummaryPill label="High Risk" value={summary.high} tone="red" />
          <SummaryPill label="Caution" value={summary.medium} tone="amber" />
          <SummaryPill label="REAL Source" value={summary.real} tone="emerald" />
          <SummaryPill label="SIM / DEMO" value={summary.sim} tone="violet" />
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-800">
          {error}
        </div>
      )}

      {/* Main Events Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading risk events from Supabase…</div>
        ) : visibleEvents.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No risk events match the selected filters. Zero fabricated placeholder records are displayed.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Event ID</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Risk</th>
                  <th className="px-4 py-3">TTC</th>
                  <th className="px-4 py-3">PET</th>
                  <th className="px-4 py-3">Conf.</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Observed</th>
                  <th className="px-4 py-3 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleEvents.map((ev) => {
                  const badge = eventTypeCode(ev.event_type)
                  return (
                    <tr
                      key={ev.id}
                      onClick={() => setSelectedId(ev.id)}
                      className={`cursor-pointer transition-colors hover:bg-teal-50/50 ${
                        selectedId === ev.id ? 'bg-teal-50' : ''
                      }`}
                    >
                      <td className="px-4 py-2.5 font-mono text-[11px] text-slate-700">
                        {ev.id.slice(0, 12)}…
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className={`inline-flex rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${badge.className}`}>
                            {badge.code}
                          </span>
                          <span className="max-w-[180px] truncate font-medium text-slate-900">
                            {ev.event_type}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5"><RiskBadge level={ev.risk_level} /></td>
                      <td className="px-4 py-2.5 font-mono">{ev.ttc_seconds !== null ? `${ev.ttc_seconds.toFixed(2)}s` : '—'}</td>
                      <td className="px-4 py-2.5 font-mono">{ev.pet_seconds !== null ? `${ev.pet_seconds.toFixed(2)}s` : '—'}</td>
                      <td className="px-4 py-2.5 font-mono">{(ev.confidence * 100).toFixed(0)}%</td>
                      <td className="px-4 py-2.5"><ModeBadge mode={ev.processing_mode} /></td>
                      <td className="px-4 py-2.5 whitespace-nowrap text-slate-600">
                        {new Date(ev.event_timestamp).toLocaleString()}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setSelectedId(ev.id)
                          }}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3 w-3" />
                          View
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Derq-style Evidence Replay Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="Event evidence replay modal"
          onClick={() => setSelectedId(null)}
        >
          <div
            className="w-full max-w-4xl overflow-hidden rounded-xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header Bar */}
            <div
              className={`flex items-center justify-between px-5 py-3 text-white ${
                selected.risk_level === 'HIGH'
                  ? 'bg-[#9b1c2c]'
                  : selected.risk_level === 'MEDIUM'
                    ? 'bg-amber-600'
                    : 'bg-[#0f2437]'
              }`}
            >
              <div className="min-w-0">
                <h2 className="truncate text-base font-bold">
                  {selected.event_type.replace(/_/g, ' ')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Close evidence modal"
                className="rounded-full p-1 text-white/90 hover:bg-white/15"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Prev / Event ID Copy / Next Bar */}
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-2.5 text-xs">
              <button
                type="button"
                disabled={selectedIndex <= 0}
                onClick={() => selectedIndex > 0 && setSelectedId(visibleEvents[selectedIndex - 1].id)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                aria-label="Previous event"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => handleCopy(selected.id)}
                className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-700 hover:text-slate-900"
              >
                <span>Event ID: {selected.id}</span>
                <Copy className="h-3.5 w-3.5" />
                {copiedId === selected.id && <span className="font-sans font-semibold text-emerald-700">Copied</span>}
              </button>

              <button
                type="button"
                disabled={selectedIndex >= visibleEvents.length - 1}
                onClick={() =>
                  selectedIndex < visibleEvents.length - 1 &&
                  setSelectedId(visibleEvents[selectedIndex + 1].id)
                }
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                aria-label="Next event"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Body: Left Metadata Rail + Right Evidence Replay Pane */}
            <div className="grid gap-5 p-5 md:grid-cols-5">
              <div className="space-y-3 text-xs md:col-span-2">
                <div className="flex flex-wrap gap-1.5">
                  <RiskBadge level={selected.risk_level} />
                  <ModeBadge mode={selected.processing_mode} />
                </div>
                <MetaRow label="Observed On" value={new Date(selected.event_timestamp).toLocaleString()} />
                <MetaRow label="Camera / Source" value={selected.camera_id ?? 'Not linked'} mono />
                <MetaRow label="TTC (Time to Collision)" value={selected.ttc_seconds !== null ? `${selected.ttc_seconds.toFixed(3)} s` : 'Unavailable'} mono />
                <MetaRow label="PET (Post-Encroachment)" value={selected.pet_seconds !== null ? `${selected.pet_seconds.toFixed(3)} s` : 'Unavailable'} mono />
                <MetaRow label="Heuristic Risk Score" value={selected.risk_score !== null ? String(selected.risk_score) : 'N/A'} mono />
                <MetaRow label="Detection Confidence" value={`${(selected.confidence * 100).toFixed(1)}%`} mono />
                <MetaRow label="Calibration Status" value={selected.calibration_status} mono />
                <MetaRow label="Review Status" value={selected.review_status} mono />
              </div>

              <div className="space-y-3 md:col-span-3">
                {isSafeEvidenceUrl(selected.evidence_reference) ? (
                  selected.evidence_reference!.endsWith('.mp4') ? (
                    <video
                      src={selected.evidence_reference!}
                      controls
                      className="max-h-64 w-full rounded-lg border border-slate-200 bg-slate-950"
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={selected.evidence_reference!}
                      alt={`Evidence frame for ${selected.id}`}
                      className="max-h-64 w-full rounded-lg border border-slate-200 bg-slate-100 object-contain"
                    />
                  )
                ) : (
                  <div className="flex h-48 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-center">
                    <Film className="h-7 w-7 text-slate-400" />
                    <div className="mt-2 text-xs font-semibold text-slate-700">No recorded video clip attached</div>
                    <p className="mt-1 max-w-xs text-[11px] text-slate-500">
                      Displaying the actual risk-engine structured explanation and evidence log below. Never substitutes synthetic clips.
                    </p>
                  </div>
                )}

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                  <div className="font-semibold text-slate-800">Explanation</div>
                  <p className="mt-1 text-slate-700">{selected.explanation?.summary ?? selected.event_type}</p>
                  {selected.explanation?.evidence && selected.explanation.evidence.length > 0 && (
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-[11px] text-slate-600">
                      {selected.explanation.evidence.map((item, i) => <li key={i}>{item}</li>)}
                    </ul>
                  )}
                  {selected.recommended_action && (
                    <p className="mt-2 border-t border-slate-200 pt-2 text-[11px] text-slate-700">
                      <strong>Recommended action:</strong> {selected.recommended_action}
                    </p>
                  )}
                  {selected.explanation?.limitations && selected.explanation.limitations.length > 0 && (
                    <div className="mt-2 border-t border-amber-200 pt-2 text-[11px] text-amber-900">
                      <strong>Limitations:</strong> {selected.explanation.limitations.join(' · ')}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function SummaryPill({ label, value, tone }: { label: string; value: number; tone: 'slate' | 'red' | 'amber' | 'emerald' | 'violet' }) {
  const styles = {
    slate: 'border-slate-200 bg-slate-50 text-slate-900',
    red: 'border-red-200 bg-red-50 text-red-900',
    amber: 'border-amber-200 bg-amber-50 text-amber-900',
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    violet: 'border-violet-200 bg-violet-50 text-violet-900',
  }
  return (
    <div className={`rounded-lg border px-3 py-2 ${styles[tone]}`}>
      <div className="text-[10px] font-semibold uppercase tracking-wide opacity-75">{label}</div>
      <div className="mt-0.5 font-mono text-lg font-bold">{value}</div>
    </div>
  )
}

function MetaRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="border-b border-slate-100 pb-2">
      <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-0.5 break-all text-slate-900 ${mono ? 'font-mono text-[11px]' : 'font-medium'}`}>{value}</div>
    </div>
  )
}
