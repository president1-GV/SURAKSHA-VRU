'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import {
  Database,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Sliders,
} from 'lucide-react'
import { createClient } from '@/lib/client'
import { evaluateSandboxScenario } from '@/lib/risk-math'
import { ModeBadge, RiskBadge } from '@/components/status-badge'
import { TtcPetAndWhatIfPanel } from '@/components/digital-twin/TtcPetAndWhatIfPanel'
import type { CameraPreset, Twin3DActor } from '@/components/digital-twin/DigitalTwin3D'
import type { VisibilityCondition } from '@/lib/digital-twin-engine'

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

interface PackActor {
  track_id: string
  class_name: string
  x: number
  y: number
  heading_deg: number
  speed_mps: number
  confidence: number
  occluded: boolean
  yielding: boolean
  trajectory: Array<[number, number]>
  predicted_path: Array<{ horizon_s: number; x: number; y: number }>
}

interface PackFrame {
  sim_time_s: number
  signal_ew_phase: 'GREEN' | 'YELLOW' | 'RED'
  risk_state: 'NORMAL' | 'CAUTION' | 'HIGH_RISK' | 'DEGRADED' | 'UNKNOWN'
  conflict_detected: boolean
  incident_type: string
  alert_status: string
  ttc_seconds: number | null
  pet_seconds: number | null
  minimum_separation_m: number | null
  confidence: number
  reason_codes: string[]
  explanation: string
  latency_ms: number
  occupied_track_ids: string[]
  actors: PackActor[]
}

interface PackEvent {
  event_id: string
  sim_time_s: number
  incident_type: string
  risk_state: string
  alert_status: string
  ttc_seconds: number | null
  pet_seconds: number | null
  min_separation_m: number | null
  confidence: number
  reason_codes: string[]
  track_ids: string[]
}

interface PackScenario {
  scenario_id: string
  title: string
  description: string
  indian_context: string
  visibility: VisibilityCondition
  occlusion_enabled: boolean
  camera_failure: boolean
  crossing_x_m: number
  duration_s: number
  ground_truth: {
    expected_incident_type: string
    expected_risk_state: string
    expected_alert_status: string
    source: string
  }
  predicted: {
    engine_backend: string
    risk_engine_version: string
    actual_highest_risk_state: string
    min_ttc_s: number | null
    min_observed_pet_s: number | null
    min_separation_m: number | null
    alert_statuses_seen: string[]
    reason_codes: string[]
    avg_latency_ms: number
    matches_expected: boolean
  }
  events: PackEvent[] | string
  frames: PackFrame[]
}

interface Sandbox3DPack {
  schema_version: string
  processing_mode: string
  authoritative_engine: string
  generated_at: string
  git_commit: string
  random_seed: number
  dt_s: number
  scenario_count: number
  exact_expected_match_count: number
  total_compute_ms: number
  disclaimer: string
  scenarios: PackScenario[]
}

const CAMERA_PRESETS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'iso_sumo', label: 'Isometric' },
  { id: 'street_crossing', label: 'Street View' },
  { id: 'top_down', label: 'Top-Down' },
  { id: 'mumbai_cctv', label: 'CCTV Angle' },
  { id: 'driver_hud', label: 'Rider HUD' },
  { id: 'free_orbit', label: 'Free Orbit' },
]

function mapBadgeLevel(riskState: string): string {
  if (riskState === 'HIGH_RISK') return 'HIGH'
  if (riskState === 'CAUTION') return 'MEDIUM'
  if (riskState === 'NORMAL') return 'LOW'
  return 'UNKNOWN'
}

