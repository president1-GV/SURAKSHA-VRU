'use client'

import { useState } from 'react'

// Interactive scientific TTC vs PET geometry diagram modeled on Image 11
// and What-If Counterfactual comparison modeled on Image 10 (Waabi MixSim).
export function TtcPetAndWhatIfPanel() {
  const [whatIf, setWhatIf] = useState<'baseline' | 'swerve' | 'cut_in'>('baseline')

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* TTC vs PET Conflict Geometry (Image 11) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-900">Scientific TTC vs PET Conflict Geometry</h3>
        <p className="mt-0.5 text-[11px] text-slate-500">
          Distinguishes longitudinal following TTC from lateral crossing Post-Encroachment Time (PET ≠ 0 safe clearance vs PET = 0 simultaneous conflict).
        </p>
        <svg viewBox="0 0 560 220" className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50">
          {/* Top panel: Longitudinal TTC */}
          <text x="16" y="24" fill="#334155" fontSize="11" fontWeight="700">Longitudinal Following — Time-to-Collision (TTC)</text>
          <line x1="20" y1="62" x2="540" y2="62" stroke="#94a3b8" strokeDasharray="5 4" strokeWidth="1.5" />
          <rect x="40" y="48" width="44" height="24" rx="4" fill="#ef4444" />
          <text x="62" y="88" textAnchor="middle" fill="#334155" fontSize="9.5">2W [t=0]</text>
          <rect x="210" y="48" width="48" height="24" rx="4" fill="#0284c7" />
          <text x="234" y="88" textAnchor="middle" fill="#334155" fontSize="9.5">Veh [t=0]</text>
          <rect x="425" y="48" width="48" height="24" rx="4" fill="#ef4444" opacity="0.28" stroke="#ef4444" strokeDasharray="3 2" />
          <rect x="442" y="48" width="48" height="24" rx="4" fill="#0284c7" opacity="0.28" stroke="#0284c7" strokeDasharray="3 2" />
          <text x="456" y="40" textAnchor="middle" fill="#dc2626" fontSize="10" fontWeight="700">t = TTC ✕</text>
          <line x1="84" y1="54" x2="425" y2="54" stroke="#ef4444" strokeWidth="1.5" />
          <text x="255" y="46" textAnchor="middle" fill="#dc2626" fontSize="9">Closing distance / relative speed</text>

          {/* Bottom panel: Lateral Crossing PET */}
          <line x1="16" y1="104" x2="544" y2="104" stroke="#cbd5e1" strokeWidth="1" />
          <text x="16" y="126" fill="#334155" fontSize="11" fontWeight="700">Lateral Crossing Conflict — Observed PET Zone</text>
          {/* Left: PET > 0 Safe clearance */}
          <rect x="130" y="148" width="40" height="40" fill="#22c55e" fillOpacity="0.18" stroke="#16a34a" strokeWidth="1.5" />
          <line x1="30" y1="168" x2="240" y2="168" stroke="#ef4444" strokeDasharray="4 3" strokeWidth="1.5" />
          <line x1="150" y1="208" x2="150" y2="132" stroke="#f97316" strokeDasharray="4 3" strokeWidth="1.5" />
          <rect x="45" y="159" width="34" height="18" rx="3" fill="#ef4444" />
          <circle cx="150" cy="142" r="6" fill="#f97316" />
          <text x="150" y="216" textAnchor="middle" fill="#15803d" fontSize="9.5" fontWeight="700">PET ≠ 0 (Ped exited first)</text>

          {/* Right: PET = 0 Simultaneous conflict */}
          <rect x="405" y="148" width="40" height="40" fill="#ef4444" fillOpacity="0.24" stroke="#dc2626" strokeWidth="1.5" />
          <line x1="300" y1="168" x2="520" y2="168" stroke="#ef4444" strokeDasharray="4 3" strokeWidth="1.5" />
          <line x1="425" y1="208" x2="425" y2="132" stroke="#f97316" strokeDasharray="4 3" strokeWidth="1.5" />
          <text x="425" y="173" textAnchor="middle" fill="#dc2626" fontSize="16" fontWeight="800">✕</text>
          <text x="425" y="216" textAnchor="middle" fill="#dc2626" fontSize="9.5" fontWeight="700">PET = 0.0 s (Simultaneous)</text>
        </svg>
      </div>

      {/* What-If Reactive Digital Twin Panel (Image 10: Waabi MixSim) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Counterfactual &ldquo;What-If&rdquo; Digital Twin</h3>
            <p className="text-[11px] text-slate-500">Test reactive lane-change and agent cut-in hypotheses safely in simulation.</p>
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[10px] font-semibold">
            {([
              ['baseline', 'Observed'],
              ['swerve', 'What if 2W swerves?'],
              ['cut_in', 'What if ped steps in?'],
            ] as const).map(([id, lbl]) => (
              <button
                key={id}
                onClick={() => setWhatIf(id)}
                className={`rounded-md px-2 py-1 ${whatIf === id ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
        <svg viewBox="0 0 560 200" className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-900">
          <rect x="0" y="55" width="560" height="90" fill="#334155" />
          <line x1="0" y1="100" x2="560" y2="100" stroke="#e2e8f0" strokeDasharray="8 6" strokeWidth="1.5" />
          {/* Ego 2W */}
          <rect x="70" y={whatIf === 'swerve' ? 66 : 112} width="34" height="16" rx="4" fill="#ef4444" stroke="#fff" strokeWidth="1.2" />
          <path
            d={whatIf === 'swerve' ? 'M 104 120 C 170 120, 190 74, 340 74' : 'M 104 120 L 380 120'}
            fill="none"
            stroke="#38bdf8"
            strokeWidth="3"
          />
          {/* Pedestrian */}
          <circle cx="320" cy={whatIf === 'cut_in' ? 120 : 155} r="10" fill="#f97316" stroke="#fff" strokeWidth="1.5" />
          <path
            d={whatIf === 'cut_in' ? 'M 320 175 L 320 96' : 'M 320 175 L 320 155'}
            fill="none"
            stroke="#facc15"
            strokeDasharray="4 3"
            strokeWidth="2"
          />
          {whatIf === 'cut_in' && (
            <g>
              <circle cx="320" cy="120" r="24" fill="#ef4444" fillOpacity="0.28" stroke="#ef4444" strokeWidth="2" />
              <text x="320" y="42" textAnchor="middle" fill="#fca5a5" fontSize="13" fontWeight="700">Conflict Created — High Risk Alert</text>
            </g>
          )}
          {whatIf === 'swerve' && (
            <text x="320" y="42" textAnchor="middle" fill="#86efac" fontSize="13" fontWeight="700">Lateral Evasive Clearance — Risk Reduced</text>
          )}
          {whatIf === 'baseline' && (
            <text x="320" y="42" textAnchor="middle" fill="#bae6fd" fontSize="13" fontWeight="700">Baseline Observation — Waiting at Kerb</text>
          )}
        </svg>
      </div>
    </div>
  )
}
