'use client'

import Link from 'next/link'
import { CloudRain, Database, ExternalLink, Network, ShieldCheck } from 'lucide-react'
import {
  WEATHER_PHYSICS,
  type RoadEdgeTelemetry,
  type WeatherPhysicsPreset,
} from '@/lib/city-road-network'
import {
  SIMULATION_DATASET_CATALOG,
  type ProvenanceLabel,
} from '@/lib/dataset-replay-catalog'

interface NetworkAndDatasetPanelProps {
  edgeTelemetry: RoadEdgeTelemetry[]
  activeRoadsCount: number
  closedEdgeIds: Set<string>
  weatherPreset: WeatherPhysicsPreset
  onToggleEdgeClosure: (edgeId: string) => void
  onSelectMode: (mode: 'city_emergency' | 'sumo_replay' | 'interactive') => void
}

const PROVENANCE_STYLES: Record<ProvenanceLabel, string> = {
  REAL_DATA_REPLAY: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  DATASET_DERIVED: 'bg-sky-100 text-sky-800 border-sky-200',
  HYBRID: 'bg-teal-100 text-teal-800 border-teal-200',
  SYNTHETIC: 'bg-violet-100 text-violet-800 border-violet-200',
  LIVE_INPUT: 'bg-amber-100 text-amber-800 border-amber-200',
}

