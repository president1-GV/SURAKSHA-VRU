'use client'

import { useEffect, useState } from 'react'
import { CheckCircle2, Download, FileCode2, FileSpreadsheet, FileText, ShieldAlert } from 'lucide-react'

interface AcceptanceQuestion {
  id: string
  question: string
  status: 'VERIFIED' | 'IMPLEMENTED_UNVERIFIED' | 'NOT_IMPLEMENTED' | 'FAILED' | 'BLOCKED'
  evidence_summary: string
  metrics: Record<string, unknown>
  limitations: string
}

interface TestAM {
  id: string
  name: string
  status: string
  detail: string
}

interface ScenarioSummary {
  scenario_id: string
  title: string
  expected_risk_state: string
  actual_highest_risk_state: string
  saw_high_risk: boolean
  min_ttc_s: number | null
  first_alert_time_s: number | null
  alert_statuses_seen: string[]
  reason_codes: string[]
}

interface AcceptanceReport {
  run_id: string
  generated_at: string
  duration_s: number
  git_commit: string
  hardware: { python: string; platform: string; processor: string }
  test_summary: { total_tests: number; passed: number; failed: number; skipped: number; duration_s: number }
  sumo_run: {
    executed: boolean
    engine_backend?: string
    sumo_version?: string
    traci_version?: string
    frames_captured?: number
    unique_tracks?: number
    conflict_events_detected?: number
    wall_time_s?: number
  }
  reproducibility: { scenario_id: string; seed: number; identical: boolean }
  simulation_conflict_evaluation: {
    status: string
    message: string
    ground_truth_count: number
    predicted_high_risk_count: number
    tp: number
    fp: number
    fn: number
    precision: number | null
    recall: number | null
    f1: number | null
    missed_incident_rate: number | null
    false_alerts_per_hour: number | null
    avg_detection_lead_time_s: number | null
  }
  real_world_conflict_evaluation: { status: string; message: string }
  tests_a_to_m: TestAM[]
  acceptance_questions: AcceptanceQuestion[]
  simulation_scenarios: ScenarioSummary[]
  artifacts: {
    evidence_dir: string
    json_url: string
    csv_url: string
    html_url: string
    test_report_url: string
  }
}

function statusPill(status: string): string {
  switch (status) {
    case 'VERIFIED':
    case 'PASSED':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200'
    case 'IMPLEMENTED_UNVERIFIED':
    case 'SKIPPED':
      return 'bg-amber-100 text-amber-800 border-amber-200'
    case 'BLOCKED':
    case 'NOT_IMPLEMENTED':
      return 'bg-slate-200 text-slate-800 border-slate-300'
    default:
      return 'bg-red-100 text-red-800 border-red-200'
  }
}

