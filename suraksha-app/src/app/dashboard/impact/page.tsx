'use client'

import { useMemo, useState } from 'react'

export default function ImpactCalculatorPage() {
  const [cameras, setCameras] = useState(5)
  const [hwCostPerCam, setHwCostPerCam] = useState(7400)
  const [installPerCam, setInstallPerCam] = useState(5000)
  const [annualMaintPerCam, setAnnualMaintPerCam] = useState(4000)
  const [annualConnPerCam, setAnnualConnPerCam] = useState(3600)
  const [baselineIncidentsPerYear, setBaselineIncidentsPerYear] = useState(12)
  const [costPerIncident, setCostPerIncident] = useState(150000)

  const calc = useMemo(() => {
    const capex = cameras * (hwCostPerCam + installPerCam)
    const opexAnnual = cameras * (annualMaintPerCam + annualConnPerCam)
    const tco3Yr = capex + opexAnnual * 3
    const makeScenario = (eff: number, label: string) => {
      const annualSaving = baselineIncidentsPerYear * eff * costPerIncident
      const paybackYrs = annualSaving > opexAnnual ? capex / (annualSaving - opexAnnual) : null
      return { label, effectiveness: `${Math.round(eff * 100)}%`, annualSaving, paybackYrs }
    }
    return {
      capex,
      opexAnnual,
      tco3Yr,
      costPerSite: Math.round(tco3Yr / Math.max(1, cameras)),
      scenarios: [
        makeScenario(0.05, 'Conservative'),
        makeScenario(0.12, 'Base Case'),
        makeScenario(0.22, 'Optimistic'),
      ],
    }
  }, [cameras, hwCostPerCam, installPerCam, annualMaintPerCam, annualConnPerCam, baselineIncidentsPerYear, costPerIncident])

  const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Financial &amp; Impact Scenario Calculator</h1>
        <p className="mt-1 text-sm text-slate-600">
          Editable <strong>scenario estimates only</strong> — NOT supplier quotations, validated lives saved, or claimed financial savings.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-6 sm:grid-cols-2">
          <NumInput label="Monitored sites / cameras" value={cameras} onChange={setCameras} />
          <NumInput label="Hardware cost / site (₹)" value={hwCostPerCam} onChange={setHwCostPerCam} />
          <NumInput label="Install / enclosure / site (₹)" value={installPerCam} onChange={setInstallPerCam} />
          <NumInput label="Annual maintenance / site (₹)" value={annualMaintPerCam} onChange={setAnnualMaintPerCam} />
          <NumInput label="Annual connectivity / site (₹)" value={annualConnPerCam} onChange={setAnnualConnPerCam} />
          <NumInput label="Baseline incidents / year (all sites)" value={baselineIncidentsPerYear} onChange={setBaselineIncidentsPerYear} />
          <NumInput label="Assumed cost / incident (₹)" value={costPerIncident} onChange={setCostPerIncident} />
        </div>

        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Kpi label="Initial Deployment (CapEx)" value={inr(calc.capex)} />
            <Kpi label="Annual Operating (OpEx)" value={inr(calc.opexAnnual)} />
            <Kpi label="3-Year Total Cost (TCO)" value={inr(calc.tco3Yr)} />
            <Kpi label="3-Year Cost / Site" value={inr(calc.costPerSite)} />
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Scenario</th>
                  <th className="px-4 py-2.5">Assumed Effect</th>
                  <th className="px-4 py-2.5">Potential Annual Saving</th>
                  <th className="px-4 py-2.5">Est. Payback</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {calc.scenarios.map((sc) => (
                  <tr key={sc.label}>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{sc.label}</td>
                    <td className="px-4 py-2.5 font-mono">{sc.effectiveness}</td>
                    <td className="px-4 py-2.5 font-mono">{inr(sc.annualSaving)}</td>
                    <td className="px-4 py-2.5 font-mono">{sc.paybackYrs !== null ? `${sc.paybackYrs.toFixed(1)} yrs` : 'N/A'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-amber-800">
            Disclaimer: Intervention effectiveness percentages are hypothetical sensitivity assumptions, not measured SURAKSHA-VRU field outcomes.
          </p>
        </div>
      </div>

      {/* Itemized Hackathon Prototype BOM vs Commercial Deployment */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-3">
            <h2 className="text-sm font-bold text-slate-900">Indicative Hackathon Prototype Hardware BOM</h2>
            <p className="text-[11px] text-slate-500">Excludes laptop, outdoor installation, permissions, and production-grade hardware.</p>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Component</th>
                <th className="px-4 py-2.5">Min (₹)</th>
                <th className="px-4 py-2.5">Max (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {[
                ['USB Camera (wide-angle)', '₹1,000', '₹3,000'],
                ['ESP32 Microcontroller', '₹300', '₹800'],
                ['LED Warning Light (amber)', '₹500', '₹1,500'],
                ['Buzzer / Speaker Module', '₹200', '₹600'],
                ['Wiring & Mounting', '₹500', '₹1,500'],
              ].map(([item, min, max]) => (
                <tr key={item}>
                  <td className="px-4 py-2 font-sans text-slate-800">{item}</td>
                  <td className="px-4 py-2">{min}</td>
                  <td className="px-4 py-2">{max}</td>
                </tr>
              ))}
              <tr className="bg-teal-50 font-bold text-teal-950">
                <td className="px-4 py-2.5 font-sans">Total Indicative Bench Prototype</td>
                <td className="px-4 py-2.5">₹2,500</td>
                <td className="px-4 py-2.5">₹7,400</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-bold text-slate-900">Additional Real-World Deployment Costs</h2>
          <p className="mt-0.5 text-[11px] text-slate-500">Do NOT present ₹7,400 as a complete roadside system cost. Obtain vendor quotations before commercial claims.</p>
          <ul className="mt-3 grid grid-cols-1 gap-2 text-xs text-slate-700 sm:grid-cols-2">
            {[
              'Weatherproof IP-rated camera',
              'Dedicated edge compute (Jetson / mini-PC)',
              'Industrial vandal-resistant enclosure',
              'Power supply & battery backup',
              'Authority-approved warning signage',
              'Pole mounting & civil installation',
              'Site survey & homography calibration',
              'Preventive maintenance & lens cleaning',
              'Security, SIM & backhaul connectivity',
              'Periodic independent safety audit',
            ].map((item) => (
              <li key={item} className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
                • {item}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* 4-Phase Pilot Deployment & Scalability */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-bold text-slate-900">4-Phase Pilot Deployment &amp; Scalability Roadmap</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Phase 1 · Campus Pilot', 'Very High Potential', 'Written institutional approval, controlled crossing, authorised footage, zero staged danger.'],
            ['Phase 2 · Municipal Pilot', 'High Potential', 'Partner with municipal corporations, traffic police, PWDs & research institutes; measure yielding & FAR.'],
            ['Phase 3 · State Expansion', 'Moderate–High', 'Multiple crossing geometries, site-specific calibration, aggregate analytics & independent safety review.'],
            ['Phase 4 · National Scale', 'Long-Term', 'Standardised governance, maintenance audits, approved signage integration & long-term fatality evaluation.'],
          ].map(([phase, pot, desc]) => (
            <div key={phase} className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
              <div className="font-bold text-slate-900">{phase}</div>
              <div className="mt-0.5 font-mono text-[10px] font-semibold text-teal-800">{pot}</div>
              <p className="mt-1.5 leading-relaxed text-slate-600">{desc}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2 text-[11px]">
          {[
            'Colleges: Campus crossing safety',
            'Schools: Approved school-zone monitoring',
            'Municipalities: Crossing conflict analytics',
            'Highway authorities: Site-specific assessment',
            'Industrial campuses: Internal road safety',
          ].map((tag) => (
            <span key={tag} className="rounded-full border border-teal-200 bg-teal-50 px-3 py-1 font-medium text-teal-900">
              {tag}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

function NumInput({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="block text-xs font-medium text-slate-700">
      {label}
      <input
        type="number"
        min={0}
        value={value}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono"
      />
    </label>
  )
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className="mt-1 text-xl font-bold text-[#102A43]">{value}</div>
    </div>
  )
}
