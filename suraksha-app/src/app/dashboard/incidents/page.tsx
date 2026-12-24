'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { createClient } from '@/lib/client'
import type { IncidentRow, RiskEventRow, ReviewStatus } from '@/lib/types'

const STATUS_OPTIONS: ReviewStatus[] = [
  'OPEN',
  'UNDER_REVIEW',
  'CONFIRMED_NEAR_MISS',
  'FALSE_POSITIVE',
  'DISMISSED',
  'CLOSED',
]

function reviewStatusStyle(status: ReviewStatus): string {
  switch (status) {
    case 'CONFIRMED_NEAR_MISS':
      return 'bg-red-100 text-red-800 border-red-200'
    case 'FALSE_POSITIVE':
    case 'DISMISSED':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200'
    case 'UNDER_REVIEW':
      return 'bg-amber-100 text-amber-800 border-amber-200'
    case 'CLOSED':
      return 'bg-slate-200 text-slate-700 border-slate-300'
    default:
      return 'bg-sky-100 text-sky-800 border-sky-200'
  }
}

export default function IncidentsPage() {
  const [events, setEvents] = useState<RiskEventRow[]>([])
  const [incidents, setIncidents] = useState<IncidentRow[]>([])
  const [riskEventId, setRiskEventId] = useState('')
  const [status, setStatus] = useState<ReviewStatus>('UNDER_REVIEW')
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setError(null)
    try {
      const supabase = createClient()
      const [evRes, incRes] = await Promise.all([
        supabase.from('risk_events').select('*').order('event_timestamp', { ascending: false }).limit(50),
        supabase.from('incidents').select('*').order('created_at', { ascending: false }).limit(50),
      ])
      if (evRes.error || incRes.error) {
        setError(evRes.error?.message || incRes.error?.message || 'Failed to load incidents.')
      }
      setEvents((evRes.data as RiskEventRow[]) ?? [])
      setIncidents((incRes.data as IncidentRow[]) ?? [])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [load])

  async function handleReview(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setMsg(null)
    setSubmitting(true)
    try {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        setError('Authentication required.')
        return
      }
      const { error: incErr } = await supabase.from('incidents').insert({
        risk_event_id: riskEventId,
        reviewer_id: userData.user.id,
        review_status: status,
        review_notes: notes.trim().slice(0, 2000) || null,
        reviewed_at: new Date().toISOString(),
      })
      if (incErr) {
        setError(`${incErr.message} (Requires SAFETY_OFFICER, ANALYST, ADMIN, or SUPER_ADMIN role.)`)
        return
      }

      const { error: evErr } = await supabase
        .from('risk_events')
        .update({ review_status: status })
        .eq('id', riskEventId)

      const { error: auditErr } = await supabase.from('audit_logs').insert({
        actor_id: userData.user.id,
        action: 'INCIDENT_REVIEWED',
        resource_type: 'risk_event',
        resource_id: riskEventId,
        metadata: { review_status: status },
      })

      if (evErr || auditErr) {
        const warnings = [
          evErr ? `risk event status update failed (${evErr.message})` : null,
          auditErr ? `audit log insert failed (${auditErr.message})` : null,
        ]
          .filter(Boolean)
          .join('; ')
        setError(`Incident record saved, but follow-up step reported an error: ${warnings}.`)
      } else {
        setMsg('Incident review recorded, event status updated, and logged to audit_logs.')
      }
      setNotes('')
      await load()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Incident Review &amp; Audit Trail</h1>
        <p className="text-sm text-slate-600">Review recorded risk events, confirm near-misses, or flag false positives.</p>
      </div>

      <form onSubmit={handleReview} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <select required value={riskEventId} onChange={(e) => setRiskEventId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
            <option value="">Select risk event to review…</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.event_type} · {ev.risk_level} · {new Date(ev.event_timestamp).toLocaleString()}
              </option>
            ))}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value as ReviewStatus)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        <textarea
          rows={2}
          maxLength={2000}
          placeholder="Officer review notes (observations, occlusion, yielding response)…"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <button type="submit" disabled={!riskEventId || submitting} className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50">
          {submitting ? 'Submitting…' : 'Submit review'}
        </button>
      </form>

      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-800">{error}</div>}
      {msg && <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-900">{msg}</div>}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading incident reviews…</div>
        ) : incidents.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No incident reviews submitted yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Reviewed At</th>
                  <th className="px-4 py-3">Event ID</th>
                  <th className="px-4 py-3">Review Status</th>
                  <th className="px-4 py-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {incidents.map((inc) => (
                  <tr key={inc.id}>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {inc.reviewed_at ? new Date(inc.reviewed_at).toLocaleString() : new Date(inc.created_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{inc.risk_event_id.slice(0, 8)}…</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${reviewStatusStyle(inc.review_status)}`}>
                        {inc.review_status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{inc.review_notes ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
