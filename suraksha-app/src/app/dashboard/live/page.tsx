'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Camera, VideoOff } from 'lucide-react'
import { createClient } from '@/lib/client'
import type { RiskEventRow } from '@/lib/types'
import { ModeBadge, RiskBadge } from '@/components/status-badge'

type SourceMode = 'LIVE' | 'UPLOADED' | 'TEST_VIDEO'

export default function LiveMonitoringPage() {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [sourceMode, setSourceMode] = useState<SourceMode>('LIVE')
  const [cameraState, setCameraState] = useState<'IDLE' | 'CONNECTED' | 'DENIED_OR_UNAVAILABLE'>('IDLE')
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [events, setEvents] = useState<RiskEventRow[]>([])
  const [eventsError, setEventsError] = useState<string | null>(null)
  const [lastUpdateAt, setLastUpdateAt] = useState<number | null>(null)
  const [isStale, setIsStale] = useState(true)

  useEffect(() => {
    const id = window.setInterval(() => {
      if (lastUpdateAt === null) {
        setIsStale(true)
      } else {
        setIsStale(Date.now() - lastUpdateAt > 30000)
      }
    }, 3000)
    return () => window.clearInterval(id)
  }, [lastUpdateAt])

  const stopWebcam = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCameraState('IDLE')
  }, [])

  async function startWebcam() {
    setCameraError(null)
    // Always stop an existing stream before requesting a new one to prevent leaks
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState('DENIED_OR_UNAVAILABLE')
      setCameraError('Browser camera API unavailable in this environment.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
      }
      setCameraState('CONNECTED')
    } catch (err) {
      setCameraState('DENIED_OR_UNAVAILABLE')
      setCameraError(err instanceof Error ? err.message : 'Camera permission denied or no camera attached.')
    }
  }

  const handleModeChange = (nextMode: SourceMode) => {
    if (nextMode !== 'LIVE' && cameraState === 'CONNECTED') {
      stopWebcam()
    }
    setSourceMode(nextMode)
  }

  useEffect(() => {
    const supabase = createClient()
    const loadRecent = () => {
      let query = supabase
        .from('risk_events')
        .select('*')
        .order('event_timestamp', { ascending: false })
        .limit(10)
      if (sourceMode === 'LIVE') {
        query = query.eq('processing_mode', 'REAL')
      } else if (sourceMode === 'TEST_VIDEO') {
        query = query.in('processing_mode', ['SIMULATED', 'DEMO'])
      }
      query.then(({ data, error }) => {
        if (error) {
          setEventsError(error.message)
          return
        }
        setEventsError(null)
        const rows = (data as RiskEventRow[]) ?? []
        setEvents(rows)
        if (rows.length > 0) {
          const newest = Date.parse(rows[0].event_timestamp)
          if (!Number.isNaN(newest)) {
            setLastUpdateAt(newest)
            setIsStale(Date.now() - newest > 30000)
          }
        } else {
          setLastUpdateAt(null)
          setIsStale(true)
        }
      })
    }
    const timer = window.setTimeout(loadRecent, 0)
    const ch = supabase
      .channel(`live-monitoring-events-${sourceMode}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'risk_events' }, loadRecent)
      .subscribe()

    return () => {
      window.clearTimeout(timer)
      supabase.removeChannel(ch)
    }
  }, [sourceMode])

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
  }, [])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Live Monitoring Console</h1>
          <p className="text-sm text-slate-600">
            Video preview is strictly opt-in (audio disabled). YOLO + ByteTrack inference runs in the dedicated Python worker (<code className="font-mono text-xs">cv-engine/</code>), never faked in the browser.
          </p>
        </div>
        <select
          aria-label="Monitoring source mode"
          value={sourceMode}
          onChange={(e) => handleModeChange(e.target.value as SourceMode)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium"
        >
          <option value="LIVE">Source: LIVE CAMERA (REAL events)</option>
          <option value="UPLOADED">Source: UPLOADED VIDEO (All events)</option>
          <option value="TEST_VIDEO">Source: TEST VIDEO (SIM/DEMO events)</option>
        </select>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-semibold">
              <span className={`h-2.5 w-2.5 rounded-full ${cameraState === 'CONNECTED' ? 'bg-emerald-500' : 'bg-slate-400'}`} />
              {sourceMode} ·{' '}
              {sourceMode !== 'LIVE'
                ? 'NO VIDEO STREAM SELECTED'
                : cameraState === 'CONNECTED'
                  ? 'PREVIEW CONNECTED (NO INFERENCE ATTACHED)'
                  : 'DEGRADED / NO CAMERA FEED'}
            </span>
            {sourceMode === 'LIVE' && (
              <div className="flex gap-2">
                <button
                  onClick={startWebcam}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Connect local camera
                </button>
                {cameraState === 'CONNECTED' && (
                  <button
                    onClick={stopWebcam}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <VideoOff className="h-3.5 w-3.5" />
                    Stop
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-lg bg-slate-900 text-slate-400">
            <video ref={videoRef} autoPlay playsInline muted className={`h-full w-full object-cover ${sourceMode === 'LIVE' && cameraState === 'CONNECTED' ? 'block' : 'hidden'}`} />
            {(sourceMode !== 'LIVE' || cameraState !== 'CONNECTED') && (
              <div className="px-6 text-center text-xs">
                {sourceMode === 'LIVE' ? (
                  <>
                    <p className="font-semibold text-slate-200">No camera feed active (DEGRADED state)</p>
                    <p className="mt-1">SURAKSHA-VRU never silently replaces a disconnected live camera with a prerecorded clip.</p>
                    {cameraError && <p className="mt-2 text-amber-300">{cameraError}</p>}
                  </>
                ) : (
                  <>
                    <p className="font-semibold text-slate-200">
                      {sourceMode === 'UPLOADED' ? 'Uploaded Video Processing Queue' : 'Controlled Test / Simulation Stream'}
                    </p>
                    <p className="mt-1">
                      Manage authorized footage in{' '}
                      <Link href="/dashboard/videos" className="text-teal-300 underline">Video Processing</Link>
                      {' '}or inspect deterministic math in the{' '}
                      <Link href="/dashboard/sandbox" className="text-teal-300 underline">TTC Sandbox</Link>.
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
          <p className="text-[11px] text-slate-500">
            Note: Only connect cameras with written site permission. Audio recording is intentionally disabled.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Realtime Risk Stream</h2>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                !isStale ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
              }`}
            >
              {!isStale ? 'LIVE FEED' : lastUpdateAt ? 'STALE' : 'DISCONNECTED'}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {lastUpdateAt
              ? `Last event: ${new Date(lastUpdateAt).toLocaleString()}. `
              : 'No active events received in last 30s. '}
            {sourceMode === 'LIVE'
              ? 'Filtered to REAL events only.'
              : sourceMode === 'TEST_VIDEO'
                ? 'Filtered to SIMULATED / DEMO events only.'
                : 'Showing all authorized risk_events.'}
          </p>
          {eventsError && (
            <div role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-800">
              {eventsError}
            </div>
          )}
          <div className="mt-4 space-y-2.5">
            {events.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">
                Waiting for authorized <code className="font-mono">risk_events</code> records…
              </div>
            ) : (
              events.map((ev) => (
                <div key={ev.id} className="rounded-lg border border-slate-200 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <RiskBadge level={ev.risk_level} />
                    <ModeBadge mode={ev.processing_mode} />
                  </div>
                  <div className="mt-1.5 font-medium text-slate-900">{ev.event_type}</div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                    TTC: {ev.ttc_seconds !== null ? `${ev.ttc_seconds.toFixed(2)}s` : 'N/A'} ·{' '}
                    {new Date(ev.event_timestamp).toLocaleTimeString()}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
