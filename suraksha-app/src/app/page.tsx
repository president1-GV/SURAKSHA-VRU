import Link from 'next/link'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Camera,
  Database,
  Eye,
  Lock,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { BrandEmblem } from '@/components/brand-logo'

const PIPELINE_STEPS = [
  { num: '01', title: 'Authorized Camera', desc: 'Fixed roadside view with documented FOV & written site permissions.', icon: Camera },
  { num: '02', title: 'YOLO + ByteTrack', desc: 'Detect pedestrians & two-wheelers; preserve ephemeral track IDs across frames.', icon: Eye },
  { num: '03', title: 'Calibration & Paths', desc: 'Road-plane homography; uncalibrated views stay tagged image-space only.', icon: TrendingUp },
  { num: '04', title: 'TTC / PET Conflict', desc: '2D converging-path TTC & zone-based PET — never proximity alone.', icon: Activity },
  { num: '05', title: 'Explainable Risk', desc: 'LOW / MEDIUM / HIGH / UNKNOWN with evidence bullets & limitations.', icon: ShieldAlert },
  { num: '06', title: 'Preventive Alert', desc: 'Truthful delivery tracking (PENDING → SENT → ACKNOWLEDGED or FAILED).', icon: AlertTriangle },
  { num: '07', title: 'Supabase Backend', desc: 'PostgreSQL, RLS, private Storage, Realtime updates, and audit logs.', icon: Database },
  { num: '08', title: 'Officer Review', desc: 'Confirm near-misses, log false positives, and inspect site-level hotspots.', icon: Lock },
]

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="border-b border-slate-200 bg-gradient-to-b from-[#010a19] via-slate-900 to-slate-800 text-white">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-20 lg:px-8">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/10 px-3 py-1 text-xs font-medium text-teal-200">
                PS 2 · India-First Road Safety Research Prototype
              </span>
              <h1 className="mt-5 text-4xl font-bold tracking-tight sm:text-5xl">
                Preventive conflict warning for two-wheeler riders &amp; pedestrians
              </h1>
              <p className="mt-5 text-lg leading-relaxed text-slate-300">
                SURAKSHA-VRU moves beyond generic CCTV violation counting. It tracks road-user trajectories, computes calibrated surrogate safety indicators (TTC/PET), explains every risk state, suppresses unsafe claims when visibility degrades, and logs anonymised events to a secured Supabase backend.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-teal-400 transition-colors"
                >
                  Open Safety Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/technology"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
                >
                  Inspect Architecture
                </Link>
              </div>
              <p className="mt-5 text-xs text-slate-400">
                Honesty boundary: A prototype cannot prove fatality reduction without a controlled, multi-period field evaluation. All simulated calculator outputs are explicitly labeled <span className="font-mono text-slate-200">SIMULATED</span>.
              </p>
            </div>
            <div className="mx-auto w-full max-w-md lg:col-span-5 lg:max-w-none">
              <BrandEmblem priority />
              <div className="mt-4 text-center">
                <p className="text-lg font-extrabold tracking-wide text-white">
                  SURAKSHA-<span className="text-amber-400">VRU</span>
                </p>
                <p className="mt-1 text-xs font-medium text-slate-300">
                  AI-Powered Road Safety &amp; Smart Traffic Intelligence
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* MoRTH 2024 Evidence */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Indian Evidence Baseline (MoRTH 2024)</h2>
              <p className="mt-1 text-sm text-slate-600">
                Police-reported national statistics from{' '}
                <a
                  href="https://morth.gov.in/backend/documents/uploaded/Road%20Accidents%20in%20India%20-%202024.pdf"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-teal-700 underline underline-offset-2"
                >
                  Road Accidents in India 2024
                </a>
                . Shares represent victim categories, not crash-causation percentages.
              </p>
            </div>
            <Link href="/research" className="text-sm font-medium text-teal-700 hover:underline">
              View full research matrix →
            </Link>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Two-wheeler fatalities" value="81,780" detail="46.2% of total · +5.5% YoY" />
            <StatCard label="Pedestrian fatalities" value="36,526" detail="20.6% of total · +3.7% YoY" />
            <StatCard label="Combined VRU burden" value="118,306" detail="66.8% of 1,77,175 deaths" accent />
            <StatCard label="Reported accidents" value="4,87,707" detail="4,71,441 injuries in 2024" />
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-950">
              <span className="font-semibold">More directly relevant metric — 28.4% impacting-vehicle share:</span>{' '}
              MoRTH impacting-vehicle classification reports motorized two-wheelers account for roughly <strong>28.4%</strong> of pedestrian fatalities (varies slightly by report year). This targets the exact pedestrian–two-wheeler interaction SURAKSHA-VRU monitors.
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-700">
              <span className="font-semibold text-slate-900">Critical non-overclaim rule:</span>{' '}
              SURAKSHA-VRU does <strong>not</strong> claim it can prevent 66.8% of Indian road deaths. It addresses a specific subset of uncontrolled crossing and mixed-traffic conflicts and requires field validation.
            </div>
          </div>
        </section>

        {/* Five Proposed Differentiators */}
        <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Five Proposed Differentiators</h2>
              <p className="mt-1 text-sm text-slate-600">
                Design targets evaluated against proximity-only and detection-only baselines — not claimed globally unique without comparative evidence.
              </p>
            </div>
            <Link href="/research#competitors" className="text-sm font-medium text-teal-700 hover:underline">
              Inspect competitor analysis →
            </Link>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              ['01', 'Context-aware conflict engine', 'Evaluates direction, projected path intersection, TTC, relative motion, and track confidence instead of proximity alone.'],
              ['02', 'Uncertainty-aware safety states', 'Normal · Caution · High risk · Degraded. Explicitly reports degraded operation instead of falsely showing safe.'],
              ['03', 'Indian mixed-traffic focus', 'Evaluated on scooters, motorcycles, riders, auto-rickshaws, pedestrians, occlusion, and unmarked crossings.'],
              ['04', 'Local edge-first processing', 'Core warning logic runs locally without continuous internet or cloud transmission of raw video.'],
              ['05', 'Intervention intelligence', 'Aggregates recurring conflict patterns to inform qualified road engineers — not automatic enforcement.'],
            ].map(([num, title, desc]) => (
              <div key={num} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="font-mono text-[11px] font-bold text-teal-700">INNOVATION {num}</div>
                <h3 className="mt-1.5 text-sm font-semibold text-slate-900">{title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Workflow */}
        <section className="border-y border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
            <h2 className="text-2xl font-bold text-slate-900">End-to-End Safety Workflow</h2>
            <p className="mt-1 text-sm text-slate-600">
              Detect → Track → Understand Movement → Predict Conflict → Calculate Risk → Explain → Warn → Review
            </p>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {PIPELINE_STEPS.map((step) => {
                const Icon = step.icon
                return (
                  <div
                    key={step.num}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-teal-700">{step.num}</span>
                      <Icon className="h-4 w-4 text-slate-500" />
                    </div>
                    <h3 className="mt-3 text-sm font-semibold text-slate-900">{step.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{step.desc}</p>
                  </div>
                )
              })}
            </div>

            <div className="mt-10 rounded-2xl border border-slate-800 bg-slate-950 p-6 text-slate-100">
              <div className="text-xs font-semibold uppercase tracking-wide text-teal-300">
                Core Reference Architecture
              </div>
              <div className="mt-4 grid gap-2 text-center text-xs sm:grid-cols-6">
                {[
                  ['1. Footage', 'Authorized real-time Indian road footage'],
                  ['2. Detection', 'YOLO + ByteTrack movement tracking'],
                  ['3. Trajectory', 'TTC + PET + calibrated conflict analysis'],
                  ['4. Risk Engine', 'Explainable AI preventive warning'],
                  ['5. Supabase', 'Real-time dashboard, alerts & review'],
                  ['6. Improvement', 'Human-reviewed validated datasets'],
                ].map(([title, sub]) => (
                  <div key={title} className="rounded-lg border border-slate-700 bg-slate-900 p-3">
                    <div className="font-semibold text-white">{title}</div>
                    <div className="mt-1 text-[11px] text-slate-400">{sub}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Explicit scope boundary */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-6">
              <h3 className="text-base font-semibold text-emerald-950">What SURAKSHA-VRU focuses on</h3>
              <ul className="mt-3 space-y-2 text-sm text-emerald-900">
                <li>• One clearly defined crossing / junction approach per pilot site.</li>
                <li>• Calibrated TTC/PET surrogate safety measures with explicit uncertainty.</li>
                <li>• Degraded-state safety when visibility, calibration, or confidence drops.</li>
                <li>• Human officer review, private video storage, and audit logging.</li>
              </ul>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h3 className="text-base font-semibold text-slate-900">Explicitly out of scope for MVP</h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-600">
                <li>• No facial recognition, identity profiling, or automated traffic challans.</li>
                <li>• No claims of 95–99% collision prediction or guaranteed crash prevention.</li>
                <li>• No uncalibrated pixel distance presented as real-world km/h or metres.</li>
                <li>• No blockchain, AR/VR, or unrelated commercial SaaS features.</li>
              </ul>
            </div>
          </div>

          <div className="mt-6 flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-slate-900 p-6 text-white sm:flex-row sm:items-center">
            <div>
              <div className="font-mono text-xs font-semibold uppercase tracking-wide text-teal-300">
                Indicative Hackathon Prototype Hardware Budget
              </div>
              <div className="mt-1 text-2xl font-bold">₹2,500 – ₹7,400</div>
              <p className="mt-1 text-xs text-slate-300">
                Bench prototype only (USB camera, ESP32, LED warning light, buzzer, wiring/mount). Excludes laptop, outdoor installation, approvals, and production-grade hardware.
              </p>
            </div>
            <Link
              href="/dashboard/impact"
              className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-teal-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-teal-400 transition-colors"
            >
              View full BOM &amp; Pilot TCO
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}

function StatCard({
  label,
  value,
  detail,
  accent,
}: {
  label: string
  value: string
  detail: string
  accent?: boolean
}) {
  return (
    <div
      className={`rounded-xl border p-5 ${
        accent
          ? 'border-teal-300 bg-teal-50/70'
          : 'border-slate-200 bg-white'
      }`}
    >
      <div className="text-xs font-medium text-slate-600">{label}</div>
      <div className={`mt-2 text-3xl font-bold tracking-tight ${accent ? 'text-teal-900' : 'text-slate-900'}`}>
        {value}
      </div>
      <div className="mt-1 text-xs text-slate-500">{detail}</div>
    </div>
  )
}
