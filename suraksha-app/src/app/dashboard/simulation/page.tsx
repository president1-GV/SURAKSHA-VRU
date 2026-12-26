'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import {
  Activity,
  AlertTriangle,
  Database,
  ExternalLink,
  Maximize2,
  Minimize2,
  Minus,
  Pause,
  Play,
  RotateCcw,
  Save,
  SkipForward,
  Square,
  Video,
} from 'lucide-react'
import { createClient } from '@/lib/client'
import {
  SIM_SCENARIOS,
  evaluateSimulationTimeline,
  type SimEvent,
  type SimFrameTelemetry,
  type SimRunStatus,
  type VisibilityCondition,
} from '@/lib/digital-twin-engine'
import type {
  AtmospherePreset,
  CameraPreset,
  PerfStats,
  RenderQuality,
} from '@/components/digital-twin/DigitalTwin3D'
import { TtcPetAndWhatIfPanel } from '@/components/digital-twin/TtcPetAndWhatIfPanel'
import { LiveSumoWorkerPanel, type WorkerStatusPayload } from '@/components/digital-twin/LiveSumoWorkerPanel'
import { CityEmergencyPanel } from '@/components/digital-twin/CityEmergencyPanel'
import { NetworkAndDatasetPanel } from '@/components/digital-twin/NetworkAndDatasetPanel'
import {
  AMBULANCE_ROUTE_TO_INCIDENT,
  BYPASS_DIVERSION_ROUTE,
  CITY_EMERGENCY_SCENARIOS,
  simulateCityEmergencyAt,
  type CityInterventions,
} from '@/lib/city-emergency-engine'
import {
  TRAFFIC_DEMAND_PRESETS,
  WEATHER_PHYSICS,
  evaluateNetworkTrafficAt,
  generateNetworkTrafficPlan,
  type TrafficDemandPreset,
  type WeatherPhysicsPreset,
} from '@/lib/city-road-network'

const DigitalTwin3D = dynamic(
  () => import('@/components/digital-twin/DigitalTwin3D').then((m) => m.DigitalTwin3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[480px] items-center justify-center rounded-2xl border border-slate-200 bg-slate-900 text-sm text-slate-300">
        Initializing Three.js 3D Indian-road Digital Twin…
      </div>
    ),
  }
)

interface SumoTraceFrame {
  step: number
  sim_time_s: number
  actor_count: number
  risk_state: 'NORMAL' | 'CAUTION' | 'HIGH_RISK' | 'DEGRADED' | 'UNKNOWN'
  incident_type: string
  ttc_seconds: number | null
  pet_seconds: number | null
  actors: Array<{ track_id: string; class_name: string; x: number; y: number; speed_mps: number; angle_deg: number }>
}

interface SumoTrace {
  engine_backend: string
  sumo_version: string
  traci_version: string
  duration_s: number
  dt_s: number
  frames_captured: number
  unique_tracks: number
  conflict_events_detected: number
  events: Array<{
    sim_time_s: number
    risk_level: string
    ttc_seconds: number | null
    pet_seconds: number | null
    involved_track_ids: string[]
    object_classes: string[]
    explanation: string
  }>
  frames: SumoTraceFrame[]
}

const ACTOR_COLORS: Record<string, string> = {
  pedestrian: '#f97316',
  motorcycle: '#ef4444',
  bicycle: '#22c55e',
  auto_rickshaw: '#eab308',
  car: '#3b82f6',
  bus: '#64748b',
}

function worldToIso(x: number, y: number, cx = 28): [number, number] {
  const dx = x - cx
  const sx = 460 + dx * 13.0 - y * 9.5
  const sy = 195 - y * 13.5 + dx * 1.15
  return [sx, sy]
}

function cleanIncident(raw: string): string {
  return raw
    .replace('pedestrian–two_wheeler conflict', 'Pedestrian–motorcycle conflict')
    .replace('two_wheeler–pedestrian conflict', 'Pedestrian–motorcycle conflict')
    .replace('car–two_wheeler conflict', 'Car–motorcycle conflict')
    .replace('bus–two_wheeler conflict', 'Bus–motorcycle conflict')
    .replace('auto_rickshaw–two_wheeler conflict', 'Auto-rickshaw–motorcycle conflict')
}

