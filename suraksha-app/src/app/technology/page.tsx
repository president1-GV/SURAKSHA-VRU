import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'

const LAYERS = [
  { layer: 'Frontend UI', tech: 'Next.js 16 (App Router) · React 19 · TypeScript · Tailwind v4 · shadcn/ui', role: 'Public research portal, Auth flows, real-time Safety Officer dashboard, Leaflet/OSM hotspot map, Three.js 3D Digital Twin, and clearly labeled interactive sandbox.' },
  { layer: 'Managed Backend', tech: 'Supabase (PostgreSQL 17 · Auth · RLS · Storage · Realtime · Edge Functions)', role: 'Primary backend platform with role-based access control, private video/evidence buckets, live event subscriptions, and append-only audit logs.' },
  { layer: 'Edge Functions', tech: 'Deno 2 · @supabase/server v1 (auth: user / secret / none)', role: 'Secure ingestion endpoint (ingest-risk-event), officer incident review workflow (review-incident), and public read-only health check.' },
  { layer: 'AI / CV Engine', tech: 'Python 3.14 · OpenCV · Ultralytics YOLO · ByteTrack · FastAPI · NumPy / SciPy', role: 'Modular calibration, tracking, trajectory estimation, 2D TTC/PET calculation, explainable Risk Engine, and configurable road-user classes.' },
  { layer: 'Simulation', tech: 'Eclipse SUMO 1.29 + TraCI · Three.js WebGL', role: 'Reproducible Indian-context 3D Digital Twin scenarios (S01–S25) and Baseline A/B/C vs SURAKSHA-VRU benchmarking.' },
  { layer: 'Alert Hardware', tech: 'ESP32 · Amber LED Beacon · Buzzer (bench prototype planned)', role: 'Truthful delivery lifecycle (PENDING → QUEUED → SENT → ACKNOWLEDGED / FAILED / EXPIRED). Hardware not marked delivered without confirmation.' },
]

const RISK_STATES = [
  ['NORMAL', 'Low / Safe', 'Continue monitoring. No meaningful projected trajectory conflict detected.', 'border-emerald-200 bg-emerald-50 text-emerald-900'],
  ['CAUTION', 'Developing conflict', 'Heightened awareness. Trajectories show potential interaction requiring monitoring.', 'border-amber-200 bg-amber-50 text-amber-900'],
  ['HIGH_RISK', 'Activate warning', 'Conflict criteria met (e.g., converging TTC within threshold & valid confidence).', 'border-red-200 bg-red-50 text-red-900'],
  ['DEGRADED', 'Insufficient visibility', 'Camera occlusion, blur, glare, low confidence, or missing calibration. Never falsely reports safe.', 'border-slate-300 bg-slate-100 text-slate-900'],
]

const CONVENTIONAL_VS_OURS = [
  ['Object detection', 'Movement conflict prediction'],
  ['Traffic monitoring & violation logs', 'Preventive pre-incident warning'],
  ['Fixed proximity rules', 'Context-aware trajectory & TTC/PET assessment'],
  ['Cloud dependency in some systems', 'Local edge-first processing capability'],
  ['Single confidence score', 'Uncertainty-aware 4-state safety engine'],
]

const INTERVENTION_MAP = [
  ['Repeated crossing conflicts', 'Review zebra crossing placement & pedestrian refuge island'],
  ['High approach speeds', 'Review speed-calming infrastructure (rumble strips / table-top)'],
  ['Frequent occlusion events', 'Review curbside parking & roadside vending restrictions'],
  ['Low night visibility / degraded flags', 'Improve street lighting & reflective signage'],
  ['Repeated yielding failures', 'Review advance warning signage & targeted enforcement'],
]

const TESTING_MATRIX = [
  ['Daylight', 'Normal detection & baseline recall', 'Critical'],
  ['Night', 'Low-light misses & headlight glare', 'Critical'],
  ['Rain', 'Wet reflections & visibility drops', 'Critical'],
  ['Occlusion', 'Track loss, ID switches & recovery', 'Critical'],
  ['Dense traffic', 'Mixed-class confusion & crowding', 'High'],
  ['Rural roads', 'Different road geometry & shoulders', 'High'],
  ['Camera failure', 'Explicit degraded state transition', 'Critical'],
  ['Network failure', 'Local warning continuity & queuing', 'High'],
]

const STAGE_METRICS = [
  ['Detection precision / recall', 'Correct detections vs missed road users (per class)'],
  ['ID switches', 'Multi-object ByteTrack stability'],
  ['TTC estimation error', 'Conflict timing accuracy against calibrated GT'],
  ['Alert precision / recall', 'Correct warnings vs missed dangerous conflicts'],
  ['Alert latency', 'End-to-end detection-to-warning delay (target < 1 s)'],
  ['False alerts / hour', 'Warning fatigue indicator'],
  ['Yielding rate', 'Observed behavioural response during pilot'],
  ['System availability', 'Operational reliability & degraded uptime'],
]