export function NetworkAndDatasetPanel({
  edgeTelemetry,
  activeRoadsCount,
  closedEdgeIds,
  weatherPreset,
  onToggleEdgeClosure,
  onSelectMode,
}: NetworkAndDatasetPanelProps) {
  const wCfg = WEATHER_PHYSICS[weatherPreset]
  const totalVehiclesOnNet = edgeTelemetry.reduce((s, e) => s + e.vehicleCount, 0)
  const secondaryActive = edgeTelemetry.filter((e) => e.classification !== 'arterial' && e.vehicleCount > 0).length
  const secondaryTotal = edgeTelemetry.filter((e) => e.classification !== 'arterial').length

  return (
    <div className="space-y-5">
      {/* Live Road-Network Graph Telemetry & Interactive Closure Control */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Network className="h-4 w-4 text-teal-700" />
              Connected City Road Network (13 Nodes · 18 Bidirectional Edges · Indian LHT)
            </h2>
            <p className="text-[11px] text-slate-500">
              Click <strong>Close / Reopen</strong> on any road segment to force live Dijkstra rerouting across the remaining connected graph.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 font-mono text-[10px] font-bold">
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-emerald-800">
              Active Roads: {activeRoadsCount} / {edgeTelemetry.length}
            </span>
            <span className="rounded-full bg-sky-50 border border-sky-200 px-2.5 py-1 text-sky-800">
              Secondary Active: {secondaryActive} / {secondaryTotal}
            </span>
            <span className="rounded-full bg-slate-100 border border-slate-200 px-2.5 py-1 text-slate-800">
              Network Veh: {totalVehiclesOnNet}
            </span>
          </div>
        </div>
        <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-50 text-[10px] font-semibold uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2">Road Segment</th>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2">Fwd / Rev</th>
                <th className="px-3 py-2">Avg km/h</th>
                <th className="px-3 py-2">Util %</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Why? (Live State Explanation)</th>
                <th className="px-3 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[11px]">
              {edgeTelemetry.map((e) => {
                const isClosed = closedEdgeIds.has(e.edgeId)
                return (
                  <tr key={e.edgeId} className={isClosed ? 'bg-red-50/50' : 'hover:bg-slate-50'}>
                    <td className="px-4 py-2 font-semibold text-slate-900">
                      {e.name}
                      <span className="ml-1.5 font-mono text-[9px] text-slate-400">{e.edgeId}</span>
                    </td>
                    <td className="px-3 py-2 font-mono text-[10px] text-slate-600">{e.classification.replace('_', ' ')}</td>
                    <td className="px-3 py-2 font-mono font-semibold text-slate-800">{e.forwardCount} / {e.reverseCount}</td>
                    <td className="px-3 py-2 font-mono">{e.avgSpeedKmh.toFixed(1)}</td>
                    <td className="px-3 py-2 font-mono">{e.utilizationPct}%</td>
                    <td className="px-3 py-2">
                      <span className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                        e.status === 'CLOSED'
                          ? 'bg-red-100 text-red-800'
                          : e.status === 'CONGESTED'
                            ? 'bg-amber-100 text-amber-800'
                            : e.status === 'MODERATE'
                              ? 'bg-sky-100 text-sky-800'
                              : e.status === 'FREE'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-600'
                      }`}>
                        {e.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-[10px] text-slate-600 max-w-[260px]">{e.explanation}</td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => onToggleEdgeClosure(e.edgeId)}
                        className={`rounded px-2 py-1 text-[10px] font-semibold transition-colors ${
                          isClosed
                            ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                            : 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                        }`}
                      >
                        {isClosed ? 'Reopen' : 'Close'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Weather Physics Model & Dataset Replay Provenance */}
      <div className="grid gap-5 lg:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <CloudRain className="h-4 w-4 text-sky-700" />
            Active Weather Physics ({wCfg.label})
          </h3>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-lg bg-slate-50 border border-slate-100 p-2.5">
              <div className="text-[10px] text-slate-500">Friction (μ)</div>
              <div className="font-mono font-bold text-slate-900">{wCfg.frictionMu.toFixed(2)}</div>
            </div>
            <div className="rounded-lg bg-slate-50 border border-slate-100 p-2.5">
              <div className="text-[10px] text-slate-500">Cruise Factor</div>
              <div className="font-mono font-bold text-slate-900">{Math.round(wCfg.speedFactor * 100)}%</div>
            </div>
            <div className="rounded-lg bg-slate-50 border border-slate-100 p-2.5">
              <div className="text-[10px] text-slate-500">Visibility</div>
              <div className="font-mono font-bold text-slate-900">{wCfg.visibilityM} m</div>
            </div>
            <div className="rounded-lg bg-slate-50 border border-slate-100 p-2.5">
              <div className="text-[10px] text-slate-500">Reaction Time</div>
              <div className="font-mono font-bold text-slate-900">{wCfg.reactionTimeS.toFixed(2)} s</div>
            </div>
          </div>
          <p className="text-[11px] text-slate-600">{wCfg.note}</p>
          <div className="flex items-start gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-[10px] text-emerald-900">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>Scalar braking/visibility assumptions applied deterministically across active vehicles. Not claimed as validated real-world hydroplaning physics.</span>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Database className="h-4 w-4 text-teal-700" />
              Dataset-to-Simulation Replay & Honest Provenance Catalog
            </h3>
            <span className="font-mono text-[10px] text-slate-500">Never fakes trajectories from still images</span>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {SIMULATION_DATASET_CATALOG.map((ds) => (
              <div key={ds.id} className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-xs space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold text-slate-900 leading-snug">{ds.name}</div>
                  <span className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold ${PROVENANCE_STYLES[ds.provenance]}`}>
                    {ds.provenance.replace(/_/g, ' ')}
                  </span>
                </div>
                <div className="text-[10px] text-slate-600">{ds.format}</div>
                <div className="text-[10px] text-slate-500">{ds.limitation}</div>
                <div className="flex items-center justify-between pt-1">
                  <span className="font-mono text-[9px] font-semibold text-slate-500">
                    {ds.canReplayDirectly ? 'Direct replay supported' : ds.hasTrajectories ? 'Video / uncalibrated' : 'Image-only / stats'}
                  </span>
                  {ds.linkedMode ? (
                    <button
                      type="button"
                      onClick={() => onSelectMode(ds.linkedMode!)}
                      className="rounded bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-slate-800"
                    >
                      Load Mode
                    </button>
                  ) : ds.actionHref ? (
                    <Link href={ds.actionHref} className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-teal-700 hover:underline">
                      Open <ExternalLink className="h-2.5 w-2.5" />
                    </Link>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
