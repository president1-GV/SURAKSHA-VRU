'use client'

import { useMemo, useState } from 'react'
import { evaluateSandboxScenario } from '@/lib/risk-math'
import { ModeBadge, RiskBadge } from '@/components/status-badge'

export default function SandboxPage() {
  const [bikePosX, setBikePosX] = useState(0)
  const [bikeSpeedMps, setBikeSpeedMps] = useState(10)
  const [pedPosX, setPedPosX] = useState(15)
  const [pedPosY, setPedPosY] = useState(-2.25)
  const [pedSpeedMps, setPedSpeedMps] = useState(1.5)
  const [calibrated, setCalibrated] = useState(true)
  const [confidence, setConfidence] = useState(0.9)

  const result = useMemo(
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Interactive TTC &amp; Risk Sandbox</h1>
        <ModeBadge mode="SIMULATED" />
      </div>
      <div className="rounded-lg border border-violet-200 bg-violet-50 px-4 py-3 text-xs text-violet-950">
        <strong>SIMULATED CALCULATOR ONLY:</strong> Mirrors the 2D constant-velocity TTC math in{' '}
        <code className="font-mono">cv-engine/cv_engine/ttc_pet.py</code>. Outputs are NOT live camera detections and are NOT written to real event logs.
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
            <RiskBadge level={result.riskLevel} />
          </div>
          <p className="text-sm text-slate-800">{result.summary}</p>

          <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-4 font-mono text-xs text-slate-800">
            <div>System State: <strong>{result.systemState}</strong></div>
            <div>Heuristic Score: <strong>{result.riskScore ?? 'N/A'}</strong></div>
            <div>Estimated TTC: <strong>{result.ttcSeconds !== null ? `${result.ttcSeconds}s` : 'N/A'}</strong></div>
            <div>Closing Speed: <strong>{result.closingSpeedMps !== null ? `${result.closingSpeedMps} m/s` : 'N/A'}</strong></div>
            <div>Current Dist: <strong>{result.currentDistanceM !== null ? `${result.currentDistanceM} m` : 'N/A'}</strong></div>
            <div>Min Projected: <strong>{result.minProjectedDistanceM !== null ? `${result.minProjectedDistanceM} m` : 'N/A'}</strong></div>
          </div>

          {result.evidence.length > 0 && (
            <div className="text-xs">
              <div className="font-semibold text-slate-700">Evidence</div>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-600">
                {result.evidence.map((e, i) => <li key={i}>{e}</li>)}
              </ul>
            </div>
          )}

          <div className="text-xs">
            <div className="font-semibold text-amber-800">Limitations</div>
            <ul className="mt-1 list-disc space-y-1 pl-4 text-amber-900">
              {result.limitations.map((l, i) => <li key={i}>{l}</li>)}
            </ul>
          </div>
        </div>
      </div>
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
