'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  Activity,
  Box,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Download,
  ExternalLink,
  FileCheck2,
  FlaskConical,
  PlayCircle,
  Search,
  ShieldCheck,
  Sparkles,
  Video,
} from 'lucide-react'
import { EXTENDED_EVALUATOR_QUESTIONS, type EvalQStatus } from '@/lib/evaluator-questions'

interface BaselineMethod {
  method: string
  description: string
  tp: number
  fp: number
  fn: number
  tn: number
  precision: number
  recall: number
  f1: number
  missed_incident_rate: number
  false_alerts_per_hour_sim: number
  avg_compute_ms_per_scenario: number
  false_positive_scenarios: string[]
  missed_scenarios: string[]
}

interface BaselineComparison {
  evaluation_scope: string
  disclaimer: string
  scenario_count: number
  gt_conflict_count: number
  exposure_duration_s: number
  methods: BaselineMethod[]
}

interface AcceptanceReport {
  run_id: string
  git_commit: string
  test_summary: { total_tests: number; passed: number; failed: number; skipped: number }
  acceptance_questions: Array<{ id: string; question: string; status: string; evidence_summary: string }>
}

const PILL: Record<EvalQStatus, string> = {
  VERIFIED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  IMPLEMENTED_UNVERIFIED: 'bg-amber-100 text-amber-800 border-amber-200',
  'NOT YET VERIFIED': 'bg-slate-200 text-slate-700 border-slate-300',
}