export default function AcceptanceDashboardPage() {
  const [report, setReport] = useState<AcceptanceReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch('/pipeline/acceptance_report.json', { cache: 'no-store' })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        setReport((await res.json()) as AcceptanceReport)
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Unable to load acceptance report.')
      } finally {
        setLoading(false)
      }
    })()
  }, [])

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Loading verified execution &amp; acceptance evidence…
      </div>
    )
  }

  if (error || !report) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
        Acceptance report unavailable ({error ?? 'missing'}). Execute{' '}
        <code className="font-mono text-xs">python cv-engine/evaluation/run_acceptance_suite.py</code> to generate fresh evidence.
      </div>
    )
  }

  const simEval = report.simulation_conflict_evaluation

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Evaluator Acceptance Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">
            Status derived strictly from actual executed run <code className="font-mono text-xs font-semibold">{report.run_id}</code>{' '}
            (git <code className="font-mono text-xs">{report.git_commit}</code>, {new Date(report.generated_at).toLocaleString()}).
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <a href={report.artifacts.json_url} download className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50">
            <FileCode2 className="h-3.5 w-3.5" /> JSON
          </a>
          <a href={report.artifacts.csv_url} download className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50">
            <FileSpreadsheet className="h-3.5 w-3.5" /> CSV
          </a>
          <a href={report.artifacts.html_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 font-semibold text-white hover:bg-teal-800">
            <FileText className="h-3.5 w-3.5" /> HTML Report
          </a>
          <a href={report.artifacts.test_report_url} download className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50">
            <Download className="h-3.5 w-3.5" /> Tests JSON
          </a>
        </div>
      </div>

      {/* Execution provenance strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard label="Automated Unit/API Tests" value={`${report.test_summary.passed}/${report.test_summary.total_tests}`} sub={`failed=${report.test_summary.failed} · skipped=${report.test_summary.skipped} (${report.test_summary.duration_s}s)`} />
        <SummaryCard label="SUMO + TraCI Run" value={report.sumo_run.executed ? 'EXECUTED' : 'BLOCKED'} sub={report.sumo_run.executed ? `${report.sumo_run.frames_captured} frames · ${report.sumo_run.unique_tracks} tracks · ${report.sumo_run.conflict_events_detected} conflicts` : 'Unavailable'} />
        <SummaryCard label="Identical-Seed Repeatability" value={report.reproducibility.identical ? 'EXACT MATCH' : 'MISMATCH'} sub={`${report.reproducibility.scenario_id}, seed=${report.reproducibility.seed}`} />
        <SummaryCard label="Runtime Environment" value={`Python ${report.hardware.python}`} sub={report.hardware.platform} />
      </div>

      {/* 7 Mandatory Questions */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <CheckCircle2 className="h-4 w-4 text-teal-700" />
            Seven Mandatory Engineering Acceptance Questions
          </h2>
          <p className="text-xs text-slate-500">Never marked VERIFIED without executed supporting evidence.</p>
        </div>
        <div className="divide-y divide-slate-200">
          {report.acceptance_questions.map((q) => (
            <div key={q.id} className="grid gap-3 px-5 py-4 md:grid-cols-12 md:items-start">
              <div className="md:col-span-3 min-w-0">
                <div className="font-mono text-[11px] font-semibold text-slate-500">{q.id}</div>
                <div className="text-sm font-semibold text-slate-900">{q.question}</div>
              </div>
              <div className="md:col-span-3">
                <span className={`inline-flex max-w-full items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${statusPill(q.status)}`}>
                  {q.status}
                </span>
              </div>
              <div className="space-y-1 text-xs md:col-span-6 min-w-0">
                <p className="text-slate-700">{q.evidence_summary}</p>
                <p className="text-[11px] text-amber-800">
                  <strong>Limitation:</strong> {q.limitations}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Conflict Event Ground-Truth Evaluation */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Conflict-Event Evaluation (SIMULATION Ground Truth)</h2>
          <p className="mt-0.5 text-[11px] text-slate-500">{simEval.message}</p>
          <div className="mt-4 grid grid-cols-3 gap-2 font-mono text-xs">
            <MetricBox label="TP" value={String(simEval.tp)} />
            <MetricBox label="FP" value={String(simEval.fp)} />
            <MetricBox label="FN" value={String(simEval.fn)} />
            <MetricBox label="Precision" value={simEval.precision !== null ? simEval.precision.toFixed(3) : 'N/A'} />
            <MetricBox label="Recall" value={simEval.recall !== null ? simEval.recall.toFixed(3) : 'N/A'} />
            <MetricBox label="F1" value={simEval.f1 !== null ? simEval.f1.toFixed(3) : 'N/A'} />
          </div>
          <div className="mt-3 text-[11px] text-slate-600">
            Missed rate: <strong>{simEval.missed_incident_rate !== null ? simEval.missed_incident_rate.toFixed(3) : 'N/A'}</strong> ·
            False alerts/hr: <strong>{simEval.false_alerts_per_hour ?? 'N/A'}</strong> ·
            Avg lead time: <strong>{simEval.avg_detection_lead_time_s !== null ? `${simEval.avg_detection_lead_time_s}s` : 'N/A'}</strong>
          </div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-amber-950">
            <ShieldAlert className="h-4 w-4 text-amber-700" />
            Real-World Conflict-Event Evaluation
          </h2>
          <div className="mt-2 inline-block rounded-full border border-amber-300 bg-white px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-900">
            {report.real_world_conflict_evaluation.status}
          </div>
          <p className="mt-2 text-xs text-amber-900">{report.real_world_conflict_evaluation.message}</p>
          <p className="mt-2 text-[11px] text-amber-800">
            Simulation accuracy is never cited as real-world Indian road accident reduction. Object-detection mAP (see Model Monitoring) is kept separate from conflict-event metrics.
          </p>
        </div>
      </div>

      {/* Tests A-M Matrix */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3 text-sm font-semibold text-slate-900">
          Mandatory End-to-End Acceptance Matrix (Tests A–M)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Test</th>
                <th className="px-4 py-2.5">Workflow</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Evidence Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {report.tests_a_to_m.map((t) => (
                <tr key={t.id}>
                  <td className="px-4 py-2.5 font-mono font-semibold text-slate-900 whitespace-nowrap">{t.id}</td>
                  <td className="px-4 py-2.5 font-medium text-slate-800">{t.name}</td>
                  <td className="px-4 py-2.5">
                    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusPill(t.status)}`}>
                      {t.status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">{t.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* S01-S20 Scenario Execution Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3 text-sm font-semibold text-slate-900">
          Digital Twin Scenario Executions (S01–S20 · SIMULATION)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2">ID</th>
                <th className="px-4 py-2">Scenario</th>
                <th className="px-4 py-2">Expected</th>
                <th className="px-4 py-2">Actual Highest</th>
                <th className="px-4 py-2">Min TTC</th>
                <th className="px-4 py-2">Alerts Seen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {report.simulation_scenarios.map((s) => (
                <tr key={s.scenario_id}>
                  <td className="px-4 py-2 font-mono font-semibold text-slate-900">{s.scenario_id}</td>
                  <td className="px-4 py-2 text-slate-800">{s.title}</td>
                  <td className="px-4 py-2 font-mono text-[11px] text-slate-600">{s.expected_risk_state}</td>
                  <td className="px-4 py-2 font-mono text-[11px] font-semibold text-slate-900">{s.actual_highest_risk_state}</td>
                  <td className="px-4 py-2 font-mono">{s.min_ttc_s !== null ? `${s.min_ttc_s}s` : '—'}</td>
                  <td className="px-4 py-2 text-slate-600">{s.alert_statuses_seen.join(', ') || 'None'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function SummaryCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className="mt-1 truncate text-xl font-bold text-slate-900">{value}</div>
      <div className="mt-0.5 text-[11px] text-slate-500">{sub}</div>
    </div>
  )
}

function MetricBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-center">
      <div className="text-[10px] text-slate-500">{label}</div>
      <div className="mt-0.5 text-base font-bold text-slate-900">{value}</div>
    </div>
  )
}
