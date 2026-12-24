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
