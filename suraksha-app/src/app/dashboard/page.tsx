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
    openQueue: 0,
    incidentReviews: 0,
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
      const [
        camsTotalRes,
        camsOnlineRes,
        jobsRes,
        evTotalRes,
        evHighRes,
        evOpenRes,
        incRes,
        devOnlineRes,
        recentRes,
      ] = await Promise.all([
        supabase.from('cameras').select('id', { count: 'exact', head: true }),
        supabase.from('cameras').select('id', { count: 'exact', head: true }).eq('camera_status', 'ONLINE'),
        supabase.from('processing_jobs').select('id', { count: 'exact', head: true }),
        supabase.from('risk_events').select('id', { count: 'exact', head: true }),
        supabase.from('risk_events').select('id', { count: 'exact', head: true }).eq('risk_level', 'HIGH'),
        supabase.from('risk_events').select('id', { count: 'exact', head: true }).in('review_status', ['OPEN', 'UNDER_REVIEW']),
        supabase.from('incidents').select('id', { count: 'exact', head: true }),
        supabase.from('devices').select('id', { count: 'exact', head: true }).eq('device_status', 'ONLINE'),
        supabase
          .from('risk_events')
          .select('*')
          .order('event_timestamp', { ascending: false })
          .limit(8),
      ])

      const firstErr =
        camsTotalRes.error ||
        camsOnlineRes.error ||
        jobsRes.error ||
        evTotalRes.error ||
        evHighRes.error ||
        evOpenRes.error ||
        incRes.error ||
        devOnlineRes.error ||
        recentRes.error
      if (firstErr) {
        setError(firstErr.message)
      }

      setCounts({
        cameras: camsTotalRes.count ?? 0,
        camerasOnline: camsOnlineRes.count ?? 0,
        jobs: jobsRes.count ?? 0,
        riskEvents: evTotalRes.count ?? 0,
        highRisk: evHighRes.count ?? 0,
        openQueue: evOpenRes.count ?? 0,
        incidentReviews: incRes.count ?? 0,
        devicesOnline: devOnlineRes.count ?? 0,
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
            Live data from Supabase PostgreSQL (RLS enforced). Exact server-side counts, zero hardcoded metrics.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700">
          <Radio className={`h-3.5 w-3.5 ${realtimeStatus === 'SUBSCRIBED' ? 'text-emerald-600' : 'text-amber-500'}`} />
          Realtime: {realtimeStatus}
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          Database query notice: {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard icon={Camera} label="Registered Cameras" value={loading ? '—' : String(counts.cameras)} sub={`${counts.camerasOnline} online`} />
        <MetricCard icon={AlertTriangle} label="Recorded Risk Events" value={loading ? '—' : String(counts.riskEvents)} sub={`${counts.highRisk} HIGH risk`} accent />
        <MetricCard icon={FlaskConical} label="Open / Review Queue" value={loading ? '—' : String(counts.openQueue)} sub={`${counts.incidentReviews} reviews · ${counts.jobs} jobs`} />
        <MetricCard icon={Cpu} label="Hardware Beacons Online" value={loading ? '—' : String(counts.devicesOnline)} sub="Confirmed only via device heartbeat" />
      </div>

      {/* End-to-End AI Pipeline Quick Access (Real Artifacts) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/dashboard/datasets" className="group rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-teal-400">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-teal-700">1. Real Dataset Annotations</div>
          <div className="mt-1 text-sm font-semibold text-slate-900 group-hover:text-teal-800">Dataset Explorer &amp; Labels</div>
          <div className="mt-1 text-xs text-slate-500">IDD, Indian Road, MOTOR, ITD &amp; MoRTH verified manifests.</div>
        </Link>
        <Link href="/dashboard/models" className="group rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-teal-400">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-blue-700">2. Model Training</div>
          <div className="mt-1 text-sm font-semibold text-slate-900 group-hover:text-teal-800">Graphs &amp; Checkpoints</div>
          <div className="mt-1 text-xs text-slate-500">Real YOLO loss/mAP curves &amp; held-out test comparison.</div>
        </Link>
        <Link href="/dashboard/ai-demo" className="group rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-teal-400">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-amber-700">3. Video Inference</div>
          <div className="mt-1 text-sm font-semibold text-slate-900 group-hover:text-teal-800">4-Panel Tracking Demo</div>
          <div className="mt-1 text-xs text-slate-500">Calibration, ByteTrack IDs, trajectory trails &amp; TTC status.</div>
        </Link>
        <Link href="/dashboard/live" className="group rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-teal-400">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">4. Live Road Safety</div>
          <div className="mt-1 text-sm font-semibold text-slate-900 group-hover:text-teal-800">Live Monitoring Console</div>
          <div className="mt-1 text-xs text-slate-500">Authorized camera streams &amp; Supabase Realtime events.</div>
        </Link>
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
