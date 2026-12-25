import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'

const LAYERS = [
  { layer: 'Frontend UI', tech: 'Next.js 16 (App Router) · React 19 · TypeScript · Tailwind v4 · shadcn/ui', role: 'Public research portal, Auth flows, real-time Safety Officer dashboard, Leaflet/OSM hotspot map, and clearly labeled interactive sandbox.' },
  { layer: 'Managed Backend', tech: 'Supabase (PostgreSQL 17 · Auth · RLS · Storage · Realtime · Edge Functions)', role: 'Primary backend platform with role-based access control, private video/evidence buckets, live event subscriptions, and append-only audit logs.' },
  { layer: 'Edge Functions', tech: 'Deno 2 · @supabase/server v1 (auth: user / secret / none)', role: 'Secure ingestion endpoint (ingest-risk-event), officer incident review workflow (review-incident), and public read-only health check.' },
  { layer: 'AI / CV Engine', tech: 'Python 3.14 · Optional OpenCV · Ultralytics YOLO · ByteTrack · FastAPI', role: 'Modular calibration, tracking, trajectory estimation, 2D TTC/PET calculation, explainable Risk Engine, and configurable road-user classes.' },
  { layer: 'Alert Hardware', tech: 'LED Beacon / Buzzer / Voice (planned hardware interface)', role: 'Truthful delivery lifecycle (PENDING → QUEUED → SENT → ACKNOWLEDGED / FAILED / EXPIRED). Hardware not marked delivered without confirmation.' },
]

export default function TechnologyPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold text-slate-900">Architecture &amp; Technology Stack</h1>
        <p className="mt-2 text-sm text-slate-600">
          Supabase is the primary backend and database platform. Continuous computer-vision inference runs in a dedicated Python service (<code className="font-mono text-xs text-slate-800">cv-engine/</code>) rather than short-lived Edge Functions.
        </p>

        <div className="mt-8 overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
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

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-slate-900">TTC &amp; PET Methodology</h2>
            <p className="mt-2 text-sm text-slate-600">
              Simple bounding-box overlap or pixel distance produces excessive false alarms. SURAKSHA-VRU computes 2D constant-velocity closest point of approach (CPA) and only reports positive <strong>TTC</strong> when road-plane calibration is valid, closing speed exceeds 0.3 m/s, and trajectories converge within the combined collision envelope.
            </p>
            <p className="mt-2 text-sm text-slate-600">
              <strong>PET</strong> (Post-Encroachment Time) is computed exclusively from observed conflict-zone entry and exit timestamps; missing data returns <code className="font-mono text-xs">null</code> rather than fabricated estimates.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-slate-900">Configurable Classes Stress-Test</h2>
            <p className="mt-2 text-sm text-slate-600">
              Adding a new Indian road-user class (such as <code className="font-mono text-xs">auto_rickshaw</code>) requires only registering a <code className="font-mono text-xs">RoadUserClassConfig</code> entry in <code className="font-mono text-xs">cv-engine/cv_engine/config.py</code>—no rewrite of tracking, TTC/PET, or risk-scoring code.
            </p>
            <p className="mt-2 text-sm text-slate-600">
              Verified by automated unit test <code className="font-mono text-xs">test_auto_rickshaw_class_added_via_config_without_code_rewrite</code>.
            </p>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
