'use client'

import {
  Activity,
  Ambulance,
  CheckCircle2,
  Clock,
  ShieldAlert,
  SlidersHorizontal,
  TrafficCone,
} from 'lucide-react'
import {
  ACCIDENT_STAGE_LABELS,
  ACCIDENT_STAGE_ORDER,
  CITY_EMERGENCY_SCENARIOS,
  compareCityCountermeasures,
  type CityActorState,
  type CityInterventions,
  type CitySimSnapshot,
} from '@/lib/city-emergency-engine'
import { useMemo } from 'react'

interface CityEmergencyPanelProps {
  snapshot: CitySimSnapshot
  scenarioId: string
  interventions: CityInterventions
  seed: number
  selectedActor: CityActorState | null
  onSelectScenario: (id: string) => void
  onToggleIntervention: (key: keyof CityInterventions) => void
  onJumpToStage: (stageIdx: number) => void
  onScrubTime: (timeS: number) => void
  onClearSelection: () => void
}

export function CityEmergencyPanel({
  snapshot,
  scenarioId,
  interventions,
  seed,
  selectedActor,
  onSelectScenario,
  onToggleIntervention,
  onJumpToStage,
  onScrubTime,
  onClearSelection,
}: CityEmergencyPanelProps) {
  const comparison = useMemo(
    () => compareCityCountermeasures(scenarioId, interventions, seed),
    [scenarioId, interventions, seed]
  )
  const activeScenario = CITY_EMERGENCY_SCENARIOS.find((s) => s.scenarioId === scenarioId) ?? CITY_EMERGENCY_SCENARIOS[0]
  const m = snapshot.metrics

  return (
    <div className="space-y-5">
      {/* Synchronized 9-Stage Accident-to-Recovery Stepper + Timeline Scrubber */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Activity className="h-4 w-4 text-teal-700" />
              9-Stage Accident, Emergency Response & Recovery Lifecycle
            </h2>
            <p className="text-[11px] text-slate-600">
              Click any stage or scrub the timeline to inspect synchronized physics, emergency dispatch, queue buildup, and reopening.
            </p>
          </div>
          <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-amber-800">
            SIMULATED 108 — NOT SENT TO REAL SERVICES
          </span>
        </div>

        {/* Interactive Stage Pills */}
        <div className="grid gap-1.5 sm:grid-cols-3 lg:grid-cols-9">
          {ACCIDENT_STAGE_ORDER.map((st, idx) => {
            const isCurrent = snapshot.stageIndex === idx
            const isPast = snapshot.stageIndex > idx
            return (
              <button
                key={st}
                type="button"
                onClick={() => onJumpToStage(idx)}
                className={`rounded-lg border px-2 py-2 text-left text-[10px] font-semibold transition-all ${
                  isCurrent
                    ? 'border-teal-600 bg-teal-600 text-white shadow-sm'
                    : isPast
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-white'
                }`}
              >
                <div className="truncate leading-tight">{ACCIDENT_STAGE_LABELS[st]}</div>
              </button>
            )
          })}
        </div>

        {/* Synchronized Timeline Scrubber */}
        <div className="flex items-center gap-3 pt-1">
          <span className="font-mono text-[11px] font-bold text-slate-700">t = {snapshot.simTimeS.toFixed(1)}s</span>
          <input
            type="range"
            min={0}
            max={snapshot.durationS}
            step={0.2}
            value={snapshot.simTimeS}
            onChange={(e) => onScrubTime(Number(e.target.value))}
            aria-label="Timeline scrubber"
            className="flex-1 accent-teal-700"
          />
          <span className="font-mono text-[11px] text-slate-500">{snapshot.durationS.toFixed(0)}s</span>
        </div>
      </section>

      {/* Emergency Response, Traffic Disruption & Selected Actor Inspector */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Emergency Response Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Ambulance className="h-4 w-4 text-red-600" />
              Emergency Response (AMB-108-A)
            </h3>
            <span className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
              m.ambulanceStatus === 'ON_SCENE'
                ? 'bg-red-100 text-red-800'
                : m.ambulanceStatus === 'EN_ROUTE' || m.ambulanceStatus === 'DISPATCHED'
                  ? 'bg-amber-100 text-amber-800'
                  : m.ambulanceStatus === 'COMPLETED'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-100 text-slate-700'
            }`}>
              {m.ambulanceStatus}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <MetricBox label="Route Remaining" value={`${m.ambulanceDistanceM.toFixed(0)} m`} />
            <MetricBox label="Live ETA" value={m.emergencyEtaS !== null ? `${m.emergencyEtaS.toFixed(1)} s` : m.ambulanceArrivalTimeS !== null ? 'ARRIVED' : 'STANDBY'} />
            <MetricBox label="Alert Time" value={m.alertGeneratedTimeS !== null ? `${m.alertGeneratedTimeS.toFixed(1)} s` : '—'} />
            <MetricBox label="Response Time" value={m.ambulanceArrivalTimeS !== null ? `${m.ambulanceArrivalTimeS.toFixed(1)} s` : '—'} />
          </div>
          <p className="text-[11px] text-slate-500">
            Routes strictly along connected City Hospital → West Connector → Main Arterial roads (never teleports through buildings).
          </p>
        </div>

        {/* Traffic Congestion & Closure Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <TrafficCone className="h-4 w-4 text-amber-600" />
              Road Closure & Congestion
            </h3>
            <span className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
              m.roadClosureStatus === 'FULL_ROAD_CLOSURE'
                ? 'bg-red-100 text-red-800'
                : m.roadClosureStatus === 'PARTIAL_LANE_CLOSURE'
                  ? 'bg-amber-100 text-amber-800'
                  : m.roadClosureStatus === 'REOPENING'
                    ? 'bg-sky-100 text-sky-800'
                    : 'bg-emerald-100 text-emerald-800'
            }`}>
              {m.roadClosureStatus.replace(/_/g, ' ')}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <MetricBox label="Queue Len" value={`${m.queueLengthM} m`} />
            <MetricBox label="Queued" value={`${m.queuedVehicles}`} />
            <MetricBox label="Avg Speed" value={`${m.avgSpeedKmh} km/h`} />
            <MetricBox label="Capacity Drop" value={`${m.capacityReductionPct}%`} />
            <MetricBox label="Total Delay" value={`${m.accumulatedDelayS} s`} />
            <MetricBox label="Diverted" value={`${m.divertedVehicles}`} />
          </div>
          <p className="text-[11px] text-slate-500">
            Emergent from car-following braking & headway physics. Recovery time: <strong>{m.recoveryTimeS !== null ? `${m.recoveryTimeS.toFixed(1)} s` : 'Pending / Open'}</strong>.
          </p>
        </div>

        {/* Selected Object Inspector */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <ShieldAlert className="h-4 w-4 text-sky-700" />
              Selected City Actor
            </h3>
            {selectedActor && (
              <button type="button" onClick={onClearSelection} className="text-[11px] font-semibold text-slate-500 hover:text-slate-800">
                Clear
              </button>
            )}
          </div>
          {selectedActor ? (
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <MetricBox label="Track ID" value={selectedActor.trackId} />
              <MetricBox label="Class" value={selectedActor.className.replace(/_/g, ' ')} />
              <MetricBox label="Speed" value={`${(selectedActor.speedMps * 3.6).toFixed(1)} km/h`} />
              <MetricBox label="Heading" value={`${selectedActor.headingDeg.toFixed(0)}°`} />
              <MetricBox label="Position" value={`(${selectedActor.x.toFixed(1)}, ${selectedActor.y.toFixed(1)})m`} />
              <MetricBox label="Status" value={selectedActor.incidentAffected ? 'INCIDENT' : selectedActor.queued ? 'QUEUED' : selectedActor.diverted ? 'DIVERTED' : selectedActor.yielding ? 'YIELDING' : 'MOVING'} />
              <div className="col-span-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-700">
                Route: <strong>{selectedActor.routeLabel}</strong>
              </div>
            </div>
          ) : (
            <div className="flex h-[126px] items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 text-center text-xs text-slate-500">
              Click any vehicle, motorcycle, pedestrian, police unit, or ambulance in the 3D city viewport to inspect live state.
            </div>
          )}
        </div>
      </div>

      {/* City Emergency Scenarios & Controlled Before-vs-After Countermeasure Comparison */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">City Emergency Scenario Library (E01–E06)</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {CITY_EMERGENCY_SCENARIOS.map((sc) => {
              const active = sc.scenarioId === scenarioId
              return (
                <button
                  key={sc.scenarioId}
                  type="button"
                  onClick={() => onSelectScenario(sc.scenarioId)}
                  className={`rounded-xl border p-3 text-left text-xs transition-all ${
                    active ? 'border-teal-600 bg-teal-50 ring-1 ring-teal-500' : 'border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono font-bold text-slate-900">{sc.scenarioId}</span>
                    <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[9px] font-bold text-slate-700">
                      μ={sc.frictionMu.toFixed(2)} · {sc.closureType === 'FULL_CLOSURE' ? 'FULL' : 'PARTIAL'}
                    </span>
                  </div>
                  <div className="mt-1 font-semibold text-slate-800">{sc.shortLabel}</div>
                  <div className="mt-0.5 line-clamp-2 text-[10px] text-slate-500">{sc.description}</div>
                </button>
              )
            })}
          </div>
          <p className="text-[10px] text-slate-500">
            <strong>Active scenario limitation:</strong> {activeScenario.limitations}
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <SlidersHorizontal className="h-4 w-4 text-teal-700" />
              Controlled Before-vs-After Countermeasure Comparison
            </h3>
            <p className="text-[11px] text-slate-500">
              Same scenario ({scenarioId}) & seed ({seed}). Simulated delta only — does not prove real-world fatality reduction.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px]">
            {([
              ['speedBreaker', 'Speed Breaker'],
              ['signalYield', 'Signalized Yield'],
              ['reducedLimit30', '30 km/h Limit'],
              ['greenCorridor', 'Green Corridor (Amb)'],
            ] as Array<[keyof CityInterventions, string]>).map(([k, lbl]) => (
              <label key={k} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={interventions[k]}
                  onChange={() => onToggleIntervention(k)}
                  className="accent-teal-700"
                />
                {lbl}
              </label>
            ))}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Metric</th>
                  <th className="px-3 py-2">Baseline (No Intervention)</th>
                  <th className="px-3 py-2">With Interventions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                <tr>
                  <td className="px-3 py-2 font-sans font-medium text-slate-700">Collision Occurred</td>
                  <td className={`px-3 py-2 font-bold ${comparison.baseline.collision ? 'text-red-600' : 'text-emerald-700'}`}>
                    {comparison.baseline.collision ? 'YES' : 'NO'}
                  </td>
                  <td className={`px-3 py-2 font-bold ${comparison.withInterventions.collision ? 'text-red-600' : 'text-emerald-700'}`}>
                    {comparison.withInterventions.collision ? 'YES' : 'NO (AVOIDED)'}
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-sans font-medium text-slate-700">Min Predicted TTC</td>
                  <td className="px-3 py-2">{comparison.baseline.minTtcS !== null ? `${comparison.baseline.minTtcS.toFixed(2)}s` : '—'}</td>
                  <td className="px-3 py-2">{comparison.withInterventions.minTtcS !== null ? `${comparison.withInterventions.minTtcS.toFixed(2)}s` : '—'}</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-sans font-medium text-slate-700">Peak Queue Length</td>
                  <td className="px-3 py-2">{comparison.baseline.peakQueueM.toFixed(1)} m ({comparison.baseline.peakQueuedVehicles} veh)</td>
                  <td className="px-3 py-2">{comparison.withInterventions.peakQueueM.toFixed(1)} m ({comparison.withInterventions.peakQueuedVehicles} veh)</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-sans font-medium text-slate-700">Ambulance Response Time</td>
                  <td className="px-3 py-2">{comparison.baseline.responseTimeS !== null ? `${comparison.baseline.responseTimeS.toFixed(1)}s` : 'N/A'}</td>
                  <td className="px-3 py-2">{comparison.withInterventions.responseTimeS !== null ? `${comparison.withInterventions.responseTimeS.toFixed(1)}s` : 'N/A'}</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-sans font-medium text-slate-700">Total Vehicle Delay</td>
                  <td className="px-3 py-2">{comparison.baseline.totalDelayS.toFixed(1)}s</td>
                  <td className="px-3 py-2">{comparison.withInterventions.totalDelayS.toFixed(1)}s</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Synchronized Event Log */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Clock className="h-4 w-4 text-teal-700" />
            Incident & Emergency Response Event Timeline ({snapshot.events.length})
          </h3>
          <span className="font-mono text-[10px] font-semibold text-violet-700">SIMULATION ONLY</span>
        </div>
        <div className="divide-y divide-slate-100">
          {snapshot.events.map((ev) => (
            <div key={ev.eventId} className="flex items-start justify-between gap-4 px-5 py-2.5 text-xs">
              <div className="flex items-start gap-2.5">
                {ev.severity === 'resolved' ? (
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                ) : (
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${ev.severity === 'critical' ? 'bg-red-500' : ev.severity === 'warning' ? 'bg-amber-500' : 'bg-sky-500'}`} />
                )}
                <div>
                  <div className="font-semibold text-slate-900">{ev.title}</div>
                  <div className="text-[11px] text-slate-500">{ev.detail}</div>
                </div>
              </div>
              <span className="shrink-0 font-mono text-[11px] font-semibold text-slate-600">t={ev.simTimeS.toFixed(1)}s</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

function MetricBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-2">
      <div className="text-[10px] font-medium text-slate-500">{label}</div>
      <div className="mt-0.5 font-mono text-xs font-bold text-slate-900">{value}</div>
    </div>
  )
}
