'use client'

import { useEffect, useState } from 'react'
import { FlaskConical } from 'lucide-react'

interface TestRecord {
  test_id: string
  category: string
  status: 'PASSED' | 'FAILED' | 'SKIPPED' | 'BLOCKED' | 'NOT_RUN'
  duration_ms: number
  detail: string
}

interface TestReport {
  generated_at: string
  git_commit: string
  total_tests: number
  passed: number
  failed: number
  skipped: number
  blocked: number
  not_run: number
  duration_s: number
  ok: boolean
  records: TestRecord[]
}

function badgeClass(status: TestRecord['status']): string {
  switch (status) {
    case 'PASSED':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200'
    case 'FAILED':
      return 'bg-red-100 text-red-800 border-red-200'
    case 'SKIPPED':
      return 'bg-amber-100 text-amber-800 border-amber-200'
    default:
      return 'bg-slate-200 text-slate-700 border-slate-300'
  }
}

export default function TestingLabPage() {
  const [report, setReport] = useState<TestReport | null>(null)
  const [category, setCategory] = useState<string>('ALL')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch('/pipeline/test_report.json', { cache: 'no-store' })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        setReport((await res.json()) as TestReport)
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Unable to load test report.')
      } finally {
        setLoading(false)
      }
    })()
  }, [])

  const categories = report ? ['ALL', ...Array.from(new Set(report.records.map((r) => r.category))).sort()] : ['ALL']
  const filtered = report ? report.records.filter((r) => category === 'ALL' || r.category === category) : []

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <FlaskConical className="h-6 w-6 text-teal-700" />
            Testing Laboratory
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Actual executed Python unit, API, dataset, security, conflict-evaluation, and Eclipse SUMO/TraCI test records.
          </p>
        </div>
        <select
          aria-label="Filter tests by category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
        >
          {categories.map((c) => (
            <option key={c} value={c}>{c === 'ALL' ? 'All suites' : c}</option>
          ))}
        </select>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          Test report unavailable ({error}). Run <code className="font-mono text-xs">python cv-engine/evaluation/run_acceptance_suite.py</code>.
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading test execution log…</div>
      ) : report && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Stat label="Total" value={report.total_tests} />
            <Stat label="PASSED" value={report.passed} cls="text-emerald-700" />
            <Stat label="FAILED" value={report.failed} cls={report.failed > 0 ? 'text-red-700' : 'text-slate-900'} />
            <Stat label="SKIPPED" value={report.skipped} cls="text-amber-700" />
            <Stat label="Duration" value={`${report.duration_s}s`} />
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-3 text-xs text-slate-500">
              Git commit <code className="font-mono">{report.git_commit}</code> · Executed {new Date(report.generated_at).toLocaleString()}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Test ID</th>
                    <th className="px-4 py-2.5">Suite</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Duration</th>
                    <th className="px-4 py-2.5">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filtered.map((r) => (
                    <tr key={r.test_id}>
                      <td className="px-4 py-2 font-mono text-[11px] text-slate-900">{r.test_id}</td>
                      <td className="px-4 py-2 text-slate-600">{r.category}</td>
                      <td className="px-4 py-2">
                        <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeClass(r.status)}`}>
                          {r.status}
                        </span>
                      </td>
                      <td className="px-4 py-2 font-mono text-slate-600">{r.duration_ms.toFixed(1)} ms</td>
                      <td className="px-4 py-2 text-slate-500">{r.detail || '—'}</td>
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

function Stat({ label, value, cls = 'text-slate-900' }: { label: string; value: number | string; cls?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-bold ${cls}`}>{value}</div>
    </div>
  )
}