export default function TechnologyPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-10 px-4 py-12 sm:px-6 lg:px-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Architecture, Safety Engine &amp; Technology Stack</h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-600">
            Supabase is the primary backend and database platform. Continuous computer-vision inference runs in a dedicated Python service (<code className="font-mono text-xs text-slate-800">cv-engine/</code>) rather than short-lived Edge Functions. Blockchain is explicitly avoided as unnecessary.
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-4 py-3">Layer</th>
                <th className="px-4 py-3">Technology</th>
                <th className="px-4 py-3">Responsibility</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {LAYERS.map((item) => (
                <tr key={item.layer}>
                  <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">{item.layer}</td>
                  <td className="px-4 py-3 font-mono text-xs text-teal-800">{item.tech}</td>
                  <td className="px-4 py-3 text-slate-600">{item.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 4-State Uncertainty-Aware Risk Engine */}
        <section>
          <h2 className="text-xl font-bold text-slate-900">Uncertainty-Aware 4-State Safety Engine</h2>
          <p className="mt-1 text-sm text-slate-600">
            When the camera cannot reliably observe the road, SURAKSHA-VRU explicitly reports <strong>DEGRADED</strong> rather than falsely displaying safe.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {RISK_STATES.map(([state, sub, desc, cls]) => (
              <div key={state} className={`rounded-xl border p-4 ${cls}`}>
                <div className="font-mono text-xs font-bold">{state}</div>
                <div className="mt-0.5 text-sm font-semibold">{sub}</div>
                <p className="mt-1.5 text-xs leading-relaxed opacity-90">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="grid gap-6 md:grid-cols-2 min-w-0">
          <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-slate-900">TTC &amp; PET Methodology</h2>
            <p className="mt-2 text-sm text-slate-600">
              Simple bounding-box overlap or pixel distance produces excessive false alarms. SURAKSHA-VRU computes 2D constant-velocity closest point of approach (CPA) and only reports positive <strong>TTC</strong> when road-plane calibration is valid, closing speed exceeds 0.3 m/s, and trajectories converge within the combined collision envelope.
            </p>
            <p className="mt-2 text-sm text-slate-600">
              <strong>PET</strong> (Post-Encroachment Time) is computed exclusively from observed conflict-zone entry and exit timestamps; missing data returns <code className="font-mono text-xs">null</code> rather than fabricated estimates.
            </p>
          </div>
          <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-slate-900">Configurable Classes Stress-Test</h2>
            <p className="mt-2 text-sm text-slate-600">
              Adding a new Indian road-user class (such as <code className="font-mono text-xs">auto_rickshaw</code>) requires only registering a <code className="font-mono text-xs">RoadUserClassConfig</code> entry in <code className="font-mono text-xs break-all">cv-engine/cv_engine/config.py</code>—no rewrite of tracking, TTC/PET, or risk-scoring code.
            </p>
            <p className="mt-2 text-sm text-slate-600">
              Verified by automated unit test <code className="font-mono text-xs break-all">test_auto_rickshaw_class_added_via_config_without_code_rewrite</code>.
            </p>
          </div>
        </div>

        {/* Conventional vs SURAKSHA-VRU + Intervention Mapping */}
        <section className="grid gap-6 lg:grid-cols-2 min-w-0">
          <div className="min-w-0 overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-3">
              <h2 className="text-base font-bold text-slate-900">Conventional Systems vs Proposed Approach</h2>
              <p className="text-[11px] text-slate-500">Proposed differentiators — not a claim that no competitor offers similar features.</p>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Conventional</th>
                  <th className="px-4 py-2.5">SURAKSHA-VRU Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {CONVENTIONAL_VS_OURS.map(([a, b]) => (
                  <tr key={a}>
                    <td className="px-4 py-2.5 text-slate-600">{a}</td>
                    <td className="px-4 py-2.5 font-semibold text-teal-800">{b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="min-w-0 overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-3">
              <h2 className="text-base font-bold text-slate-900">Evidence-Based Intervention Recommendations</h2>
              <p className="text-[11px] text-slate-500">Advisory triggers for qualified road engineers — never automatic infrastructure decisions.</p>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Observed Pattern</th>
                  <th className="px-4 py-2.5">Possible Authority Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {INTERVENTION_MAP.map(([p, action]) => (
                  <tr key={p}>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{p}</td>
                    <td className="px-4 py-2.5 text-slate-600">{action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Validation Metrics & Testing Matrix */}
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-bold text-slate-900">Stage-by-Stage Evaluation Metrics</h2>
            <p className="mt-1 text-xs text-slate-500">A detector mAP score is NOT collision-prediction accuracy. Every stage is evaluated independently.</p>
            <ul className="mt-4 space-y-2 text-xs">
              {STAGE_METRICS.map(([m, d]) => (
                <li key={m} className="flex justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
                  <span className="font-semibold text-slate-900">{m}</span>
                  <span className="text-right text-slate-600">{d}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="min-w-0 overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">Required Environmental &amp; Failure Testing Matrix</h2>
              <p className="text-[11px] text-slate-500">Each condition must be measured separately, including failures.</p>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Condition</th>
                  <th className="px-4 py-2.5">Required Test</th>
                  <th className="px-4 py-2.5">Priority</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {TESTING_MATRIX.map(([c, t, p]) => (
                  <tr key={c}>
                    <td className="px-4 py-2 font-semibold text-slate-900">{c}</td>
                    <td className="px-4 py-2 text-slate-600">{t}</td>
                    <td className="px-4 py-2 font-mono text-[10px]">
                      <span className={`rounded px-2 py-0.5 font-bold ${p === 'Critical' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'}`}>
                        {p}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
