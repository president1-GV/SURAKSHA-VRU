'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, Camera, Cpu, FlaskConical, Radio } from 'lucide-react'
import { createClient } from '@/lib/client'
import type { RiskEventRow } from '@/lib/types'
import { ModeBadge, RiskBadge } from '@/components/status-badge'

export default function DashboardOverviewPage() {
  const [counts, setCounts] = useState({
    cameras: 0,
    camerasOnline: 0,
    jobs: 0,
    riskEvents: 0,
    highRisk: 0,
    openIncidents: 0,
    devicesOnline: 0,
  })
  const [recentEvents, setRecentEvents] = useState<RiskEventRow[]>([])
  const [realtimeStatus, setRealtimeStatus] = useState<string>('CONNECTING')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const loadData = useCallback(async () => {
    setError(null)
    try {
      const supabase = createClient()
      const [camsRes, jobsRes, evRes, incRes, devRes, recentRes] = await Promise.all([
        supabase.from('cameras').select('camera_status'),
        supabase.from('processing_jobs').select('id', { count: 'exact', head: true }),
        supabase.from('risk_events').select('risk_level, review_status'),
        supabase.from('incidents').select('id', { count: 'exact', head: true }),
        supabase.from('devices').select('device_status'),
        supabase
          .from('risk_events')
          .select('*')
          .order('event_timestamp', { ascending: false })
          .limit(8),
      ])

      const firstErr = camsRes.error || jobsRes.error || evRes.error || incRes.error || devRes.error || recentRes.error
      if (firstErr) {
        setError(firstErr.message)
      }

      const cams = camsRes.data ?? []
      const evs = evRes.data ?? []
      const devs = devRes.data ?? []

      setCounts({
        cameras: cams.length,
        camerasOnline: cams.filter((c) => c.camera_status === 'ONLINE').length,
        jobs: jobsRes.count ?? 0,
        riskEvents: evs.length,
        highRisk: evs.filter((e) => e.risk_level === 'HIGH').length,
        openIncidents: evs.filter((e) => e.review_status === 'OPEN' || e.review_status === 'UNDER_REVIEW').length,
        devicesOnline: devs.filter((d) => d.device_status === 'ONLINE').length,
      })
      setRecentEvents((recentRes.data as RiskEventRow[]) ?? [])
    } catch {
      setError('Failed to connect to Supabase.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData()
    }, 0)
    const supabase = createClient()
    const channel = supabase
      .channel('dashboard-overview-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'risk_events' },
        () => {
          void loadData()
        }
      )
      .subscribe((status) => {
        setRealtimeStatus(status)
      })

    return () => {
      window.clearTimeout(timer)
      supabase.removeChannel(channel)
    }
  }, [loadData])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Safety Operations Overview</h1>
          <p className="text-sm text-slate-600">
            Live data from Supabase PostgreSQL (RLS enforced). Zero hardcoded metrics.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700">
          <Radio className={`h-3.5 w-3.5 ${realtimeStatus === 'SUBSCRIBED' ? 'text-emerald-600' : 'text-amber-500'}`} />
          Realtime: {realtimeStatus}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          Database query notice: {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard icon={Camera} label="Registered Cameras" value={loading ? '—' : String(counts.cameras)} sub={`${counts.camerasOnline} online`} />
        <MetricCard icon={AlertTriangle} label="Recorded Risk Events" value={loading ? '—' : String(counts.riskEvents)} sub={`${counts.highRisk} HIGH risk`} accent />
        <MetricCard icon={FlaskConical} label="Open / Review Queue" value={loading ? '—' : String(counts.openIncidents)} sub={`${counts.jobs} processing jobs`} />
        <MetricCard icon={Cpu} label="Hardware Beacons Online" value={loading ? '—' : String(counts.devicesOnline)} sub="Confirmed only via device heartbeat" />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">Recent Risk Events</h2>
          <Link href="/dashboard/risk-events" className="text-xs font-medium text-teal-700 hover:underline">
            View all →
          </Link>
        </div>
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading events from Supabase…</div>
        ) : recentEvents.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-slate-700">No risk events recorded yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Connect an authorized CV pipeline calling <code className="font-mono">ingest-risk-event</code>, or explore the clearly labeled{' '}
              <Link href="/dashboard/sandbox" className="font-medium text-teal-700 underline">
                SIMULATED TTC Sandbox
              </Link>
              .
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Timestamp</th>
                  <th className="px-4 py-2.5">Interaction</th>
                  <th className="px-4 py-2.5">Risk</th>
                  <th className="px-4 py-2.5">TTC (s)</th>
                  <th className="px-4 py-2.5">Mode</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {recentEvents.map((ev) => (
                  <tr key={ev.id}>
                    <td className="px-4 py-2.5 text-xs text-slate-600 whitespace-nowrap">
                      {new Date(ev.event_timestamp).toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{ev.event_type}</td>
                    <td className="px-4 py-2.5">
                      <RiskBadge level={ev.risk_level} />
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-700">
                      {ev.ttc_seconds !== null ? ev.ttc_seconds.toFixed(2) : 'N/A'}
                    </td>
                    <td className="px-4 py-2.5">
                      <ModeBadge mode={ev.processing_mode} />
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">{ev.review_status}</td>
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

function MetricCard({
  icon: Icon,
  label,
  value,
  sub,
  accent,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: string
  sub: string
  accent?: boolean
}) {
  return (
    <div className={`rounded-xl border p-5 ${accent ? 'border-amber-300 bg-amber-50/60' : 'border-slate-200 bg-white'}`}>
      <div className="flex items-center justify-between text-slate-500">
        <span className="text-xs font-medium">{label}</span>
        <Icon className="h-4 w-4" />
      </div>
      <div className="mt-2 text-3xl font-bold text-slate-900">{value}</div>
      <div className="mt-1 text-xs text-slate-500">{sub}</div>
    </div>
  )
}
