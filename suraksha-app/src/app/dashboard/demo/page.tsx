'use client'

import { useState } from 'react'
import { Play, RotateCcw } from 'lucide-react'
import { ModeBadge } from '@/components/status-badge'

interface DemoScenario {
  id: string
  title: string
  expected: 'LOW' | 'CAUTION' | 'HIGH' | 'CRITICAL' | 'INSUFFICIENT_DATA'
  score: number | null
  ttc: string
  summary: string
  evidence: string[]
  bike: { x: number; y: number; dx: number; dy: number }
  ped: { x: number; y: number; dx: number; dy: number }
}

const SCENARIOS: DemoScenario[] = [
  {
    id: 'demo_1_normal',
    title: 'DEMO 1 — Normal road movement',
    expected: 'LOW',
    score: 10,
    ttc: 'N/A (no convergence)',
    summary: 'Two-wheeler and pedestrian are on separated parallel paths.',
    evidence: ['Projected separation > conflict envelope', 'Zero false warning triggered'],
    bike: { x: 15, y: 50, dx: 26, dy: 0 },
    ped: { x: 55, y: 20, dx: 6, dy: 0 },
  },
  {
    id: 'demo_2_caution',
    title: 'DEMO 2 — Pedestrian approaching road',
    expected: 'CAUTION',
    score: 36,
    ttc: '4.1s (horizon watch)',
    summary: 'Pedestrian moving toward the configured crossing zone while a two-wheeler approaches.',
    evidence: ['Closing distance observed', 'Confidence sufficient; TTC approaching caution band'],
    bike: { x: 12, y: 50, dx: 22, dy: 0 },
    ped: { x: 74, y: 80, dx: 0, dy: -16 },
  },
  {
    id: 'demo_3_high',
    title: 'DEMO 3 — Pedestrian & motorcycle crossing conflict',
    expected: 'HIGH',
    score: 68,
    ttc: '2.6s',
    summary: 'Predicted trajectories converge inside the crossing zone within the warning horizon.',
    evidence: ['Intersecting projected paths', 'Relative separation decreasing', 'Preventive cue recommended'],
    bike: { x: 18, y: 50, dx: 28, dy: 0 },
    ped: { x: 64, y: 74, dx: 0, dy: -22 },
  },
  {
    id: 'demo_4_critical',
    title: 'DEMO 4 — Imminent crossing collision path',
    expected: 'CRITICAL',
    score: 96.1,
    ttc: '0.31s (simulated exact)',
    summary: 'Short estimated TTC (0.31s) and observed PET (0.90s) inside conflict zone.',
    evidence: ['Exact 2D first-contact TTC = 0.312s', 'Observed conflict-zone PET = 0.90s', 'Alert cooldown armed (5s)'],
    bike: { x: 25, y: 50, dx: 35, dy: 0 },
    ped: { x: 60, y: 62, dx: 0, dy: -18 },
  },
  {
    id: 'demo_5_merge',
    title: 'DEMO 5 — Two-wheeler & car merging conflict',
    expected: 'HIGH',
    score: 64,
    ttc: '2.8s',
    summary: 'Lateral merging path brings a two-wheeler into a car envelope.',
    evidence: ['Converging relative velocity', 'Vulnerable road user (two-wheeler) involved'],
    bike: { x: 20, y: 62, dx: 30, dy: -10 },
    ped: { x: 58, y: 36, dx: 12, dy: 14 },
  },
  {
    id: 'demo_6_night',
    title: 'DEMO 6 — Poor night-time visibility',
    expected: 'INSUFFICIENT_DATA',
    score: null,
    ttc: 'UNAVAILABLE',
    summary: 'Video quality UNUSABLE (underexposed + blurred). Unsafe warning suppressed.',
    evidence: ['UNDEREXPOSED_LOW_LIGHT', 'BLURRED_OR_DEFOCUSED', 'System entered DEGRADED state'],
    bike: { x: 22, y: 52, dx: 18, dy: 0 },
    ped: { x: 58, y: 68, dx: 0, dy: -8 },
  },
  {
    id: 'demo_7_occlusion',
    title: 'DEMO 7 — Heavy occlusion (low confidence)',
    expected: 'INSUFFICIENT_DATA',
    score: null,
    ttc: 'UNAVAILABLE',
    summary: 'Detector confidence 0.25 < threshold 0.45. System enters DEGRADED state.',
    evidence: ['Partial track occlusion', 'Unsafe automated claims suppressed'],
    bike: { x: 20, y: 50, dx: 16, dy: 0 },
    ped: { x: 56, y: 58, dx: 0, dy: -8 },
  },
  {
    id: 'demo_8_multi',
    title: 'DEMO 8 — Multiple road-user interaction',
    expected: 'CRITICAL',
    score: 92,
    ttc: '0.5s (simulated)',
    summary: 'Motorcycle, pedestrian, and car simultaneously approaching crossing area.',
    evidence: ['3 tracked road users', 'Primary conflict pair flagged: two_wheeler + pedestrian'],
    bike: { x: 24, y: 50, dx: 34, dy: 0 },
    ped: { x: 58, y: 66, dx: 0, dy: -20 },
  },
  {
    id: 'demo_9_suppress',
    title: 'DEMO 9 — Parallel proximity false-alert suppression',
    expected: 'LOW',
    score: 10,
    ttc: 'N/A (clearing safely)',
    summary: 'Close in image proximity, but non-intersecting parallel vectors suppress false alert.',
    evidence: ['Min projected separation > combined collision envelope', 'No false warning fired'],
    bike: { x: 20, y: 50, dx: 32, dy: 0 },
    ped: { x: 25, y: 36, dx: 8, dy: 0 },
  },
  {
    id: 'demo_10_uncalibrated',
    title: 'DEMO 10 — Uncalibrated / degraded camera feed',
    expected: 'INSUFFICIENT_DATA',
    score: null,
    ttc: 'UNAVAILABLE',
    summary: 'Camera homography missing; pixel coordinates never reported as metres or TTC.',
    evidence: ['UNCALIBRATED_IMAGE_SPACE', 'Homography calibration required'],
    bike: { x: 20, y: 50, dx: 20, dy: 0 },
    ped: { x: 60, y: 50, dx: 0, dy: -5 },
  },
]