export default function SandboxPage() {
  const sceneWrapRef = useRef<HTMLDivElement | null>(null)
  const [pack, setPack] = useState<Sandbox3DPack | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadErr, setLoadErr] = useState<string | null>(null)

  const [tab, setTab] = useState<'twin3d' | 'formula2d'>('twin3d')
  const [scenarioId, setScenarioId] = useState('S04')
  const [frameIdx, setFrameIdx] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState(1.0)
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('iso_sumo')
  const [showTrajectories, setShowTrajectories] = useState(true)
  const [showPredictedPaths, setShowPredictedPaths] = useState(true)
  const [showSignalCones, setShowSignalCones] = useState(true)
  const [showRelationColors, setShowRelationColors] = useState(false)
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)

  const [saving, setSaving] = useState(false)
  const [saveStatus, setSaveStatus] = useState<{ ok: boolean; text: string } | null>(null)

  // Preserved 2D formula explorer state
  const [bikePosX, setBikePosX] = useState(0)
  const [bikeSpeedMps, setBikeSpeedMps] = useState(10)
  const [pedPosX, setPedPosX] = useState(15)
  const [pedPosY, setPedPosY] = useState(-2.25)
  const [pedSpeedMps, setPedSpeedMps] = useState(1.5)
  const [calibrated, setCalibrated] = useState(true)
  const [confidence, setConfidence] = useState(0.9)

  // Quick 1D TTC illustration matching the research report simulator
  const [simSepM, setSimSepM] = useState(12)
  const [simClosingMps, setSimClosingMps] = useState(6)
  const [simConfPct, setSimConfPct] = useState(90)
  const [simIntersect, setSimIntersect] = useState(true)
  const quickTtc = simClosingMps > 0.1 ? simSepM / simClosingMps : null
  const quickState: 'Normal' | 'Caution' | 'High risk' | 'Degraded' =
    simConfPct < 45
      ? 'Degraded'
      : !simIntersect || quickTtc === null || quickTtc > 4.0
        ? 'Normal'
        : quickTtc <= 2.0
          ? 'High risk'
          : 'Caution'

  const formulaResult = useMemo(
    () =>
      evaluateSandboxScenario({
        bikePosX,
        bikePosY: 0,
        bikeSpeedMps,
        pedPosX,
        pedPosY,
        pedSpeedMps,
        calibrated,
        confidence,
      }),
    [bikePosX, bikeSpeedMps, pedPosX, pedPosY, pedSpeedMps, calibrated, confidence]
  )

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch('/pipeline/sandbox_3d_pack.json', { cache: 'no-store' })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = (await res.json()) as Sandbox3DPack
        setPack(data)
      } catch (e) {
        setLoadErr(e instanceof Error ? e.message : 'Unable to load Python 3D scenario pack.')
      } finally {
        setLoading(false)
      }
    })()
  }, [])

  const scenario = useMemo(
    () => pack?.scenarios.find((s) => s.scenario_id === scenarioId) ?? pack?.scenarios[0] ?? null,
    [pack, scenarioId]
  )

  useEffect(() => {
    if (!playing || !scenario || tab !== 'twin3d') return
    const intervalMs = Math.max(60, Math.round(250 / speed))
    const timer = window.setInterval(() => {
      setFrameIdx((prev) => (prev + 1 >= scenario.frames.length ? 0 : prev + 1))
    }, intervalMs)
    return () => window.clearInterval(timer)
  }, [playing, scenario, speed, tab])

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  function selectScenario(nextId: string) {
    setScenarioId(nextId)
    setFrameIdx(0)
    setSelectedTrackId(null)
    setSaveStatus(null)
  }

  async function toggleFullscreen() {
    if (!sceneWrapRef.current) return
    if (!document.fullscreenElement) {
      await sceneWrapRef.current.requestFullscreen?.()
    } else {
      await document.exitFullscreen?.()
    }
  }

  async function handleSaveToSupabase() {
    if (!scenario || !pack) return
    setSaving(true)
    setSaveStatus(null)
    try {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        setSaveStatus({ ok: false, text: 'Sign in required to persist simulation runs to Supabase.' })
        return
      }
      const runCode = `sim3d_${scenario.scenario_id}_${Date.now()}`
      const { data: runRow, error: runErr } = await supabase
        .from('simulation_runs')
        .insert({
          run_code: runCode,
          scenario_id: scenario.scenario_id,
          engine_backend: 'PYTHON_PHYSICS_ENGINE',
          processing_mode: 'SIMULATION',
          random_seed: pack.random_seed,
          sim_duration_s: scenario.duration_s,
          steps_executed: scenario.frames.length,
          highest_risk_state: scenario.predicted.actual_highest_risk_state,
          conflict_events_count: Array.isArray(scenario.events) ? scenario.events.length : 0,
          config: { visibility: scenario.visibility, dt_s: pack.dt_s, git_commit: pack.git_commit },
          summary: scenario.predicted,
          created_by: userData.user.id,
        })
        .select('id')
        .single()
      if (runErr || !runRow) {
        setSaveStatus({ ok: false, text: `Save failed: ${runErr?.message ?? 'Unknown error'}` })
        return
      }
      const evList = Array.isArray(scenario.events) ? scenario.events : []
      if (evList.length > 0) {
        const { error: evErr } = await supabase.from('simulation_events').insert(
          evList.map((ev) => ({
            simulation_run_id: runRow.id,
            sim_time_s: ev.sim_time_s,
            incident_type: ev.incident_type,
            risk_state: ev.risk_state,
            alert_status: ev.alert_status,
            ttc_seconds: ev.ttc_seconds,
            pet_seconds: ev.pet_seconds,
            min_separation_m: ev.min_separation_m,
            confidence: ev.confidence,
            involved_track_ids: ev.track_ids,
            reason_codes: ev.reason_codes,
            details: { source: 'sandbox_3d_pack', git_commit: pack.git_commit },
          }))
        )
        if (evErr) {
          setSaveStatus({
            ok: false,
            text: `Run ${runCode} saved, but events insert failed: ${evErr.message}`,
          })
          return
        }
      }
      setSaveStatus({
        ok: true,
        text: `Saved ${runCode} (${evList.length} SIM events) to Supabase simulation_runs/simulation_events (separate from REAL risk_events).`,
      })
    } catch (e) {
      setSaveStatus({ ok: false, text: e instanceof Error ? e.message : 'Unexpected save error.' })
    } finally {
      setSaving(false)
    }
  }

  const frame: PackFrame | null =
    scenario && scenario.frames.length > 0
      ? scenario.frames[Math.min(frameIdx, scenario.frames.length - 1)]
      : null

  const twinActors: Twin3DActor[] = useMemo(() => {
    if (!frame) return []
    return frame.actors.map((a) => ({
      trackId: a.track_id,
      className: a.class_name,
      x: a.x,
      y: a.y,
      headingDeg: a.heading_deg,
      speedMps: a.speed_mps,
      trajectory: a.trajectory,
      predictedPath: a.predicted_path.map((p) => ({ horizonS: p.horizon_s, x: p.x, y: p.y })),
      occluded: a.occluded,
    }))
  }, [frame])

  const pedCount = frame ? frame.actors.filter((a) => a.class_name === 'pedestrian').length : 0
  const twoWheelerCount = frame
    ? frame.actors.filter((a) => a.class_name === 'motorcycle' || a.class_name === 'bicycle').length
    : 0
  const eventsList = scenario && Array.isArray(scenario.events) ? scenario.events : []

  return (
    <div className="space-y-6">
      {/* Header & Operating Modes (Strict Provenance Separation) */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">3D Digital Twin Sandbox</h1>
            <ModeBadge mode="SIMULATED" />
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Interactive Three.js Indian-road environment driven by authoritative Python{' '}
            <code className="font-mono text-xs">cv-engine/simulation/engine.py</code> +{' '}
            <code className="font-mono text-xs">RiskEngine</code> telemetry. Never mixed with real-world events.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 text-xs font-semibold">
          <button
            onClick={() => setTab('twin3d')}
            className={`rounded-md px-3 py-1.5 ${tab === 'twin3d' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
          >
            3D Digital Twin (S01–S25)
          </button>
          <button
            onClick={() => setTab('formula2d')}
            className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 ${tab === 'formula2d' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
          >
            <Sliders className="h-3.5 w-3.5" />
            2D Formula Explorer
          </button>
        </div>
      </div>

      {/* Explicit 4-Mode Provenance Strip */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs">
        <span className="font-semibold text-slate-700">Operating Mode:</span>
        <span className="rounded-full bg-violet-100 px-2.5 py-0.5 font-semibold text-violet-900">
          Mode A · 3D Digital Twin (SIMULATED — active)
        </span>
        <Link href="/dashboard/videos" className="rounded-full border border-slate-200 px-2.5 py-0.5 text-slate-600 hover:bg-slate-50">
          Mode B · Recorded Video (REAL_VIDEO) →
        </Link>
        <Link href="/dashboard/live" className="rounded-full border border-slate-200 px-2.5 py-0.5 text-slate-600 hover:bg-slate-50">
          Mode C · Live Camera (LIVE_CAMERA) →
        </Link>
        <Link href="/dashboard/demo" className="rounded-full border border-slate-200 px-2.5 py-0.5 text-slate-600 hover:bg-slate-50">
          Mode D · Offline Demo (DEMO) →
        </Link>
      </div>

      {tab === 'formula2d' ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-950">
            <strong>OFFLINE FALLBACK FORMULA EXPLORER:</strong> Client-side 2D constant-velocity TTC mirror of{' '}
            <code className="font-mono">cv-engine/cv_engine/ttc_pet.py</code> for quick interactive parameter probing.
          </div>

          {/* Quick Straight-Line Engineering Illustration (matching report simulator) */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Quick Risk-Engine Illustration (TTC = D / V_relative)</h2>
                <p className="text-[11px] text-slate-500">Illustrative thresholds only — NOT a validated collision predictor. Real crossing conflicts use the 2D CPA calculator below.</p>
              </div>
              <button
                onClick={() => { setSimSepM(12); setSimClosingMps(6); setSimConfPct(90); setSimIntersect(true) }}
                className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Reset
              </button>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-4">
              <Slider label="Separation distance (m)" value={simSepM} min={1} max={30} step={0.5} onChange={setSimSepM} />
              <Slider label="Closing speed (m/s)" value={simClosingMps} min={0} max={20} step={0.5} onChange={setSimClosingMps} />
              <Slider label="Tracking confidence (%)" value={simConfPct} min={10} max={100} step={5} onChange={setSimConfPct} />
              <div className="flex flex-col justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                <label className="flex items-center gap-2 font-medium text-slate-700">
                  <input type="checkbox" checked={simIntersect} onChange={(e) => setSimIntersect(e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
                  Projected paths intersect
                </label>
                <div className="flex items-center justify-between font-mono">
                  <span>TTC: <strong>{quickTtc !== null ? `${quickTtc.toFixed(2)} s` : 'N/A'}</strong></span>
                  <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                    quickState === 'High risk' ? 'bg-red-100 text-red-800'
                      : quickState === 'Caution' ? 'bg-amber-100 text-amber-800'
                      : quickState === 'Degraded' ? 'bg-slate-200 text-slate-800'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}>
                    {quickState}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 text-sm">
              <Slider label="Two-wheeler X position (m)" value={bikePosX} min={0} max={20} step={0.5} onChange={setBikePosX} />
              <Slider label="Two-wheeler speed (+X, m/s)" value={bikeSpeedMps} min={0} max={20} step={0.5} onChange={setBikeSpeedMps} />
              <Slider label="Pedestrian X crossing position (m)" value={pedPosX} min={2} max={30} step={0.5} onChange={setPedPosX} />
              <Slider label="Pedestrian Y offset (m)" value={pedPosY} min={-8} max={8} step={0.25} onChange={setPedPosY} />
              <Slider label="Pedestrian speed (+Y, m/s)" value={pedSpeedMps} min={0} max={3} step={0.1} onChange={setPedSpeedMps} />
              <Slider label="Detection/track confidence" value={confidence} min={0.1} max={1.0} step={0.05} onChange={setConfidence} />
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                <input type="checkbox" checked={calibrated} onChange={(e) => setCalibrated(e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
                Camera road-plane calibrated (homography valid)
              </label>
            </div>
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900">Explainable Risk Output</span>
                <RiskBadge level={formulaResult.riskLevel} />
              </div>
              <p className="text-sm text-slate-800">{formulaResult.summary}</p>
              <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-4 font-mono text-xs text-slate-800">
                <div>System State: <strong>{formulaResult.systemState}</strong></div>
                <div>Heuristic Score: <strong>{formulaResult.riskScore ?? 'N/A'}</strong></div>
                <div>Estimated TTC: <strong>{formulaResult.ttcSeconds !== null ? `${formulaResult.ttcSeconds}s` : 'N/A'}</strong></div>
                <div>Closing Speed: <strong>{formulaResult.closingSpeedMps !== null ? `${formulaResult.closingSpeedMps} m/s` : 'N/A'}</strong></div>
                <div>Current Dist: <strong>{formulaResult.currentDistanceM !== null ? `${formulaResult.currentDistanceM} m` : 'N/A'}</strong></div>
                <div>Min Projected: <strong>{formulaResult.minProjectedDistanceM !== null ? `${formulaResult.minProjectedDistanceM} m` : 'N/A'}</strong></div>
              </div>
              {formulaResult.evidence.length > 0 && (
                <ul className="list-disc space-y-1 pl-4 text-xs text-slate-600">
                  {formulaResult.evidence.map((e, i) => <li key={i}>{e}</li>)}
                </ul>
              )}
              <ul className="list-disc space-y-1 pl-4 text-xs text-amber-900">
                {formulaResult.limitations.map((l, i) => <li key={i}>{l}</li>)}
              </ul>
            </div>
          </div>
        </div>
      ) : loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading authoritative Python S01–S25 telemetry pack…
        </div>
      ) : loadErr || !pack || !scenario || !frame ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
          Unable to load Python 3D scenario pack ({loadErr ?? 'empty'}). Run{' '}
          <code className="font-mono text-xs">python cv-engine/simulation/export_sandbox_3d_pack.py</code>.
        </div>
      ) : (
        <>
          {/* Scenario selector & playback bar */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Select 3D simulation scenario"
                  value={scenarioId}
                  onChange={(e) => selectScenario(e.target.value)}
                  className="max-w-md rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium"
                >
                  {pack.scenarios.map((s) => (
                    <option key={s.scenario_id} value={s.scenario_id}>
                      {s.title} [{s.ground_truth.expected_risk_state} → {s.predicted.actual_highest_risk_state}]
                    </option>
                  ))}
                </select>
                <span className="rounded bg-slate-100 px-2 py-1 font-mono text-[11px] text-slate-700">
                  Python {pack.git_commit} · seed={pack.random_seed}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <button
                  onClick={() => setPlaying((p) => !p)}
                  className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 font-semibold text-white hover:bg-teal-800"
                >
                  {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {playing ? 'Pause' : 'Play'}
                </button>
                <button
                  onClick={() => {
                    setPlaying(false)
                    setFrameIdx((i) => (i + 1) % scenario.frames.length)
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
                >
                  <SkipForward className="h-3.5 w-3.5" /> Step
                </button>
                <button
                  onClick={() => setFrameIdx(0)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset
                </button>
                <select
                  aria-label="Playback speed"
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1.5"
                >
                  <option value={0.25}>0.25x</option>
                  <option value={0.5}>0.5x</option>
                  <option value={1}>1x</option>
                  <option value={2}>2x</option>
                </select>
                <button
                  onClick={handleSaveToSupabase}
                  disabled={saving}
                  className="inline-flex items-center gap-1 rounded-lg border border-teal-300 bg-teal-50 px-2.5 py-1.5 font-semibold text-teal-900 hover:bg-teal-100 disabled:opacity-60"
                >
                  <Database className="h-3.5 w-3.5" />
                  {saving ? 'Saving…' : 'Save SIM Run'}
                </button>
                <button
                  onClick={() => void toggleFullscreen()}
                  aria-label="Toggle fullscreen"
                  className="rounded-lg border border-slate-300 p-1.5 text-slate-700 hover:bg-slate-50"
                >
                  {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            {saveStatus && (
              <div
                role={saveStatus.ok ? 'status' : 'alert'}
                className={`rounded-lg border px-3 py-2 text-xs ${
                  saveStatus.ok
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-amber-200 bg-amber-50 text-amber-950'
                }`}
              >
                {saveStatus.text}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="font-mono text-slate-600">
                t = {frame.sim_time_s.toFixed(2)}s / {scenario.duration_s.toFixed(1)}s
              </span>
              <input
                type="range"
                aria-label="Simulation timeline scrubber"
                min={0}
                max={Math.max(0, scenario.frames.length - 1)}
                value={frameIdx}
                onChange={(e) => {
                  setPlaying(false)
                  setFrameIdx(Number(e.target.value))
                }}
                className="min-w-[180px] flex-1 accent-teal-700"
              />
              <div className="flex flex-wrap gap-1">
                {CAMERA_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setCameraPreset(p.id)}
                    className={`rounded px-2 py-1 text-[11px] font-medium ${
                      cameraPreset === p.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Main 3D Viewport + Live Prediction Panel */}
          <div className="grid gap-5 lg:grid-cols-12">
            <div ref={sceneWrapRef} className="space-y-2 lg:col-span-8">
              <div className="relative overflow-hidden rounded-2xl border border-slate-300 bg-slate-950">
                <DigitalTwin3D
                  actors={twinActors}
                  crossingX={scenario.crossing_x_m}
                  ewPhase={frame.signal_ew_phase}
                  conflictDetected={frame.conflict_detected}
                  riskState={frame.risk_state}
                  ttcSeconds={frame.ttc_seconds}
                  petSeconds={frame.pet_seconds}
                  visibility={scenario.visibility}
                  occlusionEnabled={scenario.occlusion_enabled}
                  cameraFailure={scenario.camera_failure}
                  simTimeS={frame.sim_time_s}
                  cameraPreset={cameraPreset}
                  showTrajectories={showTrajectories}
                  showPredictedPaths={showPredictedPaths}
                  showSignalCones={showSignalCones}
                  showRelationColors={showRelationColors}
                  selectedTrackId={selectedTrackId}
                  onSelectTrack={setSelectedTrackId}
                />
                <div className="pointer-events-none absolute left-3 top-3 rounded bg-violet-900/85 px-2.5 py-1 font-mono text-[10px] font-semibold text-white">
                  SIMULATED — NOT LIVE ROAD FOOTAGE · {scenario.scenario_id}
                </div>
              </div>
              <div className="flex flex-wrap gap-3 px-1 text-xs text-slate-600">
                <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={showTrajectories} onChange={(e) => setShowTrajectories(e.target.checked)} /> Trajectories</label>
                <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={showPredictedPaths} onChange={(e) => setShowPredictedPaths(e.target.checked)} /> Predicted paths</label>
                <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={showSignalCones} onChange={(e) => setShowSignalCones(e.target.checked)} /> Signal cones</label>
                <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={showRelationColors} onChange={(e) => setShowRelationColors(e.target.checked)} /> Relation colors</label>
                {selectedTrackId && <span className="font-mono text-teal-700">Selected: {selectedTrackId}</span>}
              </div>
            </div>

            <div className="space-y-4 lg:col-span-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Python Risk Engine</span>
                  <RiskBadge level={mapBadgeLevel(frame.risk_state)} />
                </div>
                <div className="mt-1 text-sm font-bold text-slate-900">{frame.incident_type}</div>
                <p className="mt-1 text-xs text-slate-600">{frame.explanation}</p>

                <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-xs">
                  <StatBox label="Active actors" value={String(frame.actors.length)} />
                  <StatBox label="Ped / 2W" value={`${pedCount} / ${twoWheelerCount}`} />
                  <StatBox label="TTC (s)" value={frame.ttc_seconds !== null ? `${frame.ttc_seconds.toFixed(2)}s` : 'N/A'} />
                  <StatBox label="Observed PET" value={frame.pet_seconds !== null ? `${frame.pet_seconds.toFixed(2)}s` : 'UNAVAILABLE'} />
                  <StatBox label="Min separation" value={frame.minimum_separation_m !== null ? `${frame.minimum_separation_m.toFixed(2)}m` : 'N/A'} />
                  <StatBox label="SIMULATED_ALERT" value={frame.alert_status} />
                  <StatBox label="Confidence" value={`${Math.round(frame.confidence * 100)}%`} />
                  <StatBox label="Latency" value={`${frame.latency_ms.toFixed(2)} ms`} />
                </div>

                <div className="mt-3 text-[11px]">
                  <span className="font-semibold text-slate-700">Reason codes: </span>
                  <span className="font-mono text-slate-600">
                    {frame.reason_codes.length > 0 ? frame.reason_codes.join(', ') : 'NONE'}
                  </span>
                </div>
                <div className="mt-1.5 text-[10px] text-amber-800">
                  World-space sim coordinates only (not physical camera calibration). Heuristic risk score is NOT a calibrated crash probability.
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Ground Truth vs Predicted ({scenario.scenario_id})</h2>
                <div className="mt-2 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600">GT Expected:</span>
                    <span className="font-mono font-semibold text-slate-900">{scenario.ground_truth.expected_risk_state}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Python Actual:</span>
                    <span className="font-mono font-semibold text-slate-900">{scenario.predicted.actual_highest_risk_state}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Comparison:</span>
                    <span className={`font-semibold ${scenario.predicted.matches_expected ? 'text-emerald-700' : 'text-amber-700'}`}>
                      {scenario.predicted.matches_expected ? 'MATCH' : 'DIVERGED (see physics)'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Zone occupied:</span>
                    <span className="font-mono text-slate-700">
                      {frame.occupied_track_ids.length > 0 ? frame.occupied_track_ids.join(', ') : 'Empty'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Event Timeline ({eventsList.length})</h2>
                {eventsList.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">No HIGH_RISK / DEGRADED events triggered in this scenario.</p>
                ) : (
                  <ul className="mt-2 max-h-40 space-y-1.5 overflow-y-auto text-[11px]">
                    {eventsList.map((ev) => (
                      <li key={ev.event_id} className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                        <span className="font-mono font-semibold text-slate-800">t={ev.sim_time_s}s</span>{' '}
                        <span className="font-medium text-slate-900">{ev.risk_state}</span> · {ev.alert_status}
                        <div className="text-slate-600">{ev.incident_type}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          <TtcPetAndWhatIfPanel />

          {/* 25-Scenario Ground-Truth vs Python Comparison Matrix */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  All 25 Deterministic Scenarios — Ground Truth vs Python Engine
                </h2>
                <p className="text-xs text-slate-500">
                  Exact expected-state matches: <strong>{pack.exact_expected_match_count}/{pack.scenario_count}</strong> ·
                  Generated in {pack.total_compute_ms} ms (seed={pack.random_seed}, commit={pack.git_commit}). Click any row to load in 3D.
                </p>
              </div>
              <Link href="/dashboard/evaluator" className="text-xs font-semibold text-teal-700 hover:underline">
                Open Evaluator Hub (95 Qs) →
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2">ID</th>
                    <th className="px-4 py-2">Scenario</th>
                    <th className="px-4 py-2">GT Expected</th>
                    <th className="px-4 py-2">Python Actual</th>
                    <th className="px-4 py-2">Min TTC</th>
                    <th className="px-4 py-2">Min PET</th>
                    <th className="px-4 py-2">Avg ms</th>
                    <th className="px-4 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {pack.scenarios.map((s) => (
                    <tr
                      key={s.scenario_id}
                      onClick={() => selectScenario(s.scenario_id)}
                      className={`cursor-pointer hover:bg-slate-50 ${s.scenario_id === scenarioId ? 'bg-teal-50/70' : ''}`}
                    >
                      <td className="px-4 py-2 font-mono font-semibold text-slate-900">{s.scenario_id}</td>
                      <td className="px-4 py-2 text-slate-800">{s.title}</td>
                      <td className="px-4 py-2 font-mono text-slate-600">{s.ground_truth.expected_risk_state}</td>
                      <td className="px-4 py-2 font-mono font-semibold text-slate-900">{s.predicted.actual_highest_risk_state}</td>
                      <td className="px-4 py-2 font-mono">{s.predicted.min_ttc_s !== null ? `${s.predicted.min_ttc_s}s` : '—'}</td>
                      <td className="px-4 py-2 font-mono">{s.predicted.min_observed_pet_s !== null ? `${s.predicted.min_observed_pet_s}s` : '—'}</td>
                      <td className="px-4 py-2 font-mono text-slate-500">{s.predicted.avg_latency_ms}</td>
                      <td className="px-4 py-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            s.predicted.matches_expected ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {s.predicted.matches_expected ? 'MATCH' : 'DIVERGED'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2">
      <div className="text-[10px] font-sans text-slate-500">{label}</div>
      <div className="truncate font-semibold text-slate-900">{value}</div>
    </div>
  )
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (v: number) => void
}) {
  return (
    <div>
      <div className="flex justify-between text-xs font-medium text-slate-700">
        <span>{label}</span>
        <span className="font-mono">{value}</span>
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
