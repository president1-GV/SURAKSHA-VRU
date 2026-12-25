'use client'

import Link from 'next/link'

export interface IntersectionSummaryCounts {
  high: number
  medium: number
  low: number
  unknown: number
  realCount: number
  simCount: number
  cameraCount: number
  calibratedCount: number
}

/**
 * Clean 4-way Indian left-hand traffic intersection schematic inspired by
 * enterprise ITS analytics dashboards. Strictly displays real queried counts;
 * never fabricates per-lane turning-movement numbers when directional sensor
 * telemetry is unavailable.
 */
export function IntersectionMovementDiagram({
  counts,
  modeLabel,
}: {
  counts: IntersectionSummaryCounts
  modeLabel: string
}) {
  const total = counts.high + counts.medium + counts.low + counts.unknown
  const hasReal = counts.realCount > 0

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Intersection Conflict Schematic &amp; Density Legend
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Top-down left-hand traffic schematic ({modeLabel}). Per-lane turning counts show <span className="font-mono">N/A</span> until directional trajectory counters are ingested.
          </p>
        </div>
        <Link
          href="/dashboard/hotspots"
          className="rounded-lg border border-[#0f2437]/20 bg-[#0f2437] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#193652]"
        >
          Open Geographic Heatmap
        </Link>
      </div>

      <div className="mt-4 grid gap-6 lg:grid-cols-3">
        {/* SVG 4-way Intersection Schematic */}
        <div className="flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-3 lg:col-span-2">
          <svg
            viewBox="0 0 520 320"
            className="h-auto w-full max-w-[540px]"
            role="img"
            aria-label="4-way intersection conflict schematic"
          >
            {/* Background quadrants */}
            <rect x="0" y="0" width="520" height="320" fill="#f8fafc" />
            <rect x="20" y="16" width="175" height="92" rx="6" fill="#e2e8f0" />
            <rect x="325" y="16" width="175" height="92" rx="6" fill="#e2e8f0" />
            <rect x="20" y="212" width="175" height="92" rx="6" fill="#e2e8f0" />
            <rect x="325" y="212" width="175" height="92" rx="6" fill="#e2e8f0" />

            {/* Roads */}
            <rect x="195" y="0" width="130" height="320" fill="#475569" />
            <rect x="0" y="108" width="520" height="104" fill="#475569" />

            {/* Center dashed markings */}
            <line x1="260" y1="0" x2="260" y2="108" stroke="#facc15" strokeWidth="2.5" strokeDasharray="8 6" />
            <line x1="260" y1="212" x2="260" y2="320" stroke="#facc15" strokeWidth="2.5" strokeDasharray="8 6" />
            <line x1="0" y1="160" x2="195" y2="160" stroke="#facc15" strokeWidth="2.5" strokeDasharray="8 6" />
            <line x1="325" y1="160" x2="520" y2="160" stroke="#facc15" strokeWidth="2.5" strokeDasharray="8 6" />

            {/* Zebra Crossings */}
            {[116, 130, 144, 170, 184, 198].map((y) => (
              <rect key={`w-${y}`} x="176" y={y} width="16" height="8" fill="#f8fafc" />
            ))}
            {[116, 130, 144, 170, 184, 198].map((y) => (
              <rect key={`e-${y}`} x="328" y={y} width="16" height="8" fill="#f8fafc" />
            ))}

            {/* Central Conflict Zone */}
            <rect
              x="202"
              y="116"
              width="116"
              height="88"
              rx="6"
              fill={counts.high > 0 ? '#ef4444' : counts.medium > 0 ? '#f59e0b' : '#0ea5e9'}
              fillOpacity={counts.high > 0 ? 0.34 : 0.18}
              stroke={counts.high > 0 ? '#dc2626' : counts.medium > 0 ? '#d97706' : '#0284c7'}
              strokeWidth="2"
              strokeDasharray="6 4"
            />
            <text x="260" y="155" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="700">
              {total} EVENT{total === 1 ? '' : 'S'}
            </text>
            <text x="260" y="172" textAnchor="middle" fill="#e2e8f0" fontSize="9.5" fontFamily="monospace">
              {hasReal ? 'INCLUDES REAL' : 'SIM / NO REAL'}
            </text>

            {/* Approach Telemetry Callout Boxes (Honest N/A until lane counters exist) */}
            <g transform="translate(212, 22)">
              <rect width="96" height="44" rx="4" fill="#ffffff" stroke="#cbd5e1" />
              <text x="48" y="17" textAnchor="middle" fontSize="9" fontWeight="700" fill="#334155">NB / SB FLOW</text>
              <text x="48" y="33" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#64748b">L: N/A · T: N/A</text>
            </g>
            <g transform="translate(212, 254)">
              <rect width="96" height="44" rx="4" fill="#ffffff" stroke="#cbd5e1" />
              <text x="48" y="17" textAnchor="middle" fontSize="9" fontWeight="700" fill="#334155">CROSSING VRU</text>
              <text x="48" y="33" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#0f766e">HIGH: {counts.high}</text>
            </g>
            <g transform="translate(34, 138)">
              <rect width="122" height="44" rx="4" fill="#ffffff" stroke="#cbd5e1" />
              <text x="61" y="17" textAnchor="middle" fontSize="9" fontWeight="700" fill="#334155">EB APPROACH (LHT)</text>
              <text x="61" y="33" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#64748b">2W / Car: N/A</text>
            </g>
            <g transform="translate(364, 138)">
              <rect width="122" height="44" rx="4" fill="#ffffff" stroke="#cbd5e1" />
              <text x="61" y="17" textAnchor="middle" fontSize="9" fontWeight="700" fill="#334155">WB APPROACH (LHT)</text>
              <text x="61" y="33" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#64748b">2W / Car: N/A</text>
            </g>

            {/* Movement directional arrows */}
            <path d="M160 186 L186 186" stroke="#10b981" strokeWidth="2.5" markerEnd="url(#arrGreen)" />
            <path d="M360 134 L334 134" stroke="#ef4444" strokeWidth="2.5" markerEnd="url(#arrRed)" />
            <path d="M236 74 L236 100" stroke="#38bdf8" strokeWidth="2.5" markerEnd="url(#arrBlue)" />
            <path d="M284 246 L284 220" stroke="#f59e0b" strokeWidth="2.5" markerEnd="url(#arrAmber)" />

            <defs>
              <marker id="arrGreen" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto">
                <path d="M0,0 L6,3 L0,6 Z" fill="#10b981" />
              </marker>
              <marker id="arrRed" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto">
                <path d="M0,0 L6,3 L0,6 Z" fill="#ef4444" />
              </marker>
              <marker id="arrBlue" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto">
                <path d="M0,0 L6,3 L0,6 Z" fill="#38bdf8" />
              </marker>
              <marker id="arrAmber" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto">
                <path d="M0,0 L6,3 L0,6 Z" fill="#f59e0b" />
              </marker>
            </defs>
          </svg>
        </div>

        {/* Density Scale & Provenance Legend (Image 1 style) */}
        <div className="flex flex-col justify-between gap-4 rounded-lg border border-slate-200 bg-white p-4 text-xs">
          <div>
            <h3 className="font-semibold text-slate-900">Conflict Concentration Scale</h3>
            <div
              className="mt-2 h-3 w-full rounded-full border border-slate-200"
              style={{
                background:
                  'linear-gradient(90deg, #10b981 0%, #84cc16 25%, #facc15 50%, #f97316 75%, #dc2626 100%)',
              }}
            />
            <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-500">
              <span>Low</span>
              <span>Caution</span>
              <span>High Risk</span>
            </div>
          </div>

          <div className="space-y-1.5 border-t border-slate-100 pt-3">
            <LegendRow color="bg-red-600" label="HIGH / Critical Conflict" count={counts.high} />
            <LegendRow color="bg-amber-500" label="MEDIUM / Caution" count={counts.medium} />
            <LegendRow color="bg-emerald-600" label="LOW / Normal" count={counts.low} />
            <LegendRow color="bg-slate-500" label="UNKNOWN / Degraded" count={counts.unknown} />
          </div>

          <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-600">
            <strong>Sites calibrated:</strong> {counts.calibratedCount} / {counts.cameraCount}. Turning-movement counts require directional track-counting pipelines on calibrated cameras.
          </div>
        </div>
      </div>
    </div>
  )
}

function LegendRow({ color, label, count }: { color: string; label: string; count: number }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="flex items-center gap-2 text-slate-700">
        <span className={`h-2.5 w-2.5 rounded-sm ${color}`} />
        {label}
      </span>
      <span className="font-mono font-semibold text-slate-900">{count}</span>
    </div>
  )
}