const STAGES = [
  'Input Validation',
  'Video Quality Check',
  'Tracking & Motion',
  'Trajectory Forecast (0.5–3s)',
  'Conflict Zone & TTC/PET',
  'Explainable Risk Output',
  'Alert Decision (DEMO)',
]

const LEVEL_COLOR: Record<string, string> = {
  LOW: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  CAUTION: 'bg-amber-100 text-amber-800 border-amber-200',
  HIGH: 'bg-orange-100 text-orange-800 border-orange-200',
  CRITICAL: 'bg-red-100 text-red-800 border-red-200',
  INSUFFICIENT_DATA: 'bg-slate-200 text-slate-800 border-slate-300',
}

export default function DemoConsolePage() {
  const [selectedId, setSelectedId] = useState(SCENARIOS[3].id)
  const [activeStage, setActiveStage] = useState<number>(STAGES.length)
  const [running, setRunning] = useState(false)

  const scenario = SCENARIOS.find((s) => s.id === selectedId) ?? SCENARIOS[0]

  function runDemo() {
    setRunning(true)
    setActiveStage(0)
    STAGES.forEach((_, idx) => {
      window.setTimeout(() => {
        setActiveStage(idx + 1)
        if (idx === STAGES.length - 1) setRunning(false)
      }, (idx + 1) * 260)
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">One-Click SURAKSHA Demo Console</h1>
            <ModeBadge mode="DEMO" />
          </div>
          <p className="mt-1 text-sm text-slate-600">
            10 synthetic scenarios mirroring <code className="font-mono text-xs">cv-engine/cv_engine/demo_scenarios.py</code>. Never mixed with live database records.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={runDemo}
            disabled={running}
            className="inline-flex items-center gap-2 rounded-lg bg-[#102A43] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1b3d60] disabled:opacity-60"
          >
            <Play className="h-4 w-4" />
            {running ? 'Running pipeline…' : 'RUN SURAKSHA DEMO'}
          </button>
          <button
            onClick={() => setActiveStage(0)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-4 w-4" />
            Reset
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Select Scenario (10)</div>
          <div className="space-y-1.5">
            {SCENARIOS.map((s) => (
              <button
                key={s.id}
                onClick={() => {
                  setSelectedId(s.id)
                  setActiveStage(STAGES.length)
                }}
                className={`w-full rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                  selectedId === s.id
                    ? 'border-[#2563EB] bg-blue-50 font-semibold text-[#102A43]'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span>{s.title}</span>
                  <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${LEVEL_COLOR[s.expected]}`}>
                    {s.expected}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4 lg:col-span-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>Simulated Top-Down Trajectory View (0.5s – 3.0s horizon)</span>
              <span className="font-mono text-[11px] text-violet-700">SIMULATION ONLY</span>
            </div>
            <svg viewBox="0 0 100 90" className="h-64 w-full rounded-lg border border-slate-200 bg-slate-900">
              {/* Road plane & crossing zone */}
              <rect x="0" y="34" width="100" height="32" fill="#1e293b" />
              <line x1="0" y1="50" x2="100" y2="50" stroke="#475569" strokeDasharray="3 3" strokeWidth="0.6" />
              <rect x="52" y="34" width="16" height="32" fill="#0891b2" fillOpacity="0.18" stroke="#22d3ee" strokeWidth="0.5" strokeDasharray="2 2" />
              <text x="60" y="31" textAnchor="middle" fill="#67e8f9" fontSize="3.2">Conflict Zone</text>

              {/* Predicted paths */}
              <line
                x1={scenario.bike.x}
                y1={scenario.bike.y}
                x2={scenario.bike.x + scenario.bike.dx}
                y2={scenario.bike.y + scenario.bike.dy}
                stroke="#f59e0b"
                strokeWidth="1.2"
                strokeDasharray="2 1.5"
              />
              <circle cx={scenario.bike.x} cy={scenario.bike.y} r="3.2" fill="#f59e0b" />
              <text x={scenario.bike.x} y={scenario.bike.y - 5} textAnchor="middle" fill="#fde68a" fontSize="3">2W</text>

              <line
                x1={scenario.ped.x}
                y1={scenario.ped.y}
                x2={scenario.ped.x + scenario.ped.dx}
                y2={scenario.ped.y + scenario.ped.dy}
                stroke="#22c55e"
                strokeWidth="1.2"
                strokeDasharray="2 1.5"
              />
              <circle cx={scenario.ped.x} cy={scenario.ped.y} r="2.6" fill="#22c55e" />
              <text x={scenario.ped.x} y={scenario.ped.y + 6.5} textAnchor="middle" fill="#bbf7d0" fontSize="3">PED</text>
            </svg>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-semibold uppercase text-slate-500">Orchestrator Pipeline</div>
              <ol className="mt-3 space-y-1.5 text-xs">
                {STAGES.map((st, idx) => (
                  <li key={st} className={`flex items-center gap-2 ${idx < activeStage ? 'text-emerald-800 font-medium' : 'text-slate-400'}`}>
                    <span className={`h-2 w-2 rounded-full ${idx < activeStage ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                    {st}
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 text-xs space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold uppercase text-slate-500">Explainable Result</span>
                <span className={`rounded border px-2 py-0.5 font-semibold ${LEVEL_COLOR[scenario.expected]}`}>
                  {scenario.expected}
                </span>
              </div>
              <div className="font-mono text-sm font-bold text-slate-900">
                Risk Index: {scenario.score !== null ? `${scenario.score}/100` : 'INSUFFICIENT_DATA'} · TTC: {scenario.ttc}
              </div>
              <p className="text-slate-700">{scenario.summary}</p>
              <ul className="list-disc space-y-1 pl-4 text-slate-600">
                {scenario.evidence.map((e) => <li key={e}>{e}</li>)}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