export default function DigitalTwinSimulationPage() {
  const [mode, setMode] = useState<'city_emergency' | 'interactive' | 'sumo_replay'>('city_emergency')
  const [cityScenarioId, setCityScenarioId] = useState('E01')
  const [cityTimeS, setCityTimeS] = useState(14.0)
  const [cityInterventions, setCityInterventions] = useState<CityInterventions>({
    speedBreaker: false,
    signalYield: false,
    reducedLimit30: false,
    greenCorridor: true,
  })
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null)
  const [showAmbulanceRoute, setShowAmbulanceRoute] = useState(true)
  const [showDiversionRoute, setShowDiversionRoute] = useState(true)
  const [showCongestionHeatmap, setShowCongestionHeatmap] = useState(true)
  const [demandPreset, setDemandPreset] = useState<TrafficDemandPreset>('normal')
  const [customVehicleCount, setCustomVehicleCount] = useState(36)
  const [weatherPreset, setWeatherPreset] = useState<WeatherPhysicsPreset>('clear_day')
  const [closedEdgeIds, setClosedEdgeIds] = useState<Set<string>>(() => new Set())
  const [followSelected, setFollowSelected] = useState(false)
  const [windowMode, setWindowMode] = useState<'normal' | 'maximized' | 'minimized'>('normal')
  const [scenarioId, setScenarioId] = useState('S04')
  const [randomSeed, setRandomSeed] = useState(42)
  const [simSpeed, setSimSpeed] = useState(1.0)
  const [pedFlow, setPedFlow] = useState(1.0)
  const [twoWheelerFlow, setTwoWheelerFlow] = useState(1.0)
  const [vehSpeedScale, setVehSpeedScale] = useState(1.0)
  const [visibility, setVisibility] = useState<VisibilityCondition>('CLEAR_DAY')
  const [ttcHighS, setTtcHighS] = useState(2.0)

  const [status, setStatus] = useState<SimRunStatus>('running')
  const [autoLoop, setAutoLoop] = useState(true)
  const [simTimeS, setSimTimeS] = useState(2.8)
  const [stepCount, setStepCount] = useState(14)
  const [events, setEvents] = useState<SimEvent[]>([])
  const [runId, setRunId] = useState('sim_S04_init')
  const runCounterRef = useRef(1)
  const [sumoTrace, setSumoTrace] = useState<SumoTrace | null>(null)
  const [liveSumoTrace, setLiveSumoTrace] = useState<SumoTrace | null>(null)
  const [sumoIdx, setSumoIdx] = useState(30) // Jump directly near peak pedestrian–motorcycle conflict (t=6.0s)
  const [workerOpen, setWorkerOpen] = useState(false)
  const [workerStatus, setWorkerStatus] = useState<WorkerStatusPayload | null>(null)
  const [workerLoading, setWorkerLoading] = useState(false)
  const [workerOfflineForced, setWorkerOfflineForced] = useState(false)
  const [workerRunningEpisode, setWorkerRunningEpisode] = useState(false)
  const [workerMessage, setWorkerMessage] = useState<string | null>(null)
  const [workerActiveLive, setWorkerActiveLive] = useState(false)
  const [remoteFrame, setRemoteFrame] = useState<SimFrameTelemetry | null>(null)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [renderMode, setRenderMode] = useState<'3d' | '25d'>('3d')
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('city_overview')
  const [showTrajectories, setShowTrajectories] = useState(true)
  const [showPredictedPaths, setShowPredictedPaths] = useState(true)
  const [showSignalCones, setShowSignalCones] = useState(true)
  const [showRelationColors, setShowRelationColors] = useState(false)
  const [showDistanceLine, setShowDistanceLine] = useState(true)
  const [showTrackLabels, setShowTrackLabels] = useState(true)
  const [atmosphere, setAtmosphere] = useState<AtmospherePreset>('auto')
  const [quality, setQuality] = useState<RenderQuality>('medium')
  const [perfStats, setPerfStats] = useState<PerfStats | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const heroRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setWindowMode((prev) => (prev === 'maximized' ? 'normal' : prev))
      }
    }
    document.addEventListener('fullscreenchange', onFsChange)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  function toggleFullscreen() {
    if (!heroRef.current) return
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {})
    } else {
      setWindowMode('normal')
      heroRef.current.requestFullscreen().catch(() => {
        // Fallback cleanly to CSS maximized viewport if native Fullscreen API is blocked
        setWindowMode((prev) => (prev === 'maximized' ? 'normal' : 'maximized'))
      })
    }
  }

  function toggleEdgeClosure(edgeId: string) {
    setClosedEdgeIds((prev) => {
      const next = new Set(prev)
      if (next.has(edgeId)) next.delete(edgeId)
      else next.add(edgeId)
      return next
    })
  }

  const spec = useMemo(
    () => SIM_SCENARIOS.find((s) => s.scenarioId === scenarioId) ?? SIM_SCENARIOS[3],
    [scenarioId]
  )

  useEffect(() => {
    fetch('/pipeline/digital_twin_telemetry.json', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: SumoTrace | null) => {
        if (!d?.frames?.length) return
        setSumoTrace(d)
        const pedIdx = d.frames.findIndex(
          (f) => f.risk_state === 'HIGH_RISK' && f.incident_type.toLowerCase().includes('pedestrian')
        )
        setSumoIdx(pedIdx >= 0 ? pedIdx : Math.floor(d.frames.length / 2))
      })
      .catch(() => setSumoTrace(null))
  }, [])

  async function probeWorkerStatus() {
    setWorkerLoading(true)
    try {
      const r = await fetch('/api/simulation/worker', { cache: 'no-store' })
      if (!r.ok) {
        setWorkerStatus({
          worker_online: false,
          worker_mode: 'OFFLINE',
          configured: false,
          reason: `Worker check returned HTTP ${r.status}. Falling back to local offline simulation engine.`,
        })
        return
      }
      const d = (await r.json()) as WorkerStatusPayload
      setWorkerStatus(d)
      if (!d.worker_online) {
        setWorkerActiveLive(false)
        setRemoteFrame(null)
      }
    } catch {
      setWorkerStatus({
        worker_online: false,
        worker_mode: 'OFFLINE',
        configured: false,
        reason: 'Network unavailable — running in Offline Local Simulation Mode.',
      })
      setWorkerActiveLive(false)
      setRemoteFrame(null)
    } finally {
      setWorkerLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    fetch('/api/simulation/worker', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: WorkerStatusPayload | null) => {
        if (!active) return
        if (!d) {
          setWorkerStatus({
            worker_online: false,
            worker_mode: 'OFFLINE',
            configured: false,
            reason: 'Worker endpoint unavailable — running in Offline Local Simulation Mode.',
          })
          setWorkerActiveLive(false)
          setRemoteFrame(null)
          return
        }
        setWorkerStatus(d)
        if (!d.worker_online) {
          setWorkerActiveLive(false)
          setRemoteFrame(null)
        }
      })
      .catch(() => {
        if (!active) return
        setWorkerStatus({
          worker_online: false,
          worker_mode: 'OFFLINE',
          configured: false,
          reason: 'Network unavailable — running in Offline Local Simulation Mode.',
        })
        setWorkerActiveLive(false)
        setRemoteFrame(null)
      })
    return () => {
      active = false
    }
  }, [])

  async function runLiveSumoEpisode() {
    if (workerOfflineForced) {
      setWorkerMessage('Offline Mode is enabled manually. Click "Reconnect Online Worker" first.')
      return
    }
    setWorkerRunningEpisode(true)
    setWorkerMessage('Executing real headless Eclipse SUMO + TraCI episode on backend worker…')
    try {
      const r = await fetch('/api/simulation/worker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'run-sumo', seed: randomSeed, duration_s: 14, dt_s: 0.2 }),
      })
      const d = await r.json()
      if (!r.ok) {
        setWorkerMessage(`Worker returned HTTP ${r.status}: ${d?.error || d?.detail || 'SUMO run unavailable'}. Staying on local offline simulation.`)
        return
      }
      if (!d?.frames?.length) {
        setWorkerMessage('Worker returned no frames. Staying on local offline simulation.')
        return
      }
      setLiveSumoTrace(d as SumoTrace)
      setRemoteFrame(null)
      setWorkerActiveLive(true)
      setMode('sumo_replay')
      setCameraPreset('iso_sumo')
      setSumoIdx(0)
      setStatus('running')
      setWorkerMessage(`Live SUMO + TraCI episode completed: ${d.frames_captured} frames, ${d.unique_tracks} tracks, ${d.conflict_events_detected} conflicts (${d.wall_time_s}s wall time).`)
    } catch {
      setWorkerMessage('Could not reach live worker — fell back cleanly to local offline simulation.')
    } finally {
      setWorkerRunningEpisode(false)
    }
  }

  function mapRemoteFrameToTelemetry(raw: Record<string, unknown>): SimFrameTelemetry {
    const actorsRaw = Array.isArray(raw.actors) ? raw.actors : []
    const eventsRaw = Array.isArray(raw.events) ? raw.events : []
    const sigRaw = (raw.signal_state as Record<string, unknown>) || {}
    return {
      runId: String(raw.run_id ?? 'remote_sim'),
      scenarioId: String(raw.scenario_id ?? scenarioId),
      scenarioTitle: String(raw.scenario_title ?? `Live Worker (${scenarioId})`),
      indianContext: String(raw.indian_context ?? 'Remote Python Physics Worker'),
      dataSource: 'LIVE REMOTE WORKER',
      engineBackend: raw.engine_backend === 'SUMO_TRACI' ? 'SUMO_TRACI' : 'BROWSER_SIMULATION_ENGINE',
      status: (raw.status as SimRunStatus) ?? 'running',
      simTimeS: Number(raw.sim_time_s ?? 0),
      durationS: Number(raw.duration_s ?? spec.defaultDurationS),
      stepCount: Number(raw.step_count ?? 0),
      visibility: (raw.visibility as VisibilityCondition) ?? visibility,
      conflictDetected: Boolean(raw.conflict_detected),
      incidentType: String(raw.incident_type ?? 'Monitoring traffic'),
      riskState: (raw.risk_state as SimFrameTelemetry['riskState']) ?? 'NORMAL',
      riskStateLabel: String(raw.risk_state_label ?? 'Normal'),
      alertStatus: (raw.alert_status as SimFrameTelemetry['alertStatus']) ?? 'None',
      ttcSeconds: typeof raw.ttc_seconds === 'number' ? raw.ttc_seconds : null,
      petSeconds: typeof raw.pet_seconds === 'number' ? raw.pet_seconds : null,
      minimumSeparationM: typeof raw.minimum_separation_m === 'number' ? raw.minimum_separation_m : null,
      confidence: Number(raw.confidence ?? 0.9),
      reasonCodes: Array.isArray(raw.reason_codes) ? raw.reason_codes.map(String) : [],
      explanation: String(raw.explanation ?? 'Live frame computed by remote backend worker.'),
      latencyMs: Number(raw.latency_ms ?? 0),
      signalState: {
        ewPhase: (sigRaw.ew_phase as 'GREEN' | 'YELLOW' | 'RED') ?? 'GREEN',
        nsPhase: (sigRaw.ns_phase as 'GREEN' | 'YELLOW' | 'RED') ?? 'RED',
        timeRemainingS: Number(sigRaw.time_remaining_s ?? 0),
      },
      occlusionEnabled: Boolean(raw.occlusion_enabled),
      crossingXM: Number(raw.crossing_x_m ?? 28),
      actors: actorsRaw.map((aRaw) => {
        const a = aRaw as Record<string, unknown>
        return {
          id: String(a.id ?? a.track_id ?? ''),
          trackId: String(a.track_id ?? ''),
          className: (a.class_name as SimFrameTelemetry['actors'][number]['className']) ?? 'car',
          x: Number(a.x ?? 0),
          y: Number(a.y ?? 0),
          vx: Number(a.vx ?? 0),
          vy: Number(a.vy ?? 0),
          speedMps: Number(a.speed_mps ?? 0),
          headingDeg: Number(a.heading_deg ?? 0),
          confidence: Number(a.confidence ?? 0.9),
          occluded: Boolean(a.occluded),
          yielding: Boolean(a.yielding),
          idSwitched: Boolean(a.id_switched),
          trajectory: Array.isArray(a.trajectory) ? (a.trajectory as Array<[number, number]>) : [],
          predictedPath: Array.isArray(a.predicted_path)
            ? (a.predicted_path as Array<{ horizon_s?: number; horizonS?: number; x: number; y: number }>).map((p) => ({
                horizonS: Number(p.horizonS ?? p.horizon_s ?? 0),
                x: Number(p.x ?? 0),
                y: Number(p.y ?? 0),
              }))
            : [],
        }
      }),
      events: eventsRaw.map((eRaw, i) => {
        const e = eRaw as Record<string, unknown>
        return {
          eventId: String(e.event_id ?? `remote_ev_${i}`),
          simTimeS: Number(e.sim_time_s ?? 0),
          incidentType: String(e.incident_type ?? 'Conflict'),
          riskState: (e.risk_state as SimEvent['riskState']) ?? 'HIGH_RISK',
          alertStatus: (e.alert_status as SimEvent['alertStatus']) ?? 'Generated',
          ttcSeconds: typeof e.ttc_seconds === 'number' ? e.ttc_seconds : null,
          petSeconds: typeof e.pet_seconds === 'number' ? e.pet_seconds : null,
          minSeparationM: typeof e.min_separation_m === 'number' ? e.min_separation_m : null,
          confidence: Number(e.confidence ?? 0.9),
          reasonCodes: Array.isArray(e.reason_codes) ? e.reason_codes.map(String) : [],
          trackIds: Array.isArray(e.track_ids) ? e.track_ids.map(String) : [],
        }
      }),
    }
  }

  async function startLiveWorkerEngine() {
    if (workerOfflineForced) {
      setWorkerMessage('Offline Mode is enabled manually. Reconnect online first.')
      return
    }
    setWorkerLoading(true)
    setWorkerMessage(`Starting ${scenarioId} on remote backend worker…`)
    try {
      const r = await fetch('/api/simulation/worker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'start',
          scenario_id: scenarioId,
          random_seed: randomSeed,
          sim_speed: simSpeed,
          pedestrian_flow: pedFlow,
          two_wheeler_flow: twoWheelerFlow,
          vehicle_speed_scale: vehSpeedScale,
          visibility,
          ttc_high_s: ttcHighS,
          ttc_medium_s: Math.max(4.0, ttcHighS + 0.5),
          duration_s: spec.defaultDurationS,
        }),
      })
      const d = await r.json()
      if (!r.ok) {
        setWorkerMessage(`Worker rejected start (HTTP ${r.status}): ${d?.error || d?.detail || 'fallback active'}. Using local offline engine.`)
        return
      }
      setRemoteFrame(mapRemoteFrameToTelemetry(d as Record<string, unknown>))
      setLiveSumoTrace(null)
      setWorkerActiveLive(true)
      setMode('interactive')
      setCameraPreset('iso_sumo')
      setStatus('running')
      setWorkerMessage(`Connected to live remote backend worker (${scenarioId}) — auto-running frame-by-frame. Click Pause anytime or Switch to Offline Mode.`)
    } catch {
      setWorkerMessage('Worker unreachable — using deterministic local offline engine.')
    } finally {
      setWorkerLoading(false)
    }
  }

  function handleToggleOfflineWorker() {
    setWorkerOfflineForced((prev) => {
      const next = !prev
      if (next) {
        setWorkerActiveLive(false)
        setRemoteFrame(null)
        setLiveSumoTrace(null)
        setWorkerMessage('Switched to Offline Mode — running deterministic local simulation with zero backend calls.')
      } else {
        setWorkerMessage('Reconnecting to remote backend worker…')
        void probeWorkerStatus()
      }
      return next
    })
  }

  const citySnapshot = useMemo(
    () => simulateCityEmergencyAt(cityScenarioId, cityTimeS, cityInterventions, randomSeed),
    [cityScenarioId, cityTimeS, cityInterventions, randomSeed]
  )
  const targetNetworkVehicles = demandPreset === 'custom'
    ? customVehicleCount
    : TRAFFIC_DEMAND_PRESETS[demandPreset].vehicleCount
  const networkPlans = useMemo(
    () => generateNetworkTrafficPlan(targetNetworkVehicles, randomSeed, closedEdgeIds),
    [targetNetworkVehicles, randomSeed, closedEdgeIds]
  )
  const networkFrame = useMemo(
    () => evaluateNetworkTrafficAt(networkPlans, cityTimeS, weatherPreset, closedEdgeIds),
    [networkPlans, cityTimeS, weatherPreset, closedEdgeIds]
  )
  const allCityActors = useMemo(
    () => [...citySnapshot.actors, ...networkFrame.actors],
    [citySnapshot.actors, networkFrame.actors]
  )
  const selectedCityActor = useMemo(
    () => (selectedTrackId ? allCityActors.find((a) => a.trackId === selectedTrackId) ?? null : null),
    [allCityActors, selectedTrackId]
  )

  // Keep timer advancing & auto-looping cleanly when playing
  const timerRef = useRef<number | null>(null)
  const workerStepInFlightRef = useRef(false)
  useEffect(() => {
    if (status !== 'running') return
    const ms = workerActiveLive && !workerOfflineForced
      ? Math.max(400, Math.round(600 / simSpeed))
      : Math.max(60, Math.round(200 / simSpeed))
    timerRef.current = window.setInterval(() => {
      if (mode === 'city_emergency') {
        const sc = CITY_EMERGENCY_SCENARIOS.find((s) => s.scenarioId === cityScenarioId) ?? CITY_EMERGENCY_SCENARIOS[0]
        setCityTimeS((t) => {
          const next = Number((t + 0.4).toFixed(1))
          if (next >= sc.durationS) {
            if (autoLoop) return 0
            setStatus('completed')
            return sc.durationS
          }
          return next
        })
      } else if (mode === 'sumo_replay') {
        const activeTrace = liveSumoTrace ?? sumoTrace
        setSumoIdx((prev) => {
          const max = (activeTrace?.frames.length ?? 1) - 1
          if (prev >= max) {
            if (autoLoop) return 0
            setStatus('completed')
            return max
          }
          return prev + 1
        })
      } else if (workerActiveLive && !workerOfflineForced) {
        if (workerStepInFlightRef.current) return
        workerStepInFlightRef.current = true
        void fetch('/api/simulation/worker', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'step', steps: 1 }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (!d) return
            const mapped = mapRemoteFrameToTelemetry(d as Record<string, unknown>)
            setRemoteFrame(mapped)
            if (mapped.status === 'completed') {
              if (autoLoop) {
                void fetch('/api/simulation/worker', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ action: 'reset' }),
                })
                  .then((rr) => (rr.ok ? rr.json() : null))
                  .then((rd) => {
                    if (rd) setRemoteFrame(mapRemoteFrameToTelemetry(rd as Record<string, unknown>))
                  })
                  .catch(() => {})
              } else {
                setStatus('completed')
              }
            }
          })
          .catch(() => {
            setWorkerActiveLive(false)
            setRemoteFrame(null)
            setWorkerMessage('Lost connection to live worker — seamlessly continuing in local offline auto-run mode.')
          })
          .finally(() => {
            workerStepInFlightRef.current = false
          })
      } else {
        setSimTimeS((t) => {
          const next = Number((t + 0.2).toFixed(1))
          if (next >= spec.defaultDurationS) {
            if (autoLoop) {
              setStepCount(0)
              setEvents([])
              return 0
            }
            setStatus('completed')
            return spec.defaultDurationS
          }
          return next
        })
        setStepCount((c) => c + 1)
      }
    }, ms)
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current)
    }
  }, [status, autoLoop, simSpeed, mode, cityScenarioId, sumoTrace, liveSumoTrace, workerActiveLive, workerOfflineForced, spec.defaultDurationS])

  const interactiveFrame: SimFrameTelemetry = useMemo(
    () =>
      evaluateSimulationTimeline(
        { scenarioId, randomSeed, pedestrianFlow: pedFlow, twoWheelerFlow, vehicleSpeedScale: vehSpeedScale, visibility, ttcHighS },
        simTimeS,
        stepCount,
        status,
        runId,
        events
      ),
    [scenarioId, randomSeed, pedFlow, twoWheelerFlow, vehSpeedScale, visibility, ttcHighS, simTimeS, stepCount, status, runId, events]
  )

  useEffect(() => {
    if (mode === 'interactive' && interactiveFrame.events.length !== events.length) {
      const t = window.setTimeout(() => setEvents(interactiveFrame.events), 0)
      return () => window.clearTimeout(t)
    }
  }, [mode, interactiveFrame.events, events.length])

  // Unified telemetry view for the exact red-circled card
  const activeView = useMemo(() => {
    if (mode === 'city_emergency') {
      const sc = CITY_EMERGENCY_SCENARIOS.find((s) => s.scenarioId === cityScenarioId) ?? CITY_EMERGENCY_SCENARIOS[0]
      const isHigh = citySnapshot.riskState === 'HIGH_RISK' || citySnapshot.riskState === 'COLLISION'
      return {
        crossingX: 0,
        status,
        conflictDetected: isHigh,
        incidentType: citySnapshot.incidentOccurred
          ? `${sc.primaryActorClass === 'car' ? 'Car' : 'Motorcycle'}–pedestrian collision (simulated)`
          : citySnapshot.avoidanceSucceeded
            ? 'Avoidance / near-miss cleared'
            : citySnapshot.stage.replace(/_/g, ' '),
        riskState: citySnapshot.riskState === 'COLLISION' || citySnapshot.riskState === 'NEAR_MISS' ? 'HIGH_RISK' : citySnapshot.riskState,
        riskStateLabel: citySnapshot.riskState.replace(/_/g, ' '),
        dataSource: 'Indian City Emergency Twin',
        dataSourceDetail: `${sc.scenarioId} · ${citySnapshot.stage.replace(/_/g, ' ')}`,
        alertStatus: citySnapshot.metrics.alertGeneratedTimeS !== null ? 'Generated (SIM)' : 'None',
        ttcSeconds: citySnapshot.ttcSeconds,
        petSeconds: citySnapshot.petSeconds,
        minSepM: citySnapshot.minSeparationM,
        confidence: 0.94,
        simTimeS: citySnapshot.simTimeS,
        durationS: citySnapshot.durationS,
        latencyMs: 1.8,
        visibility: (sc.weather === 'RAIN' ? 'HEAVY_RAIN' : sc.weather === 'NIGHT' ? 'NIGHT_LOW_LIGHT' : 'CLEAR_DAY') as VisibilityCondition,
        cameraFailure: false,
        occlusionEnabled: sc.occlusionBus,
        ewPhase: (citySnapshot.closureActive ? 'RED' : citySnapshot.simTimeS % 12 < 8.5 ? 'GREEN' : 'YELLOW') as 'GREEN' | 'YELLOW' | 'RED',
        actors: allCityActors.map((a) => ({
          trackId: a.trackId,
          className: a.className,
          x: a.x,
          y: a.y,
          headingDeg: a.headingDeg,
          speedMps: a.speedMps,
          trajectory: a.trajectory,
          predictedPath: a.predictedPath,
          occluded: a.occluded,
          yielding: a.yielding,
          incidentAffected: a.incidentAffected,
          emergencyLightsOn: a.emergencyLightsOn,
        })),
        events: citySnapshot.events.map((e) => ({
          eventId: e.eventId,
          simTimeS: e.simTimeS,
          incidentType: e.title,
          riskState: (e.severity === 'critical' ? 'HIGH_RISK' : e.severity === 'warning' ? 'CAUTION' : 'NORMAL') as 'HIGH_RISK' | 'CAUTION' | 'NORMAL',
          alertStatus: (e.severity === 'critical' ? 'Generated' : 'None') as 'Generated' | 'None',
          ttcSeconds: citySnapshot.minTtcS,
          petSeconds: citySnapshot.petSeconds,
          minSeparationM: citySnapshot.minSeparationM,
          confidence: 0.94,
          reasonCodes: [e.stage],
          trackIds: citySnapshot.involvedTrackIds,
        })),
        explanation: citySnapshot.explanation,
      }
    }
    const activeSumoTrace = liveSumoTrace ?? sumoTrace
    if (mode === 'sumo_replay' && activeSumoTrace && activeSumoTrace.frames[sumoIdx]) {
      const fr = activeSumoTrace.frames[sumoIdx]
      const isHigh = fr.risk_state === 'HIGH_RISK'
      const isLiveSumo = Boolean(liveSumoTrace)
      return {
        crossingX: 40,
        status,
        conflictDetected: isHigh,
        incidentType: cleanIncident(fr.incident_type),
        riskState: fr.risk_state,
        riskStateLabel: isHigh ? 'High risk' : fr.risk_state === 'CAUTION' ? 'Caution' : 'Normal',
        dataSource: isLiveSumo ? 'LIVE SUMO WORKER' : 'RECORDED SUMO SIMULATION',
        dataSourceDetail: `${isLiveSumo ? 'Live' : 'Recorded'} ${activeSumoTrace.sumo_version} + TraCI ${activeSumoTrace.traci_version}`,
        alertStatus: isHigh ? 'Generated' : 'None',
        ttcSeconds: fr.ttc_seconds,
        petSeconds: fr.pet_seconds,
        minSepM: null as number | null,
        confidence: 0.95,
        simTimeS: fr.sim_time_s,
        durationS: activeSumoTrace.duration_s,
        latencyMs: 1.4,
        visibility: 'CLEAR_DAY' as VisibilityCondition,
        cameraFailure: false,
        occlusionEnabled: false,
        ewPhase: 'GREEN' as const,
        actors: fr.actors.map((a) => ({
          trackId: a.track_id,
          className: a.class_name,
          x: a.x,
          y: a.y,
          headingDeg: -a.angle_deg + 90,
          speedMps: a.speed_mps,
          trajectory: [] as Array<[number, number]>,
          predictedPath: [] as Array<{ horizonS: number; x: number; y: number }>,
          occluded: false,
        })),
        events: activeSumoTrace.events.map((e, idx) => ({
          eventId: `sumo_ev_${idx}`,
          simTimeS: e.sim_time_s,
          incidentType: cleanIncident(`${e.object_classes.join('–')} conflict`),
          riskState: 'HIGH_RISK' as const,
          alertStatus: 'Generated' as const,
          ttcSeconds: e.ttc_seconds,
          petSeconds: e.pet_seconds,
          minSeparationM: null,
          confidence: 0.95,
          reasonCodes: ['SUMO_TRACI_TRACK', ...(e.ttc_seconds !== null ? ['TTC_BELOW_HIGH_THRESHOLD'] : []), ...(e.pet_seconds !== null ? ['PET_BELOW_HIGH_THRESHOLD'] : [])],
          trackIds: e.involved_track_ids,
        })),
        explanation: isHigh
          ? `${isLiveSumo ? 'Live backend' : 'Recorded'} Eclipse SUMO + TraCI trace evaluated by cv_engine RiskEngine (TTC ${fr.ttc_seconds !== null ? `${fr.ttc_seconds.toFixed(2)}s` : '—'}, PET ${fr.pet_seconds !== null ? `${fr.pet_seconds.toFixed(2)}s` : '—'}).`
          : `Monitoring ${isLiveSumo ? 'live' : 'recorded'} Eclipse SUMO + TraCI trajectories through zebra crosswalk conflict zone.`,
      }
    }

    const activeInteractiveFrame = workerActiveLive && remoteFrame ? remoteFrame : interactiveFrame
    return {
      crossingX: activeInteractiveFrame.crossingXM,
      status: activeInteractiveFrame.status,
      conflictDetected: activeInteractiveFrame.conflictDetected,
      incidentType: activeInteractiveFrame.incidentType,
      riskState: activeInteractiveFrame.riskState,
      riskStateLabel: activeInteractiveFrame.riskStateLabel,
      dataSource: workerActiveLive && remoteFrame ? 'LIVE WORKER (PYTHON ENGINE)' : 'INTERACTIVE SIMULATION',
      dataSourceDetail: workerActiveLive && remoteFrame
        ? `Remote Railway worker · ${activeInteractiveFrame.scenarioId}`
        : 'Deterministic in-browser engine (S01–S25)',
      alertStatus: activeInteractiveFrame.alertStatus,
      ttcSeconds: activeInteractiveFrame.ttcSeconds,
      petSeconds: activeInteractiveFrame.petSeconds,
      minSepM: activeInteractiveFrame.minimumSeparationM,
      confidence: activeInteractiveFrame.confidence,
      simTimeS: activeInteractiveFrame.simTimeS,
      durationS: activeInteractiveFrame.durationS,
      latencyMs: activeInteractiveFrame.latencyMs,
      visibility: activeInteractiveFrame.visibility,
      cameraFailure: spec.cameraFailure,
      occlusionEnabled: spec.occlusionEnabled,
      ewPhase: activeInteractiveFrame.signalState.ewPhase,
      actors: activeInteractiveFrame.actors.map((a) => ({
        trackId: a.trackId,
        className: a.className,
        x: a.x,
        y: a.y,
        headingDeg: a.headingDeg,
        speedMps: a.speedMps,
        trajectory: a.trajectory,
        predictedPath: a.predictedPath,
        occluded: a.occluded,
        yielding: a.yielding,
      })),
      events: activeInteractiveFrame.events,
      explanation: activeInteractiveFrame.explanation,
    }
  }, [mode, citySnapshot, cityScenarioId, sumoTrace, liveSumoTrace, sumoIdx, status, interactiveFrame, remoteFrame, workerActiveLive, spec])

  function handleJumpToStage(stageIdx: number) {
    // Deterministically jump to the timestamp corresponding to the requested lifecycle stage
    const stageMap: Record<number, number> = {
      0: 0.6,
      1: 2.2,
      2: 3.4,
      3: 4.0,
      4: 5.4,
      5: 8.4,
      6: 12.2,
      7: 16.5,
      8: 31.0,
    }
    setCityTimeS(stageMap[stageIdx] ?? 0)
    setStatus('paused')
    if (stageIdx === 3 || stageIdx === 4) setCameraPreset('accident_scene')
    else if (stageIdx === 5) setCameraPreset('ambulance_follow')
    else if (stageIdx === 6) setCameraPreset('congestion_view')
    else if (stageIdx === 7) setCameraPreset('accident_scene')
    else if (stageIdx === 0 || stageIdx === 8) setCameraPreset('city_overview')
  }

  function handleSelectScenario(nextId: string) {
    const nextSpec = SIM_SCENARIOS.find((s) => s.scenarioId === nextId) ?? SIM_SCENARIOS[3]
    setMode('interactive')
    setWorkerActiveLive(false)
    setRemoteFrame(null)
    setLiveSumoTrace(null)
    setScenarioId(nextId)
    setVisibility(nextSpec.visibility)
    setSimTimeS(0)
    setStepCount(0)
    setEvents([])
    runCounterRef.current += 1
    setRunId(`sim_${nextId}_r${runCounterRef.current}`)
    setStatus('running')
    setSaveMessage(null)
  }

  function handleReset() {
    if (mode === 'city_emergency') {
      setCityTimeS(0)
      setStatus('paused')
      setSelectedTrackId(null)
    } else if (mode === 'sumo_replay') {
      setSumoIdx(0)
      setStatus('paused')
    } else if (workerActiveLive && !workerOfflineForced) {
      void fetch('/api/simulation/worker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset' }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d) setRemoteFrame(mapRemoteFrameToTelemetry(d as Record<string, unknown>))
        })
        .catch(() => setWorkerMessage('Worker reset failed — switch to Offline Mode or retry.'))
      setStatus('paused')
    } else {
      setSimTimeS(0)
      setStepCount(0)
      setEvents([])
      runCounterRef.current += 1
      setRunId(`sim_${scenarioId}_r${runCounterRef.current}`)
      setStatus('idle')
    }
    setSaveMessage(null)
  }

  function handleStep() {
    setStatus('paused')
    if (mode === 'city_emergency') {
      const sc = CITY_EMERGENCY_SCENARIOS.find((s) => s.scenarioId === cityScenarioId) ?? CITY_EMERGENCY_SCENARIOS[0]
      setCityTimeS((t) => Math.min(sc.durationS, Number((t + 0.4).toFixed(1))))
    } else if (mode === 'sumo_replay') {
      const activeTrace = liveSumoTrace ?? sumoTrace
      setSumoIdx((prev) => Math.min((activeTrace?.frames.length ?? 1) - 1, prev + 1))
    } else if (workerActiveLive && !workerOfflineForced) {
      void fetch('/api/simulation/worker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'step', steps: 1 }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d) setRemoteFrame(mapRemoteFrameToTelemetry(d as Record<string, unknown>))
          else setWorkerMessage('Worker unreachable during Step — switch to Offline Mode to keep stepping locally.')
        })
        .catch(() => setWorkerMessage('Worker unreachable during Step — switch to Offline Mode to keep stepping locally.'))
    } else {
      setSimTimeS((t) => Math.min(spec.defaultDurationS, Number((t + 0.2).toFixed(1))))
      setStepCount((c) => c + 1)
    }
  }

  async function saveRunToSupabase() {
    setSaving(true)
    setSaveMessage(null)
    try {
      const supabase = createClient()
      const { data: userRes } = await supabase.auth.getUser()
      if (!userRes.user) {
        setSaveMessage('Sign in required to persist simulation runs.')
        return
      }
      const runCode = `${mode === 'city_emergency' ? cityScenarioId : mode === 'sumo_replay' ? 'sumo_traci' : scenarioId}_${Date.now()}`
      const { data: runRow, error: runErr } = await supabase
        .from('simulation_runs')
        .insert({
          run_code: runCode,
          scenario_id: mode === 'city_emergency' ? cityScenarioId : mode === 'sumo_replay' ? 'S04' : scenarioId,
          engine_backend: mode === 'city_emergency' ? 'CITY_EMERGENCY_DIGITAL_TWIN' : mode === 'sumo_replay' ? 'SUMO_TRACI' : 'BROWSER_SIMULATION_ENGINE',
          processing_mode: 'SIMULATION',
          random_seed: randomSeed,
          sim_duration_s: activeView.simTimeS,
          steps_executed: mode === 'city_emergency' ? Math.round(cityTimeS / 0.2) : mode === 'sumo_replay' ? sumoIdx + 1 : stepCount,
          highest_risk_state: activeView.events.some((e) => e.riskState === 'HIGH_RISK') ? 'HIGH_RISK' : activeView.riskState,
          conflict_events_count: activeView.events.length,
          config: mode === 'city_emergency'
            ? { mode, cityInterventions, closure: citySnapshot.metrics.roadClosureStatus }
            : { mode, visibility, pedFlow, twoWheelerFlow, vehSpeedScale, ttcHighS },
          summary: mode === 'city_emergency'
            ? { incident_type: activeView.incidentType, emergency_metrics: citySnapshot.metrics }
            : { incident_type: activeView.incidentType, data_source: activeView.dataSourceDetail },
          created_by: userRes.user.id,
        })
        .select('id')
        .single()
      if (runErr || !runRow) throw new Error(runErr?.message ?? 'Failed to insert simulation_runs')

      if (activeView.events.length > 0) {
        const rows = activeView.events.slice(0, 15).map((ev) => ({
          simulation_run_id: runRow.id,
          sim_time_s: ev.simTimeS,
          incident_type: ev.incidentType,
          risk_state: ev.riskState,
          alert_status: ev.alertStatus,
          ttc_seconds: ev.ttcSeconds,
          pet_seconds: ev.petSeconds,
          min_separation_m: ev.minSeparationM,
          confidence: ev.confidence,
          involved_track_ids: ev.trackIds,
          reason_codes: ev.reasonCodes,
        }))
        const { error: evErr } = await supabase.from('simulation_events').insert(rows)
        if (evErr) throw new Error(evErr.message)
      }
      setSaveMessage(`Saved SIMULATION run (${runCode}) with ${Math.min(15, activeView.events.length)} events to Supabase (kept separate from real risk_events).`)
    } catch (e) {
      setSaveMessage(`Error: ${e instanceof Error ? e.message : 'Unable to save simulation run'}`)
    } finally {
      setSaving(false)
    }
  }

  const cx = activeView.crossingX
  const statusPillLabel =
    activeView.status === 'running'
      ? 'Simulation running'
      : activeView.status === 'paused'
        ? 'Simulation paused'
        : activeView.status === 'completed'
          ? 'Simulation completed'
          : 'Simulation stopped'

  return (
    <div className="space-y-6">
      {/* Page Title & Mode Switch */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">SURAKSHA-VRU Digital Twin</h1>
            <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-violet-800">
              SIMULATION ONLY
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Interactive Indian-style intersection microsimulation driven by real <strong>Eclipse SUMO 1.29 + TraCI</strong> telemetry and our{' '}
            <strong>TTC / PET / RiskEngine</strong>. Never disguised as live CCTV.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1 text-xs font-semibold shadow-sm">
            <button
              onClick={() => { setMode('city_emergency'); setCameraPreset('city_overview'); setStatus('running') }}
              className={`rounded-lg px-3 py-1.5 transition-colors ${mode === 'city_emergency' ? 'bg-red-700 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
            >
              City Emergency (9-Stage)
            </button>
            <button
              onClick={() => { setMode('sumo_replay'); setCameraPreset('iso_sumo'); setStatus('running') }}
              className={`rounded-lg px-3 py-1.5 transition-colors ${mode === 'sumo_replay' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
            >
              Recorded SUMO Replay
            </button>
            <button
              onClick={() => { setMode('interactive'); setCameraPreset('iso_sumo'); setStatus('running') }}
              className={`rounded-lg px-3 py-1.5 transition-colors ${mode === 'interactive' ? 'bg-teal-700 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
            >
              Interactive S01–S25
            </button>
          </div>
          <button
            type="button"
            onClick={() => setWorkerOpen((v) => !v)}
            title="Open Live SUMO / TraCI Worker controls (supports Online & Offline modes)"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[10px] font-semibold transition-colors ${
              workerOfflineForced
                ? 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
                : workerStatus?.worker_online && workerStatus.sumo?.sumo_available
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  : workerStatus?.worker_online
                    ? 'border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100'
                    : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                workerOfflineForced
                  ? 'bg-slate-400'
                  : workerStatus?.worker_online && workerStatus.sumo?.sumo_available
                    ? 'bg-emerald-500 animate-pulse'
                    : workerStatus?.worker_online
                      ? 'bg-sky-500'
                      : workerLoading
                        ? 'bg-amber-400 animate-pulse'
                        : 'bg-amber-500'
              }`}
            />
            {workerOfflineForced
              ? 'SUMO Worker: Offline Mode'
              : workerLoading && !workerStatus
                ? 'SUMO Worker: Checking…'
                : workerStatus?.worker_online && workerStatus.sumo?.sumo_available
                  ? 'Live SUMO Worker: Online'
                  : workerStatus?.worker_online
                    ? 'Live Worker: Python Online'
                    : 'SUMO Worker: Offline (Local)'}
          </button>
        </div>
      </div>

      {/* Expandable Live SUMO Worker Control Panel (Online & Offline modes) */}
      <LiveSumoWorkerPanel
        open={workerOpen}
        status={workerStatus}
        loading={workerLoading}
        runningEpisode={workerRunningEpisode}
        offlineForced={workerOfflineForced}
        activeLiveMode={workerActiveLive}
        workerMessage={workerMessage}
        durationS={14}
        seed={randomSeed}
        onClose={() => setWorkerOpen(false)}
        onRefresh={() => void probeWorkerStatus()}
        onToggleOffline={handleToggleOfflineWorker}
        onRunSumoEpisode={() => void runLiveSumoEpisode()}
        onStartLivePython={() => void startLiveWorkerEngine()}
      />

      {/* HERO 3D DIGITAL TWIN CARD (Supports Normal / Maximized / Minimized / Fullscreen!) */}
      <section
        ref={heroRef}
        className={`overflow-hidden border border-slate-800 bg-slate-950 text-white shadow-xl ${
          windowMode === 'maximized'
            ? 'fixed inset-0 z-50 flex flex-col rounded-none'
            : 'rounded-2xl'
        }`}
      >
        {/* Camera Preset & Scientific Overlay Toolbar */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/90 px-4 py-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1">
            {([
              ['city_overview', 'City Overview'],
              ['iso_sumo', 'SUMO 3D Iso'],
              ['street_crossing', 'Street'],
              ['pedestrian_pov', 'Ped POV'],
              ['driver_hud', 'Driver HUD'],
              ['mumbai_cctv', 'CCTV'],
              ['accident_scene', 'Accident'],
              ['ambulance_follow', 'Ambulance'],
              ['congestion_view', 'Congestion'],
              ['hospital_view', 'Hospital'],
              ['top_down', 'Top-Down'],
              ['free_orbit', 'Orbit'],
            ] as Array<[CameraPreset, string]>).map(([id, label]) => (
              <button
                key={id}
                onClick={() => { setRenderMode('3d'); setCameraPreset(id) }}
                className={`rounded-md px-2 py-1 text-[10px] font-semibold transition-colors ${renderMode === '3d' && cameraPreset === id ? 'bg-teal-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
              >
                {label}
              </button>
            ))}
            <button
              onClick={() => setRenderMode('25d')}
              className={`rounded-md px-2 py-1 text-[10px] font-semibold transition-colors ${renderMode === '25d' ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
            >
              2.5D SVG
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[10px]">
            <label className="inline-flex cursor-pointer items-center gap-1 text-slate-300"><input type="checkbox" checked={showTrajectories} onChange={(e) => setShowTrajectories(e.target.checked)} className="accent-teal-500" />Trails</label>
            <label className="inline-flex cursor-pointer items-center gap-1 text-slate-300"><input type="checkbox" checked={showPredictedPaths} onChange={(e) => setShowPredictedPaths(e.target.checked)} className="accent-teal-500" />Forecast</label>
            <label className="inline-flex cursor-pointer items-center gap-1 text-slate-300"><input type="checkbox" checked={showSignalCones} onChange={(e) => setShowSignalCones(e.target.checked)} className="accent-teal-500" />Cones</label>
            <label className="inline-flex cursor-pointer items-center gap-1 text-slate-300"><input type="checkbox" checked={showDistanceLine} onChange={(e) => setShowDistanceLine(e.target.checked)} className="accent-teal-500" />Dist</label>
            <label className="inline-flex cursor-pointer items-center gap-1 text-slate-300"><input type="checkbox" checked={showTrackLabels} onChange={(e) => setShowTrackLabels(e.target.checked)} className="accent-teal-500" />IDs</label>
            <label className="inline-flex cursor-pointer items-center gap-1 text-cyan-300"><input type="checkbox" checked={showAmbulanceRoute} onChange={(e) => setShowAmbulanceRoute(e.target.checked)} className="accent-cyan-500" />Amb Route</label>
            <label className="inline-flex cursor-pointer items-center gap-1 text-amber-300"><input type="checkbox" checked={showDiversionRoute} onChange={(e) => setShowDiversionRoute(e.target.checked)} className="accent-amber-500" />Bypass</label>
            <label className="inline-flex cursor-pointer items-center gap-1 text-orange-300"><input type="checkbox" checked={showCongestionHeatmap} onChange={(e) => setShowCongestionHeatmap(e.target.checked)} className="accent-orange-500" />Heatmap</label>
            <label className="inline-flex cursor-pointer items-center gap-1 text-slate-300"><input type="checkbox" checked={showRelationColors} onChange={(e) => setShowRelationColors(e.target.checked)} className="accent-teal-500" />InterSim</label>
            <select
              aria-label="Traffic Demand Preset"
              value={demandPreset}
              onChange={(e) => setDemandPreset(e.target.value as TrafficDemandPreset)}
              className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300"
            >
              <option value="low">Traffic: Low (16)</option>
              <option value="normal">Traffic: Normal (28)</option>
              <option value="high">Traffic: High (40)</option>
              <option value="peak">Traffic: Peak (54)</option>
              <option value="congestion">Traffic: Congested (68)</option>
              <option value="festival">Traffic: Festival (74)</option>
              <option value="emergency">Traffic: Emergency (44)</option>
              <option value="custom">Traffic: Custom</option>
            </select>
            {demandPreset === 'custom' && (
              <label className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                <span>{customVehicleCount}</span>
                <input
                  type="range"
                  min={10}
                  max={90}
                  step={2}
                  value={customVehicleCount}
                  onChange={(e) => setCustomVehicleCount(Number(e.target.value))}
                  aria-label="Custom vehicle count"
                  className="w-16 accent-emerald-400"
                />
              </label>
            )}
            <select
              aria-label="Weather Physics"
              value={weatherPreset}
              onChange={(e) => {
                const next = e.target.value as WeatherPhysicsPreset
                setWeatherPreset(next)
                setAtmosphere(WEATHER_PHYSICS[next].atmosphereKey)
              }}
              className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300"
            >
              {(Object.keys(WEATHER_PHYSICS) as WeatherPhysicsPreset[]).map((k) => (
                <option key={k} value={k}>{WEATHER_PHYSICS[k].label} (μ={WEATHER_PHYSICS[k].frictionMu})</option>
              ))}
            </select>
            <select
              aria-label="Render Quality"
              value={quality}
              onChange={(e) => setQuality(e.target.value as RenderQuality)}
              className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200"
            >
              <option value="ultra">Q: Ultra</option>
              <option value="high">Q: High</option>
              <option value="medium">Q: Med</option>
              <option value="low">Q: Low</option>
            </select>
            {selectedTrackId && (
              <button
                type="button"
                onClick={() => setFollowSelected((v) => !v)}
                className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${followSelected ? 'border-cyan-500 bg-cyan-600 text-white' : 'border-slate-700 bg-slate-800 text-slate-200'}`}
              >
                {followSelected ? 'Following' : 'Follow Actor'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setWindowMode((m) => (m === 'minimized' ? 'normal' : 'minimized'))}
              title={windowMode === 'minimized' ? 'Restore viewport' : 'Minimize viewport (simulation keeps running)'}
              aria-label={windowMode === 'minimized' ? 'Restore viewport' : 'Minimize viewport'}
              className="inline-flex items-center rounded border border-slate-700 bg-slate-800 p-1 text-slate-200 hover:bg-slate-700"
            >
              <Minus className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => setWindowMode((m) => (m === 'maximized' ? 'normal' : 'maximized'))}
              title={windowMode === 'maximized' ? 'Restore window size (Esc)' : 'Maximize viewport'}
              aria-label={windowMode === 'maximized' ? 'Restore window size' : 'Maximize viewport'}
              className="inline-flex items-center rounded border border-slate-700 bg-slate-800 p-1 text-slate-200 hover:bg-slate-700"
            >
              {windowMode === 'maximized' ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen ? 'Exit fullscreen' : 'Native fullscreen'}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Native fullscreen'}
              className="inline-flex items-center rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200 hover:bg-slate-700"
            >
              {isFullscreen ? 'Exit FS' : 'FS'}
            </button>
          </div>
        </div>

        {/* Viewport: True WebGL Three.js 3D OR 2.5D Isometric SVG (hidden cleanly when minimized, state preserved!) */}
        {windowMode === 'minimized' ? (
          <div className="flex items-center justify-between bg-slate-900 px-5 py-3 text-xs text-slate-300">
            <span>
              Viewport minimized — simulation state preserved (<strong className="text-sky-300">t={activeView.simTimeS.toFixed(1)}s</strong> · <strong>{allCityActors.length}</strong> actors · <strong>{networkFrame.activeRoadsCount}/18</strong> active roads)
            </span>
            <button
              type="button"
              onClick={() => setWindowMode('normal')}
              className="rounded-lg bg-teal-600 px-3 py-1 font-semibold text-white hover:bg-teal-500"
            >
              Restore Viewport
            </button>
          </div>
        ) : (
        <div className={`relative ${windowMode === 'maximized' ? 'flex-1 min-h-0 overflow-hidden' : ''}`}>
          {renderMode === '3d' ? (
            <DigitalTwin3D
              actors={activeView.actors}
              crossingX={cx}
              ewPhase={activeView.ewPhase}
              conflictDetected={activeView.conflictDetected}
              riskState={activeView.riskState}
              ttcSeconds={activeView.ttcSeconds}
              petSeconds={activeView.petSeconds}
              visibility={activeView.visibility}
              atmosphere={atmosphere}
              quality={quality}
              occlusionEnabled={activeView.occlusionEnabled}
              cameraFailure={activeView.cameraFailure}
              simTimeS={activeView.simTimeS}
              cameraPreset={cameraPreset}
              showTrajectories={showTrajectories}
              showPredictedPaths={showPredictedPaths}
              showSignalCones={showSignalCones}
              showRelationColors={showRelationColors}
              showDistanceLine={showDistanceLine}
              showTrackLabels={showTrackLabels}
              followSelected={followSelected}
              viewportClassName={windowMode === 'maximized' ? 'h-full' : isFullscreen ? 'h-[calc(100vh-190px)]' : 'h-[480px]'}
              ambulanceRoute={mode === 'city_emergency' && citySnapshot.ambulanceRouteVisible ? AMBULANCE_ROUTE_TO_INCIDENT : undefined}
              showAmbulanceRoute={showAmbulanceRoute}
              diversionRoute={mode === 'city_emergency' && citySnapshot.showDiversion ? BYPASS_DIVERSION_ROUTE : undefined}
              showDiversionRoute={showDiversionRoute}
              barriersDeployed={mode === 'city_emergency' && citySnapshot.barriersDeployed}
              incidentPoint={mode === 'city_emergency' ? citySnapshot.incidentPoint : null}
              closureActive={mode === 'city_emergency' && citySnapshot.closureActive}
              congestionActive={mode === 'city_emergency' && citySnapshot.congestionActive}
              showCongestionHeatmap={showCongestionHeatmap}
              selectedTrackId={selectedTrackId}
              onSelectTrack={setSelectedTrackId}
              onPerfStats={setPerfStats}
            />
          ) : (
          <svg viewBox="0 0 920 390" className="block w-full bg-[#d3dce0]">
            {/* Sky / verge tint based on visibility */}
            <rect width="920" height="390" fill={activeView.visibility === 'NIGHT_LOW_LIGHT' ? '#16202e' : activeView.visibility === 'HEAVY_RAIN' ? '#8ea1b0' : '#cfd8d4'} />

            {/* East-West main carriageway */}
            <polygon
              points={`${worldToIso(cx - 48, -6.8, cx).join(',')} ${worldToIso(cx + 48, -6.8, cx).join(',')} ${worldToIso(cx + 48, 6.8, cx).join(',')} ${worldToIso(cx - 48, 6.8, cx).join(',')}`}
              fill={activeView.visibility === 'NIGHT_LOW_LIGHT' ? '#2c3543' : '#6c737c'}
              stroke="#eef2f6"
              strokeWidth="2"
            />
            {/* N-S pedestrian sidewalk corridor */}
            <polygon
              points={`${worldToIso(cx - 3.6, -18, cx).join(',')} ${worldToIso(cx + 3.6, -18, cx).join(',')} ${worldToIso(cx + 3.6, 18, cx).join(',')} ${worldToIso(cx - 3.6, 18, cx).join(',')}`}
              fill={activeView.visibility === 'NIGHT_LOW_LIGHT' ? '#3a4656' : '#c6ccd1'}
            />

            {/* Lane dashed markings */}
            {[-3.4, 3.4].map((yl) =>
              Array.from({ length: 12 }).map((_, i) => {
                const x1 = cx - 44 + i * 8
                const p1 = worldToIso(x1, yl, cx)
                const p2 = worldToIso(x1 + 4, yl, cx)
                return <line key={`${yl}_${i}`} x1={p1[0]} y1={p1[1]} x2={p2[0]} y2={p2[1]} stroke="#f1f5f9" strokeWidth="2" opacity="0.85" />
              })
            )}
            {/* Center median yellow lines */}
            <line
              x1={worldToIso(cx - 46, 0, cx)[0]}
              y1={worldToIso(cx - 46, 0, cx)[1]}
              x2={worldToIso(cx - 4, 0, cx)[0]}
              y2={worldToIso(cx - 4, 0, cx)[1]}
              stroke="#facc15"
              strokeWidth="2.5"
            />
            <line
              x1={worldToIso(cx + 4, 0, cx)[0]}
              y1={worldToIso(cx + 4, 0, cx)[1]}
              x2={worldToIso(cx + 46, 0, cx)[0]}
              y2={worldToIso(cx + 46, 0, cx)[1]}
              stroke="#facc15"
              strokeWidth="2.5"
            />

            {/* Zebra Crosswalk Stripes */}
            {[-5.5, -4.1, -2.7, -1.3, 0.1, 1.5, 2.9, 4.3].map((ys) => {
              const pts = [
                worldToIso(cx - 3.0, ys, cx),
                worldToIso(cx + 3.0, ys, cx),
                worldToIso(cx + 3.0, ys + 0.72, cx),
                worldToIso(cx - 3.0, ys + 0.72, cx),
              ]
                .map((p) => p.join(','))
                .join(' ')
              return <polygon key={ys} points={pts} fill="#f8fafc" opacity="0.92" />
            })}

            {/* Conflict Zone Overlay */}
            <polygon
              points={[
                worldToIso(cx - 3.2, -5.8, cx),
                worldToIso(cx + 3.2, -5.8, cx),
                worldToIso(cx + 3.2, 5.8, cx),
                worldToIso(cx - 3.2, 5.8, cx),
              ]
                .map((p) => p.join(','))
                .join(' ')}
              fill={activeView.conflictDetected ? '#ef4444' : '#0ea5e9'}
              fillOpacity={activeView.conflictDetected ? 0.24 : 0.1}
              stroke={activeView.conflictDetected ? '#ef4444' : '#38bdf8'}
              strokeWidth="2"
              strokeDasharray="6 4"
            />

            {/* Signal Stop Bars (matching green/red cues in screenshot) */}
            <line
              x1={worldToIso(cx - 4.1, -6.5, cx)[0]}
              y1={worldToIso(cx - 4.1, -6.5, cx)[1]}
              x2={worldToIso(cx - 4.1, 0, cx)[0]}
              y2={worldToIso(cx - 4.1, 0, cx)[1]}
              stroke={activeView.ewPhase === 'GREEN' ? '#22c55e' : activeView.ewPhase === 'YELLOW' ? '#eab308' : '#ef4444'}
              strokeWidth="6"
            />
            <line
              x1={worldToIso(cx + 4.1, 0, cx)[0]}
              y1={worldToIso(cx + 4.1, 0, cx)[1]}
              x2={worldToIso(cx + 4.1, 6.5, cx)[0]}
              y2={worldToIso(cx + 4.1, 6.5, cx)[1]}
              stroke={activeView.ewPhase === 'RED' ? '#22c55e' : '#ef4444'}
              strokeWidth="6"
            />

            {/* Bus Occlusion Cone (S05) */}
            {activeView.occlusionEnabled && (
              <polygon
                points={[
                  worldToIso(cx - 6.0, -5.2, cx),
                  worldToIso(cx + 1.5, -5.2, cx),
                  worldToIso(cx + 3.0, -1.2, cx),
                  worldToIso(cx - 2.0, -1.2, cx),
                ]
                  .map((p) => p.join(','))
                  .join(' ')}
                fill="#0f172a"
                fillOpacity="0.32"
                stroke="#f59e0b"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
            )}

            {/* Trajectories & Predicted Paths */}
            {activeView.actors.map((a) => {
              const col = ACTOR_COLORS[a.className] ?? '#94a3b8'
              const pathPts = a.trajectory.map(([tx, ty]) => worldToIso(tx, ty, cx).join(',')).join(' ')
              const predPts = a.predictedPath.length > 0
                ? [worldToIso(a.x, a.y, cx), ...a.predictedPath.map((p) => worldToIso(p.x, p.y, cx))].map((p) => p.join(',')).join(' ')
                : ''
              return (
                <g key={`tr_${a.trackId}`}>
                  {pathPts && <polyline points={pathPts} fill="none" stroke={col} strokeWidth="2.5" opacity="0.7" />}
                  {predPts && <polyline points={predPts} fill="none" stroke={col} strokeWidth="2" strokeDasharray="5 4" opacity="0.85" />}
                </g>
              )
            })}

            {/* Road Users */}
            {activeView.actors.map((a) => {
              const [px, py] = worldToIso(a.x, a.y, cx)
              const col = ACTOR_COLORS[a.className] ?? '#64748b'
              if (a.className === 'pedestrian') {
                return (
                  <g key={a.trackId} opacity={a.occluded ? 0.5 : 1}>
                    <ellipse cx={px} cy={py + 3} rx="6" ry="3" fill="rgba(0,0,0,0.28)" />
                    <circle cx={px} cy={py - 5} r="6.5" fill={col} stroke="#fff" strokeWidth="1.2" />
                    <circle cx={px} cy={py - 14} r="4" fill="#fde6d2" stroke="#1e293b" strokeWidth="0.6" />
                    <text x={px} y={py - 22} textAnchor="middle" fill="#0f172a" fontSize="9.5" fontWeight="700">{a.trackId}</text>
                  </g>
                )
              }
              const len = a.className === 'bus' ? 84 : a.className === 'car' ? 46 : a.className === 'auto_rickshaw' ? 30 : 26
              const wid = a.className === 'bus' ? 24 : a.className === 'car' ? 21 : a.className === 'auto_rickshaw' ? 17 : 11
              const labelW = Math.max(46, a.trackId.length * 6.2 + 8)
              return (
                <g key={a.trackId}>
                  <g transform={`translate(${px}, ${py}) rotate(${a.headingDeg})`}>
                    <rect x={-len / 2 + 3} y={-wid / 2 + 5} width={len} height={wid} rx="4" fill="rgba(0,0,0,0.32)" />
                    <rect x={-len / 2} y={-wid / 2} width={len} height={wid} rx="4" fill={col} stroke="#fff" strokeWidth="1.6" />
                    {activeView.conflictDetected && a.className === 'motorcycle' && (
                      <polygon points={`${len / 2 + 4},0 ${len / 2 + 30},-8 ${len / 2 + 24},0 ${len / 2 + 30},8`} fill="#ef4444" stroke="#fff" strokeWidth="1" />
                    )}
                  </g>
                  {/* Upright, readable label outside the rotation transform */}
                  <rect x={px - labelW / 2} y={py - wid / 2 - 20} width={labelW} height={14} rx="4" fill="rgba(15,23,42,0.82)" />
                  <text x={px} y={py - wid / 2 - 10} textAnchor="middle" fill="#f8fafc" fontSize="9" fontWeight="700" fontFamily="monospace">{a.trackId}</text>
                </g>
              )
            })}

            {/* Camera Failure Overlay (S11) */}
            {activeView.cameraFailure && (
              <g>
                <rect width="920" height="390" fill="rgba(15,23,42,0.86)" />
                <text x="460" y="185" textAnchor="middle" fill="#f87171" fontSize="26" fontWeight="800">NO CAMERA SIGNAL — DEGRADED</text>
                <text x="460" y="218" textAnchor="middle" fill="#cbd5e1" fontSize="14">Automated warnings suppressed until stream health is restored</text>
              </g>
            )}

            {/* Rain streaks Overlay (S08) */}
            {activeView.visibility === 'HEAVY_RAIN' &&
              Array.from({ length: 42 }).map((_, i) => (
                <line key={`rain_${i}`} x1={(i * 23) % 920} y1={(i * 47) % 390} x2={((i * 23) % 920) - 14} y2={((i * 47) % 390) + 34} stroke="#e2e8f0" strokeWidth="1.2" opacity="0.45" />
              ))}
          </svg>
          )}

          {/* Top-left floating watermark */}
          <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2 rounded-lg bg-slate-950/80 px-3 py-1.5 font-mono text-[11px] backdrop-blur">
            <span className="font-bold text-sky-400">SIMULATION</span>
            <span className="text-slate-300">|</span>
            <span className="text-white">{activeView.dataSourceDetail}</span>
            <span className="text-slate-300">|</span>
            <span className="text-emerald-300">{networkFrame.activeRoadsCount}/18 roads active</span>
            <span className="text-slate-300">|</span>
            <span className="text-amber-300">t = {activeView.simTimeS.toFixed(1)}s / {activeView.durationS.toFixed(1)}s</span>
          </div>
        </div>
        )}

        {/* EXACT STATUS PILLS + 4-CELL TELEMETRY CARD (compact single strip when maximized!) */}
        <div className={`shrink-0 border-t-2 ${windowMode === 'maximized' ? 'px-4 py-2.5' : 'p-5 sm:p-6'} ${activeView.conflictDetected ? 'border-red-500' : 'border-slate-800'}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold ${activeView.status === 'running' ? 'bg-emerald-900/70 text-emerald-300 ring-1 ring-emerald-700/60' : 'bg-slate-800 text-slate-300 ring-1 ring-slate-700'}`}>
                <span className={`h-2 w-2 rounded-full ${activeView.status === 'running' ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'}`} />
                {statusPillLabel}
              </span>
              {activeView.conflictDetected ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-900/65 px-3.5 py-1 text-xs font-semibold text-amber-300 ring-1 ring-amber-700/60">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Conflict detected
                </span>
              ) : activeView.riskState === 'DEGRADED' ? (
                <span className="rounded-full bg-slate-800 px-3.5 py-1 text-xs font-semibold text-slate-200 ring-1 ring-slate-600">
                  Degraded sensing
                </span>
              ) : activeView.riskState === 'CAUTION' ? (
                <span className="rounded-full bg-yellow-900/60 px-3.5 py-1 text-xs font-semibold text-yellow-200 ring-1 ring-yellow-700/60">
                  Caution watch
                </span>
              ) : (
                <span className="rounded-full bg-sky-900/50 px-3.5 py-1 text-xs font-semibold text-sky-200 ring-1 ring-sky-700/60">
                  No conflict
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeView.status === 'running' ? (
                <button onClick={() => setStatus('paused')} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800">
                  <Pause className="h-3.5 w-3.5" /> Pause
                </button>
              ) : (
                <button onClick={() => setStatus('running')} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500">
                  <Play className="h-3.5 w-3.5" /> {activeView.status === 'paused' ? 'Resume' : 'Start'}
                </button>
              )}
              <button onClick={handleStep} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800">
                <SkipForward className="h-3.5 w-3.5" /> Step
              </button>
              <button onClick={() => setStatus('stopped')} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800">
                <Square className="h-3.5 w-3.5" /> Stop
              </button>
              <button onClick={handleReset} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800">
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-800">
                <input
                  type="checkbox"
                  checked={autoLoop}
                  onChange={(e) => setAutoLoop(e.target.checked)}
                  className="accent-emerald-500"
                />
                Auto-run
              </label>
              <button onClick={saveRunToSupabase} disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-60">
                <Save className="h-3.5 w-3.5" /> {saving ? 'Saving…' : 'Save to Supabase'}
              </button>
            </div>
          </div>

          {/* 4-CELL GRID (hidden in maximized mode so 3D city occupies full viewport cleanly!) */}
          {windowMode !== 'maximized' && (
          <div className="mt-5 grid gap-6 sm:grid-cols-2 border-t border-slate-800 pt-5">
            <div>
              <div className="text-xs font-medium text-slate-400">Incident type</div>
              <div className="mt-1 text-xl font-bold text-white">{activeView.incidentType}</div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-400">Risk state</div>
              <div className={`mt-1 text-xl font-bold ${activeView.riskState === 'HIGH_RISK' ? 'text-red-400' : activeView.riskState === 'CAUTION' ? 'text-amber-300' : activeView.riskState === 'DEGRADED' ? 'text-slate-300' : 'text-emerald-400'}`}>
                {activeView.riskStateLabel}
              </div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-400">Data source</div>
              <div className="mt-1 text-xl font-bold text-white">{activeView.dataSource}</div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-400">Alert status</div>
              <div className={`mt-1 text-xl font-bold ${activeView.alertStatus === 'Failed' ? 'text-red-400' : activeView.alertStatus === 'Generated' ? 'text-white' : 'text-slate-300'}`}>
                {activeView.alertStatus}
              </div>
            </div>
          </div>
          )}

          {/* Quantitative Strip */}
          <div className={`${windowMode === 'maximized' ? 'mt-2 pt-2' : 'mt-5 pt-3'} flex flex-wrap items-center gap-x-6 gap-y-1.5 border-t border-slate-800 font-mono text-[11px] text-slate-300`}>
            <span>TTC: <strong className="text-white">{activeView.ttcSeconds !== null ? `${activeView.ttcSeconds.toFixed(2)}s` : 'N/A'}</strong></span>
            <span>PET: <strong className="text-white">{activeView.petSeconds !== null ? `${activeView.petSeconds.toFixed(2)}s` : 'N/A'}</strong></span>
            <span>Confidence: <strong className="text-white">{Math.round(activeView.confidence * 100)}%</strong></span>
            <span>Active Tracks: <strong className="text-white">{activeView.actors.length}</strong></span>
            <span>Compute: <strong className="text-white">{activeView.latencyMs} ms</strong></span>
            <span>Seed: <strong className="text-white">{randomSeed}</strong></span>
            {renderMode === '3d' && perfStats && (
              <>
                <span className="text-slate-600">|</span>
                <span>FPS: <strong className={perfStats.fps >= 45 ? 'text-emerald-400' : perfStats.fps >= 25 ? 'text-amber-300' : 'text-red-400'}>{perfStats.fps}</strong></span>
                <span>Frame: <strong className="text-white">{perfStats.frameTimeMs} ms</strong></span>
                <span>Draw calls: <strong className="text-white">{perfStats.drawCalls}</strong></span>
                <span>Tris: <strong className="text-white">{perfStats.triangles.toLocaleString()}</strong></span>
                <span>Pooled: <strong className="text-white">{perfStats.pooledActors}</strong></span>
              </>
            )}
          </div>
          <p className="mt-2 text-xs text-slate-400">{activeView.explanation}</p>
          <p className="mt-1 text-[10px] text-slate-500">
            <strong>Atmosphere note:</strong> The toolbar Atmosphere selector controls PBR sky, lighting, fog, headlights, and wet-road reflections for visual evaluation only. Physical detection-confidence degradation (DEGRADED state) is triggered by selecting the S07/S08 scenarios or changing the Visibility parameter below.
          </p>
          {saveMessage && (
            <div className="mt-3 rounded-lg border border-teal-700 bg-teal-950/60 px-3 py-2 text-xs text-teal-200">{saveMessage}</div>
          )}
        </div>
      </section>

      {/* City Emergency 9-Stage Lifecycle, Emergency Response, Closure & Countermeasure Comparison */}
      {mode === 'city_emergency' && (
        <CityEmergencyPanel
          snapshot={citySnapshot}
          scenarioId={cityScenarioId}
          interventions={cityInterventions}
          seed={randomSeed}
          selectedActor={selectedCityActor}
          onSelectScenario={(id) => {
            setCityScenarioId(id)
            setCityTimeS(0)
            setStatus('running')
            setSelectedTrackId(null)
          }}
          onToggleIntervention={(key) =>
            setCityInterventions((prev) => ({ ...prev, [key]: !prev[key] }))
          }
          onJumpToStage={handleJumpToStage}
          onScrubTime={(t) => {
            setCityTimeS(t)
            setStatus('paused')
          }}
          onClearSelection={() => { setSelectedTrackId(null); setFollowSelected(false) }}
        />
      )}

      {/* Connected Road Network Telemetry, Live Closure Control, Weather Physics & Dataset Replay Catalog */}
      <NetworkAndDatasetPanel
        edgeTelemetry={networkFrame.edgeTelemetry}
        activeRoadsCount={networkFrame.activeRoadsCount}
        closedEdgeIds={closedEdgeIds}
        weatherPreset={weatherPreset}
        onToggleEdgeClosure={toggleEdgeClosure}
        onSelectMode={(m) => {
          setMode(m)
          setCameraPreset(m === 'city_emergency' ? 'city_overview' : 'iso_sumo')
          setStatus('running')
        }}
      />

      {/* Controls & 15 Reproducible Scenarios */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">25 Reproducible Scenarios (S01–S25)</h2>
            <span className="font-mono text-[10px] font-semibold text-slate-500">Click any scenario to run in 3D</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
            {SIM_SCENARIOS.map((s) => {
              const active = mode === 'interactive' && scenarioId === s.scenarioId
              return (
                <button
                  key={s.scenarioId}
                  onClick={() => handleSelectScenario(s.scenarioId)}
                  className={`rounded-xl border p-2.5 text-left text-xs transition-all ${active ? 'border-teal-600 bg-teal-50 ring-1 ring-teal-500' : 'border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-white'}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono font-bold text-slate-900">{s.scenarioId}</span>
                    <span className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${s.expectedRiskState === 'HIGH_RISK' ? 'bg-red-100 text-red-800' : s.expectedRiskState === 'CAUTION' ? 'bg-amber-100 text-amber-800' : s.expectedRiskState === 'DEGRADED' ? 'bg-slate-200 text-slate-800' : 'bg-emerald-100 text-emerald-800'}`}>
                      {s.expectedRiskState}
                    </span>
                  </div>
                  <div className="mt-1 line-clamp-2 text-[11px] font-medium text-slate-700">{s.title.replace(`${s.scenarioId} — `, '')}</div>
                </button>
              )
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 text-xs">
          <h2 className="text-sm font-bold text-slate-900">Simulation Parameters</h2>
          <Slider label="Simulation Speed" value={simSpeed} min={0.5} max={4} step={0.5} suffix="x" onChange={setSimSpeed} />
          <Slider label="Pedestrian Flow" value={pedFlow} min={0.5} max={1.8} step={0.1} suffix="x" onChange={setPedFlow} />
          <Slider label="Two-Wheeler Flow" value={twoWheelerFlow} min={0.5} max={1.8} step={0.1} suffix="x" onChange={setTwoWheelerFlow} />
          <Slider label="Vehicle Speed Scale" value={vehSpeedScale} min={0.5} max={1.6} step={0.1} suffix="x" onChange={setVehSpeedScale} />
          <Slider label="TTC High-Risk Threshold" value={ttcHighS} min={1.0} max={3.5} step={0.25} suffix="s" onChange={setTtcHighS} />
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div>
              <label className="text-[11px] font-medium text-slate-600">Visibility</label>
              <select
                value={visibility}
                onChange={(e) => { setMode('interactive'); setVisibility(e.target.value as VisibilityCondition) }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
              >
                <option value="CLEAR_DAY">Clear Day</option>
                <option value="NIGHT_LOW_LIGHT">Night / Glare</option>
                <option value="HEAVY_RAIN">Heavy Rain</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-medium text-slate-600">Random Seed</label>
              <input
                type="number"
                value={randomSeed}
                onChange={(e) => setRandomSeed(Number(e.target.value) || 42)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 font-mono text-xs"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Scientific TTC vs PET Geometry & What-If Reactive Digital Twin */}
      <TtcPetAndWhatIfPanel />

      {/* HOW THE DATASET CONNECTS TO THE SIMULATION MODEL (explicitly requested by user!) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Database className="h-4 w-4 text-teal-700" />
              How Collected Indian Datasets Connect to This Simulation Model
            </h2>
            <p className="text-xs text-slate-600">
              Real datasets calibrate road-user dimensions, class distributions, and detector performance; SUMO/TraCI tests hazardous crossing conflicts safely before any field deployment.
            </p>
          </div>
          <Link href="/dashboard/datasets" className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800">
            Open Dataset Intelligence Centre <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
            <img src="/pipeline/digital_twin_poster.jpg" alt="Rendered Eclipse SUMO 1.29 + TraCI Digital Twin keyframe" className="aspect-video w-full object-cover" />
            <div className="p-3 text-xs">
              <div className="font-bold text-slate-900">1. SUMO 1.29 + TraCI Simulation</div>
              <p className="mt-0.5 text-[11px] text-slate-600">70 real TraCI steps, 13 mixed Indian tracks (peds, moto, auto, car, bus, bicycle), 12 conflict events detected by RiskEngine.</p>
            </div>
          </div>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
            <img src="/pipeline/image_detection_demo.jpg" alt="Fine-tuned YOLOv8n real Indian traffic inference" className="aspect-video w-full object-cover" />
            <div className="p-3 text-xs">
              <div className="font-bold text-slate-900">2. IDD + Fine-Tuned YOLOv8n</div>
              <p className="mt-0.5 text-[11px] text-slate-600">Trained 50 epochs on RTX 3050 (640px) across 1,755 clean IDD Indian road images (20,313 human GT boxes). Held-out 517-image test F1: 0.3259 → 0.5131 (mAP@50 = 0.4308).</p>
            </div>
          </div>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
            <video controls playsInline preload="metadata" poster="/pipeline/motor_demo_poster.jpg" className="aspect-video w-full bg-slate-950 object-cover">
              <source src="/pipeline/motor_demo.mp4" type="video/mp4" />
            </video>
            <div className="p-3 text-xs">
              <div className="flex items-center justify-between gap-2 font-bold text-slate-900">
                <span>3. MOTOR Riding Replay</span>
                <Video className="h-3.5 w-3.5 text-sky-700" />
              </div>
              <p className="mt-0.5 text-[11px] text-slate-600">Real Indian two-wheeler riding footage (DATASET REPLAY) validating ByteTrack trajectory tracking.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Conflict Event Log */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Activity className="h-4 w-4 text-teal-700" />
            Simulation Conflict Event Timeline ({activeView.events.length})
          </h2>
          <span className="font-mono text-[10px] font-semibold text-violet-700">SIMULATION EVENTS</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">t (s)</th>
                <th className="px-4 py-2.5">Incident Type</th>
                <th className="px-4 py-2.5">Risk</th>
                <th className="px-4 py-2.5">TTC / PET</th>
                <th className="px-4 py-2.5">Tracks</th>
                <th className="px-4 py-2.5">Alert</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeView.events.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-500">No high-risk conflict events triggered yet in this run.</td>
                </tr>
              ) : (
                activeView.events.map((ev) => (
                  <tr key={ev.eventId} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono font-semibold">{ev.simTimeS.toFixed(1)}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{ev.incidentType}</td>
                    <td className="px-4 py-2.5">
                      <span className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${ev.riskState === 'HIGH_RISK' ? 'bg-red-100 text-red-800' : 'bg-slate-200 text-slate-800'}`}>
                        {ev.riskState}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono">{ev.ttcSeconds !== null ? `${ev.ttcSeconds.toFixed(2)}s` : '—'} / {ev.petSeconds !== null ? `${ev.petSeconds.toFixed(2)}s` : '—'}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-600">{ev.trackIds.join(', ') || '—'}</td>
                    <td className="px-4 py-2.5 font-semibold">{ev.alertStatus}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  suffix,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  suffix: string
  onChange: (v: number) => void
}) {
  return (
    <div>
      <div className="flex justify-between text-[11px] font-medium text-slate-700">
        <span>{label}</span>
        <span className="font-mono font-bold text-slate-900">{value}{suffix}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 w-full accent-teal-700"
      />
    </div>
  )
}
