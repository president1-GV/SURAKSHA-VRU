'use client'

import { Activity, CloudOff, Cpu, Play, RefreshCw, Server, X } from 'lucide-react'

export type WorkerMode = 'CHECKING' | 'ONLINE_SUMO_TRACI' | 'ONLINE_PYTHON_FALLBACK' | 'OFFLINE'

export interface WorkerStatusPayload {
  worker_online: boolean
  worker_mode: WorkerMode
  configured: boolean
  api_key_configured?: boolean
  latency_ms?: number
  reason?: string
  sumo?: {
    sumo_available?: boolean
    sumo_version?: string | null
    traci_version?: string | null
    network_ready?: boolean
    net_file?: string | null
    note?: string
  } | null
  current_run?: {
    run_id?: string
    scenario_id?: string
    status?: string
    sim_time_s?: number
    backend?: string
  } | null
  checked_at?: string
}

interface LiveSumoWorkerPanelProps {
  open: boolean
  status: WorkerStatusPayload | null
  loading: boolean
  runningEpisode: boolean
  offlineForced: boolean
  activeLiveMode: boolean
  workerMessage: string | null
  durationS: number
  seed: number
  onClose: () => void
  onRefresh: () => void
  onToggleOffline: () => void
  onRunSumoEpisode: () => void
  onStartLivePython: () => void
}

export function LiveSumoWorkerPanel({
  open,
  status,
  loading,
  runningEpisode,
  offlineForced,
  activeLiveMode,
  workerMessage,
  durationS,
  seed,
  onClose,
  onRefresh,
  onToggleOffline,
  onRunSumoEpisode,
  onStartLivePython,
}: LiveSumoWorkerPanelProps) {
  if (!open) return null

  const online = Boolean(status?.worker_online) && !offlineForced
  const sumoReady = online && Boolean(status?.sumo?.sumo_available)

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Server className="h-4 w-4 text-slate-700" />
            <h2 className="text-sm font-bold text-slate-900">Live SUMO / TraCI Worker Control</h2>
            {offlineForced ? (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                OFFLINE MODE (MANUAL)
              </span>
            ) : sumoReady ? (
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                ONLINE · ECLIPSE SUMO + TRACI
              </span>
            ) : online ? (
              <span className="rounded-full bg-sky-100 px-2 py-0.5 font-mono text-[10px] font-bold text-sky-800">
                ONLINE · PYTHON PHYSICS ENGINE
              </span>
            ) : (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-800">
                OFFLINE · LOCAL FALLBACK ACTIVE
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600">
            <strong>Online mode</strong> proxies authenticated commands via <code className="font-mono">/api/simulation/worker</code> to the remote backend worker (<code className="font-mono">X-API-Key</code> stays server-only).{' '}
            <strong>Offline mode</strong> uses the deterministic in-browser engine &amp; recorded SUMO replay so every simulation feature works with zero server dependency.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Live SUMO Worker panel"
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Live Status Grid */}
      <div className="mt-3 grid gap-2 sm:grid-cols-4 text-[11px]">
        <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2">
          <div className="text-slate-500">Backend Engine</div>
          <div className="mt-0.5 font-mono font-bold text-slate-900">
            {offlineForced
              ? 'Local Browser'
              : sumoReady
                ? status?.sumo?.sumo_version || 'Eclipse SUMO'
                : online
                  ? 'PYTHON_PHYSICS_ENGINE'
                  : 'Local Fallback'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2">
          <div className="text-slate-500">TraCI / Network</div>
          <div className="mt-0.5 font-mono font-bold text-slate-900">
            {sumoReady
              ? `TraCI ${status?.sumo?.traci_version || 'ready'}`
              : status?.sumo?.network_ready
                ? `XML ready (${status.sumo.net_file || 'crossing.net.xml'})`
                : 'Offline'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2">
          <div className="text-slate-500">Probe Latency</div>
          <div className="mt-0.5 font-mono font-bold text-slate-900">
            {typeof status?.latency_ms === 'number' ? `${status.latency_ms} ms` : '—'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2">
          <div className="text-slate-500">Active View Mode</div>
          <div className="mt-0.5 font-mono font-bold text-slate-900">
            {activeLiveMode ? 'LIVE WORKER' : 'LOCAL / REPLAY'}
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Checking…' : 'Check Worker'}
        </button>

        <button
          type="button"
          onClick={onToggleOffline}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
            offlineForced
              ? 'bg-emerald-600 text-white hover:bg-emerald-500'
              : 'border border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          {offlineForced ? <Activity className="h-3.5 w-3.5" /> : <CloudOff className="h-3.5 w-3.5" />}
          {offlineForced ? 'Reconnect Online Worker' : 'Switch to Offline Mode'}
        </button>

        <button
          type="button"
          onClick={onRunSumoEpisode}
          disabled={!sumoReady || runningEpisode}
          title={
            sumoReady
              ? `Run real headless Eclipse SUMO + TraCI episode (seed=${seed}, ${durationS}s)`
              : 'Eclipse SUMO binary is not available on the worker yet — local deterministic fallback remains active.'
          }
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-600 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
        >
          <Play className="h-3.5 w-3.5" />
          {runningEpisode ? 'Running SUMO + TraCI…' : 'Run Real SUMO + TraCI Episode'}
        </button>

        <button
          type="button"
          onClick={onStartLivePython}
          disabled={!online || runningEpisode}
          title="Connect interactive controls (Start/Step/Pause/Reset) to the remote backend SimulationEngine"
          className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-600 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
        >
          <Cpu className="h-3.5 w-3.5" />
          Drive Remote Worker Engine
        </button>
      </div>

      {/* Diagnostic / Status Banner */}
      {(workerMessage || status?.reason || status?.sumo?.note) && (
        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-700">
          {workerMessage || (offlineForced ? 'Offline Mode enabled manually — running deterministic local simulation engine.' : status?.reason || status?.sumo?.note)}
        </div>
      )}
    </div>
  )
}