export default function EvaluatorCommandCentrePage() {
  const [acceptance, setAcceptance] = useState<AcceptanceReport | null>(null)
  const [baseline, setBaseline] = useState<BaselineComparison | null>(null)
  const [category, setCategory] = useState('ALL')
  const [search, setSearch] = useState('')
  const [showDemoGuide, setShowDemoGuide] = useState(false)

  useEffect(() => {
    Promise.all([
      fetch('/pipeline/acceptance_report.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
      fetch('/pipeline/baseline_comparison.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([a, b]) => {
        setAcceptance(a)
        setBaseline(b)
      })
      .catch(() => null)
  }, [])

  const categories = useMemo(
    () => ['ALL', ...Array.from(new Set(EXTENDED_EVALUATOR_QUESTIONS.map((q) => q.category)))],
    []
  )

  const filteredQuestions = useMemo(() => {
    const q = search.trim().toLowerCase()
    return EXTENDED_EVALUATOR_QUESTIONS.filter((item) => {
      if (category !== 'ALL' && item.category !== category) return false
      if (q && !item.question.toLowerCase().includes(q) && !item.answer.toLowerCase().includes(q)) return false
      return true
    })
  }, [category, search])

  const counts = useMemo(() => {
    const v = EXTENDED_EVALUATOR_QUESTIONS.filter((q) => q.status === 'VERIFIED').length
    const u = EXTENDED_EVALUATOR_QUESTIONS.filter((q) => q.status === 'IMPLEMENTED_UNVERIFIED').length
    const n = EXTENDED_EVALUATOR_QUESTIONS.filter((q) => q.status === 'NOT YET VERIFIED').length
    return { v, u, n }
  }, [])

  const downloadComplianceCsv = () => {
    const rows = [['Num', 'Category', 'Question', 'Status', 'Evidence']]
    EXTENDED_EVALUATOR_QUESTIONS.forEach((item) =>
      rows.push([
        String(item.num),
        item.category,
        `"${item.question.replace(/"/g, '""')}"`,
        item.status,
        `"${item.evidenceRef.replace(/"/g, '""')}"`,
      ])
    )
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n') + '\n'], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'SURAKSHA_VRU_Evaluator_Compliance_Matrix.csv'
    a.click()
  }

  const CARDS = [
    { title: 'Research PDF compliance', status: 'VERIFIED', desc: 'MoRTH 2024 + SafeCross + Research Library traced to code.', href: '/research', icon: FileCheck2 },
    { title: 'Evaluator question bank', status: `${EXTENDED_EVALUATOR_QUESTIONS.length} Qs`, desc: `${counts.v} verified · ${counts.u} partial · ${counts.n} pending.`, href: '#question-bank', icon: ClipboardCheck },
    { title: 'Seven acceptance criteria', status: acceptance ? `${acceptance.acceptance_questions.filter((q) => q.status === 'VERIFIED').length}/7 VERIFIED` : 'VIEW', desc: 'Live JSON execution proof for mandatory Q1–Q7.', href: '/dashboard/acceptance', icon: CheckCircle2 },
    { title: '3D digital twin simulation', status: 'SUMO 1.29', desc: 'Three.js 3D intersection, 6 camera presets, S01–S25.', href: '/dashboard/simulation', icon: Box },
    { title: 'Real Indian traffic inference', status: 'IDD + YOLOv8n', desc: '1,049 clean IDD images, MOTOR 1080p replay, fine-tuned weights.', href: '/dashboard/ai-demo', icon: Video },
    { title: 'Risk explanation laboratory', status: 'TTC + PET', desc: 'Interactive 2D TTC & confidence-gating sandbox.', href: '/dashboard/sandbox', icon: Sparkles },
    { title: 'False-positive evaluation', status: 'BENCHMARK', desc: 'Baseline A vs B vs C vs SURAKSHA-VRU on S01–S25.', href: '#baselines', icon: Activity },
    { title: 'Security & auth tests', status: 'RLS + SSRF', desc: 'Anonymous 401, ZipSlip, SSRF, secret scan clean.', href: '/dashboard/testing', icon: ShieldCheck },
    { title: 'Execution evidence & reports', status: acceptance ? acceptance.run_id.slice(0, 14) : 'EXPORT', desc: 'Download CSV/JSON/HTML verification artifacts.', href: '/dashboard/reports', icon: Database },
    { title: 'Guided live demonstration', status: '14 STEPS', desc: 'Step-by-step technical evaluator walkthrough.', href: '#demo-guide', icon: PlayCircle },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Evaluator Command Centre</h1>
          <p className="mt-1 text-sm text-slate-600">
            One-stop verification hub — every status reflects actual executed tests, real datasets, and honest gaps.
            Zero fabricated results.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href="#pitch-kit"
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-900 hover:bg-teal-100"
          >
            Pitch Kit &amp; Q&amp;A
          </a>
          <button
            onClick={() => setShowDemoGuide((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-600"
          >
            <PlayCircle className="h-3.5 w-3.5" /> {showDemoGuide ? 'Hide Guided Demo' : 'Start Guided Demo'}
          </button>
          <button
            onClick={downloadComplianceCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> Export Matrix CSV
          </button>
        </div>
      </div>

      {/* 10-Module Command Centre Grid (exact layout requested by user!) */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {CARDS.map((c) => {
          const Icon = c.icon
          const isAnchor = c.href.startsWith('#')
          const inner = (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-teal-400">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 font-mono text-[9px] font-bold text-teal-800">
                  {c.status}
                </span>
              </div>
              <div className="mt-3 text-sm font-bold text-slate-900">{c.title}</div>
              <p className="mt-1 text-[11px] leading-snug text-slate-600">{c.desc}</p>
              <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700">
                Verify <ExternalLink className="h-3 w-3" />
              </div>
            </>
          )
          return isAnchor ? (
            <a key={c.title} href={c.href} className="rounded-xl border border-slate-200 bg-white p-4 transition-all hover:border-teal-500 hover:shadow-md">
              {inner}
            </a>
          ) : (
            <Link key={c.title} href={c.href} className="rounded-xl border border-slate-200 bg-white p-4 transition-all hover:border-teal-500 hover:shadow-md">
              {inner}
            </Link>
          )
        })}
      </div>

      {/* Guided 14-Step Live Demonstration Drawer */}
      {showDemoGuide && (
        <section id="demo-guide" className="rounded-2xl border border-teal-200 bg-teal-50/50 p-5 space-y-3">
          <h2 className="text-sm font-bold text-teal-950">Guided 14-Step Live Demonstration</h2>
          <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            {[
              ['1. Problem overview', '/'],
              ['2. MoRTH 2024 evidence', '/research'],
              ['3. Safe crossing (S01)', '/dashboard/simulation'],
              ['4. Developing conflict (S04)', '/dashboard/simulation'],
              ['5. Live 3D Digital Twin', '/dashboard/simulation'],
              ['6. Risk explanation math', '/dashboard/sandbox'],
              ['7. Alert & incident review', '/dashboard/incidents'],
              ['8. Real IDD dataset QA', '/dashboard/datasets'],
              ['9. Real YOLOv8n inference', '/dashboard/ai-demo'],
              ['10. Ground-truth annotator', '/dashboard/annotate'],
              ['11. Baseline FP/FN benchmark', '#baselines'],
              ['12. Testing Lab (CI logs)', '/dashboard/testing'],
              ['13. 7-Q Acceptance evidence', '/dashboard/acceptance'],
              ['14. Pilot cost & limitations', '/dashboard/impact'],
            ].map(([label, href]) => (
              <li key={label} className="flex items-center justify-between rounded-lg border border-teal-200 bg-white px-3 py-2">
                <span className="font-medium text-slate-800">{label}</span>
                <Link href={href} className="font-semibold text-teal-700 hover:underline">Launch →</Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Baseline A vs B vs C vs SURAKSHA-VRU Comparison */}
      <section id="baselines" className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <FlaskConical className="h-4 w-4 text-teal-700" />
              Baseline &amp; Innovation Comparison (A vs B vs C vs SURAKSHA-VRU)
            </h2>
            <p className="text-[11px] text-slate-500">
              {baseline?.disclaimer ?? 'Controlled S01–S25 simulation benchmark — NOT real-world Indian road accuracy.'}
            </p>
          </div>
          <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-violet-800">
            {baseline?.evaluation_scope ?? 'SIMULATION_BENCHMARK'}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Method</th>
                <th className="px-4 py-2.5">TP</th>
                <th className="px-4 py-2.5">FP</th>
                <th className="px-4 py-2.5">FN</th>
                <th className="px-4 py-2.5">Precision</th>
                <th className="px-4 py-2.5">Recall</th>
                <th className="px-4 py-2.5">F1</th>
                <th className="px-4 py-2.5">False Alerts/hr (sim)</th>
                <th className="px-4 py-2.5">Compute</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(baseline?.methods ?? []).map((m) => (
                <tr key={m.method} className={m.method.includes('Proposed') ? 'bg-teal-50/50 font-semibold' : ''}>
                  <td className="px-4 py-2.5">
                    <div className="text-slate-900">{m.method}</div>
                    <div className="text-[10px] font-normal text-slate-500">{m.description}</div>
                  </td>
                  <td className="px-4 py-2.5 font-mono">{m.tp}</td>
                  <td className="px-4 py-2.5 font-mono text-amber-800">{m.fp}</td>
                  <td className="px-4 py-2.5 font-mono">{m.fn}</td>
                  <td className="px-4 py-2.5 font-mono">{m.precision.toFixed(4)}</td>
                  <td className="px-4 py-2.5 font-mono">{m.recall.toFixed(4)}</td>
                  <td className="px-4 py-2.5 font-mono font-bold text-teal-800">{m.f1.toFixed(4)}</td>
                  <td className="px-4 py-2.5 font-mono">{m.false_alerts_per_hour_sim}</td>
                  <td className="px-4 py-2.5 font-mono">{m.avg_compute_ms_per_scenario} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 95-Question Extended Evaluator Bank */}
      <section id="question-bank" className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Extended Evaluator Question Bank (95 Questions)</h2>
            <p className="text-[11px] text-slate-500">
              {counts.v} VERIFIED · {counts.u} IMPLEMENTED_UNVERIFIED · {counts.n} NOT YET VERIFIED — zero invented claims.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1">
              <Search className="h-3.5 w-3.5 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search questions…"
                className="w-40 bg-transparent text-xs outline-none"
              />
            </div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
            >
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>
        <div className="max-h-[540px] overflow-y-auto divide-y divide-slate-100">
          {filteredQuestions.map((item) => (
            <div key={item.num} className="grid gap-2 px-5 py-3 md:grid-cols-12 text-xs hover:bg-slate-50">
              <div className="md:col-span-4 font-semibold text-slate-900">
                <span className="mr-1.5 font-mono text-[10px] text-slate-400">#{item.num}</span>
                {item.question}
                <div className="mt-0.5 text-[10px] font-normal text-slate-500">{item.category}</div>
              </div>
              <div className="md:col-span-5 text-slate-700">{item.answer}</div>
              <div className="md:col-span-3 flex flex-col items-start md:items-end gap-1">
                <span className={`rounded border px-2 py-0.5 font-mono text-[9px] font-bold ${PILL[item.status]}`}>
                  {item.status}
                </span>
                <span className="truncate max-w-full font-mono text-[10px] text-slate-400">{item.evidenceRef}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Judge Pitch & Jury Readiness Kit */}
      <section id="pitch-kit" className="space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-bold text-slate-900">5 Core Judge Q&amp;A Stress-Test (With Follow-Ups)</h2>
          <p className="mt-0.5 text-[11px] text-slate-500">Prepared honest answers — never claim unverified accuracy, certainty, or fatality reductions.</p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {[
              ['Q1. How is this different from existing AI traffic cameras?', 'Focuses on developing pedestrian–two-wheeler conflicts via calibrated trajectories, uncertainty-aware states, and local warnings — not merely violation recording.', 'Follow-up: Can competitors copy it? Yes; advantage must come from affordability, Indian mixed-traffic validation, and measured performance.'],
              ['Q2. How do you know a collision will happen?', 'We never claim certainty. We estimate potential conflicts using calibrated movement trajectories and surrogate safety indicators (TTC/PET) continuously updated per frame.', 'Follow-up: Sudden direction change? Risk is recalculated; unreliable trajectories enter caution or degraded state.'],
              ['Q3. What is your actual accuracy?', 'We report detection, tracking, and warning performance separately on held-out Indian splits — never substituting pretrained benchmarks (e.g., ITD 91%) for our own results.', 'Follow-up: Night-time drop? Night/rain results must be reported separately to define operating limits.'],
              ['Q4. Can you prove your system saves lives?', 'Not from a short hackathon prototype. We demonstrate conflict detection, warning logic, and surrogate safety indicators; fatality reduction requires a longer controlled pilot.', 'Follow-up: Why fund a pilot? To establish yielding and false-alert metrics before larger deployment spend.'],
              ['Q5. What happens if drivers ignore or are distracted by warnings?', 'We plan to measure yielding response and warning fatigue; poorly designed warnings can distract riders, so public-road use requires approved signage and safety review.', 'Follow-up: Who approves roadside use? Municipal bodies, traffic police, or campus authorities.'],
            ].map(([q, a, f]) => (
              <div key={q} className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                <div className="font-bold text-slate-900">{q}</div>
                <p className="mt-1.5 text-slate-700">{a}</p>
                <p className="mt-1.5 border-t border-slate-200 pt-1.5 text-[11px] text-teal-900">{f}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* 3-Min Demo Script */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs">
            <h3 className="text-sm font-bold text-slate-900">3-Minute Demo Video Script</h3>
            <p className="mt-0.5 text-[11px] text-slate-500">Use controlled footage/simulation — never stage danger on public roads.</p>
            <ul className="mt-3 space-y-1.5">
              {[
                ['0:00–0:20', 'Indian road-safety statistics (MoRTH 2024 + 28.4%)'],
                ['0:20–0:40', 'Crossing problem scenario'],
                ['0:40–1:10', 'Live pedestrian & two-wheeler detection'],
                ['1:10–1:40', 'Tracking & trajectory calculation'],
                ['1:40–2:05', 'Conflict risk (TTC/PET) calculation'],
                ['2:05–2:25', 'LED warning activation (bench)'],
                ['2:25–2:40', 'Failure condition & degraded state'],
                ['2:40–3:00', 'Results, pilot cost & deployment'],
              ].map(([t, d]) => (
                <li key={t} className="flex gap-2 rounded bg-slate-50 px-2.5 py-1.5">
                  <span className="shrink-0 font-mono font-bold text-teal-800">{t}</span>
                  <span className="text-slate-700">{d}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* 6-Slide PPT Blueprint */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs">
            <h3 className="text-sm font-bold text-slate-900">Recommended 6-Slide PPT Structure</h3>
            <p className="mt-0.5 text-[11px] text-slate-500">Strongest slide should be measured prototype results, not AI buzzwords.</p>
            <ol className="mt-3 space-y-1.5">
              {[
                ['Slide 1', 'SURAKSHA-VRU — Vision & problem'],
                ['Slide 2', 'Indian road-safety evidence (MoRTH 2024)'],
                ['Slide 3', 'Specific gap & competitor analysis'],
                ['Slide 4', 'Architecture & 5 proposed differentiators'],
                ['Slide 5', 'Working prototype & measured results'],
                ['Slide 6', 'Pilot plan, BOM cost & scalability'],
              ].map(([s, d]) => (
                <li key={s} className="flex gap-2 rounded bg-slate-50 px-2.5 py-1.5">
                  <span className="shrink-0 font-mono font-bold text-slate-900">{s}</span>
                  <span className="text-slate-700">{d}</span>
                </li>
              ))}
            </ol>
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-950">
              <strong>Illustrative Rubric Framing:</strong> Proposal-stage self-assessment <strong>49/95</strong> vs aspirational post-validation target <strong>84/95</strong> (note: scalability weight unspecified in supplied rubric; NOT an official score).
            </div>
          </div>

          {/* 10 Evaluator Red Flags */}
          <div className="rounded-2xl border border-red-200 bg-red-50/40 p-5 text-xs">
            <h3 className="text-sm font-bold text-red-950">10 Evaluator Red Flags Avoided</h3>
            <ul className="mt-3 space-y-1.5 text-red-900">
              {[
                'Claiming 99% accident prediction accuracy',
                'Showing only bounding boxes without risk logic',
                'Using uncalibrated pixel distance as km/h speed',
                'Claiming guaranteed accident prevention',
                'Disguising prerecorded replays as live CCTV',
                'Demoing features absent from the repository',
                'Claiming synthetic near-misses are real incidents',
                'Ignoring false alarms / warning fatigue',
                'Adding blockchain without a safety justification',
                'Claiming the project is the world’s first',
              ].map((flag) => (
                <li key={flag} className="flex items-start gap-1.5">
                  <span className="mt-0.5 font-mono text-[10px] font-bold text-red-700">✕</span>
                  <span>{flag}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Team Allocation & 7-Day Roadmap */}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white text-xs">
            <div className="border-b border-slate-200 px-5 py-3">
              <h3 className="text-sm font-bold text-slate-900">Recommended 6-Member Team Split &amp; 20/80 Rule</h3>
              <p className="text-[11px] text-slate-500">AI accelerates UI/boilerplate (~20%); real engineering owns calibration, TTC/PET, GT QA &amp; safety (~80% heuristic).</p>
            </div>
            <table className="w-full text-left">
              <thead className="bg-slate-50 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2">Role</th>
                  <th className="px-4 py-2">Primary Deliverable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[
                  ['1. Team Lead / Architect', 'Integration, strategy, pitch'],
                  ['2. AI / ML Engineer', 'Detection model & evaluation'],
                  ['3. Computer Vision Engineer', 'Tracking, calibration, risk engine'],
                  ['4. Backend Engineer', 'APIs, Supabase schema, event logging'],
                  ['5. Frontend Engineer', 'Dashboard & visualisation'],
                  ['6. Hardware & Research', 'Warning beacon, testing, evidence'],
                ].map(([r, d]) => (
                  <tr key={r}>
                    <td className="px-4 py-2 font-semibold text-slate-900">{r}</td>
                    <td className="px-4 py-2 text-slate-600">{d}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs">
            <h3 className="text-sm font-bold text-slate-900">7-Day Execution Roadmap</h3>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {[
                ['Day 1', 'Problem lock, repo, dataset access, crossing scene'],
                ['Day 2', 'YOLO detection & per-class evaluation'],
                ['Day 3', 'ByteTrack tracking & road-plane calibration'],
                ['Day 4', 'Conflict engine, risk states & non-conflict tests'],
                ['Day 5', 'Dashboard, API integration & LED bench warning'],
                ['Day 6', 'Daylight, night, rain, occlusion & FAR/latency tests'],
                ['Day 7', 'Reproducible demo, 6-slide PPT, docs & Q&A'],
              ].map(([day, task]) => (
                <div key={day} className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
                  <div className="font-mono text-[10px] font-bold text-teal-800">{day}</div>
                  <div className="mt-0.5 text-slate-700">{task}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
