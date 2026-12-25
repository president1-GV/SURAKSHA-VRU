'use client'

import { CheckCircle2, ClipboardCheck, ShieldAlert, Sparkles } from 'lucide-react'

const QA_STRESS_TEST = [
  {
    q: 'How do you know a collision will occur?',
    a: 'We do not claim certainty. We estimate a potential conflict using tracked trajectories and validated surrogate indicators such as TTC/PET, with explicit uncertainty and alert thresholds.',
    risk: 'What if the pedestrian changes direction? Explain continuous re-estimation and degraded/uncertain states.',
  },
  {
    q: 'How is this different from traffic AI products?',
    a: 'We acknowledge existing violation detection and monitoring. Our focus is a specific pedestrian–two-wheeler conflict workflow with local preventive warnings and measured yielding outcomes.',
    risk: 'Could an incumbent add it? Yes; our case is focused affordability, validation and deployment fit, not an impossible-to-copy algorithm.',
  },
  {
    q: 'What happens at night or in rain?',
    a: 'We test and report those conditions separately. If visibility or confidence degrades, the system indicates degraded operation rather than presenting an unreliable risk score.',
    risk: 'Would you use thermal cameras? Only if a cost-benefit pilot justifies them.',
  },
  {
    q: 'Can you prove fewer deaths?',
    a: 'Not from an early prototype. We first measure detection, risk-estimation error, latency, yielding and near-miss indicators. Fatality impact requires a longer controlled field study.',
    risk: 'What if drivers ignore alerts? Measure response and redesign alert placement/intensity.',
  },
  {
    q: 'Who pays and maintains it?',
    a: 'Potential operators are local authorities, schools/campuses and road agencies. We provide a site-specific bill of materials and recurring maintenance estimate.',
    risk: 'Why choose you over an established vendor? Demonstrate targeted capability and independently measured outcomes at a lower-cost pilot site.',
  },
]

const ROADMAP_PHASES = [
  { phase: 'A. Research and scope', work: 'Confirm one site scenario; review MoRTH, ITD and relevant studies; define safety use case.', exit: 'One-page problem definition, evidence table, risk scenario and data plan.', status: 'DONE', evidence: '/research + MoRTH 2024 PDF + docs/DATASET_CATALOG.md' },
  { phase: 'B. Dataset and baseline', work: 'Obtain permitted data; build annotations; benchmark detection.', exit: 'Per-class precision/recall and documented test split.', status: 'DONE', evidence: '1,755 IDD imgs (20,313 boxes), 50-ep RTX 3050 mAP@50=0.389' },
  { phase: 'C. Tracking and calibration', work: 'Track objects; calibrate a controlled camera view; estimate trajectories.', exit: 'Stable track IDs and repeatable coordinate transformation.', status: 'PARTIAL', evidence: '31 ByteTrack IDs on MOTOR 1080p; homography solver ready (field 4-pt survey pending)' },
  { phase: 'D. Risk engine', work: 'Implement and validate TTC/PET or selected conflict rule.', exit: 'Reference annotations, error analysis and threshold rationale.', status: 'DONE (SIM)', evidence: 'cv-engine/cv_engine/ttc_pet.py + 59 unit/integration tests + Baseline A/B/C' },
  { phase: 'E. Warning and dashboard', work: 'Connect warning output, backend and operator dashboard.', exit: 'End-to-end demo from camera to warning to event log.', status: 'DONE (LOCAL)', evidence: 'FastAPI + Supabase Realtime + Vercel dashboard (physical ESP32 pending)' },
  { phase: 'F. Robustness testing', work: 'Night, rain-like conditions, occlusion, dense traffic and camera failure.', exit: 'Condition-wise results, false-alert analysis and degraded-state behaviour.', status: 'PARTIAL', evidence: 'DEGRADED state & blur/dark frame checks verified; field night/rain video pilot pending' },
  { phase: 'G. Pilot readiness', work: 'Cost, permission, privacy, maintenance and evaluation plan.', exit: 'Deployment proposal with responsible operator and bill of materials.', status: 'DOCUMENTED', evidence: 'docs/PILOT_DEPLOYMENT.md + privacy blur module + ₹2,500–₹7,400 bench BOM' },
]

const DEMO_3MIN_TIMELINE = [
  ['0:00–0:20', 'State the Indian road-safety problem with the official MoRTH numbers (~28.4% two-wheeler impacting share).'],
  ['0:20–0:45', 'Show the target crossing and explain who is protected.'],
  ['0:45–1:30', 'Show live detection and stable tracking of a pedestrian and two-wheeler.'],
  ['1:30–2:00', 'Show the risk calculation, assumptions and trigger threshold.'],
  ['2:00–2:25', 'Show the physical/simulated warning and event logging.'],
  ['2:25–2:45', 'Show test metrics, including at least one failure or degraded-visibility case.'],
  ['2:45–3:00', 'Explain pilot operator, approximate cost and next validation step.'],
]

const REPRODUCIBILITY_CHECKLIST = [
  { label: 'README with setup context, research scope and architecture overview.', evidence: 'README.md + docs/ARCHITECTURE.md' },
  { label: 'Model weights & dataset references with exact licenses and attribution.', evidence: 'docs/DATASET_LICENSES.md + docs/MODEL_REGISTRY.md' },
  { label: 'Configuration file for camera, classes, thresholds & warning output.', evidence: 'cv-engine/cv_engine/config.py' },
  { label: 'Sample permitted test video & expected output.', evidence: 'suraksha-app/public/pipeline/motor_demo.mp4' },
  { label: 'Evaluation scripts & saved metrics.', evidence: 'training/evaluation/model_comparison.json + test_report.json' },
  { label: 'Local privacy anonymizer for faces & plate ROIs prior to sharing.', evidence: 'cv-engine/cv_engine/privacy.py (manual QA still required)' },
  { label: 'No credentials, API keys or private footage committed.', evidence: '.gitignore + secret scan clean' },
]

const RUBRIC_ROWS: Array<[string, string, string]> = [
  ['Road-safety impact', '25%', 'Grounded MoRTH 2024 evidence, ~28.4% impacting-vehicle framing, zero overstated fatality claims.'],
  ['Proof of concept', '20%', 'End-to-end working pipeline (Detect → Track → Predict → Explain → Warn → Review) & honest metrics.'],
  ['Novelty', '10%', 'Explicit comparison vs IIT Roorkee, Vehant, FLIR, and ARTPARK — differentiation via measurable baselines.'],
  ['Technical soundness', '10%', 'Calibrated 2D TTC/PET, degraded-state suppression, privacy blur module, RLS & security tests.'],
  ['Problem understanding', '10%', 'Indian mixed-traffic conditions, occlusion, school zones, uncontrolled crossings & stakeholders.'],
  ['Feasibility', '10%', 'Indicative ₹2,500–₹7,400 bench BOM, commercial cost checklist & phased campus-to-municipal pilot.'],
  ['Demo video', '10%', 'Reproducible 3-minute walkthrough covering normal, conflict, non-conflict & failure states.'],
  ['Scalability & cost', 'Unweighted*', 'Confirm remaining 5% weight with organisers before computing a 100-point final score.'],
]

const RED_FLAGS = [
  'Claiming 95–99% collision prediction accuracy or guaranteed crash prevention.',
  'Showing only bounding boxes and calling it a collision-warning system.',
  'Using uncalibrated pixel distance as real-world vehicle speed (km/h).',
  'Reporting synthetic test results as real Indian road outcomes.',
  'Disguising prerecorded replays as live CCTV footage.',
  'Ignoring night, rain, occlusion and false alerts / warning fatigue.',
  'Claiming fatalities will fall by a fixed percentage without a field evaluation.',
  'Collecting identifiable video or installing roadside hardware without permission.',
  'Adding blockchain, AR/VR or unrelated features that do not improve the safety intervention.',
  'Claiming the project is the world’s first predictive pedestrian crossing.',
]

export function ReadinessChecklistSection() {
  return (
    <section id="evaluation-checklist" className="space-y-6">
      {/* 1. Final Verdict & Feasibility Sprint Banner */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-emerald-300 bg-emerald-50/70 p-5 text-xs">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-700" />
            <span className="rounded bg-emerald-700 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
              FINAL VERDICT: GREEN LIGHT (CONDITIONAL)
            </span>
          </div>
          <h2 className="mt-2 text-base font-bold text-emerald-950">Select PS 2 — Protecting Two-Wheeler Riders and Pedestrians</h2>
          <p className="mt-1.5 leading-relaxed text-emerald-900">
            Strongest reason: it combines a major Indian road-fatality burden with a prototype that can be demonstrated as a complete preventive intervention. Remains conditional on proving that the risk logic is reliable enough to trigger useful warnings rather than simply detecting objects.
          </p>
        </div>

        <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-5 text-xs">
          <div className="font-mono text-[10px] font-bold uppercase tracking-wide text-teal-800">
            Recommended Next Decision · Feasibility Sprint
          </div>
          <p className="mt-2 leading-relaxed text-slate-800">
            Before full field deployment, run a short feasibility sprint: choose one representative crossing scenario, verify ITD/IDD dataset licenses, collect a small permissioned video sample, benchmark pedestrian/two-wheeler detection, and manually verify whether TTC/PET can be estimated from the selected camera view. If this fails, simplify the scenario or change camera placement before expanding hardware.
          </p>
        </div>
      </div>

      {/* 2. Q&A Stress Test Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3">
          <h2 className="text-base font-bold text-slate-900">A. Evaluator Q&amp;A Stress Test (Honest Defensibility Matrix)</h2>
          <p className="text-[11px] text-slate-500">Prepared evidence-based answers with explicit follow-up risks — zero overstated accuracy or fatality claims.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5 w-1/4">Likely Question</th>
                <th className="px-4 py-2.5 w-5/12">Strong Answer</th>
                <th className="px-4 py-2.5 w-1/3">Follow-Up Risk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {QA_STRESS_TEST.map((row) => (
                <tr key={row.q}>
                  <td className="px-4 py-3 align-top font-semibold text-slate-900">{row.q}</td>
                  <td className="px-4 py-3 align-top text-slate-700">{row.a}</td>
                  <td className="px-4 py-3 align-top text-amber-900 bg-amber-50/40">{row.risk}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. Execution Roadmap Phases A–G */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3">
          <h2 className="text-base font-bold text-slate-900">Execution Roadmap (Phases A–G) &amp; Live Exit Status</h2>
          <p className="text-[11px] text-slate-500">Each phase tracks its exit criteria honestly against actual repository and deployment evidence.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Phase</th>
                <th className="px-4 py-2.5">Work Package</th>
                <th className="px-4 py-2.5">Exit Criteria</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Evidence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {ROADMAP_PHASES.map((p) => (
                <tr key={p.phase}>
                  <td className="px-4 py-3 align-top font-semibold text-slate-900 whitespace-nowrap">{p.phase}</td>
                  <td className="px-4 py-3 align-top text-slate-700">{p.work}</td>
                  <td className="px-4 py-3 align-top text-slate-600">{p.exit}</td>
                  <td className="px-4 py-3 align-top">
                    <span className={`inline-block rounded border px-2 py-0.5 font-mono text-[10px] font-bold whitespace-nowrap ${p.status.startsWith('DONE') ? 'border-emerald-200 bg-emerald-100 text-emerald-800' : 'border-amber-200 bg-amber-100 text-amber-800'}`}>
                      {p.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 align-top font-mono text-[10px] text-slate-600">{p.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Demo Script + Reproducibility Checklist */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs">
          <h3 className="text-sm font-bold text-slate-900">Suggested 3-Minute Demonstration Video</h3>
          <p className="mt-0.5 text-[11px] text-slate-500">Use controlled footage or simulation — never stage dangerous interactions on public roads.</p>
          <ul className="mt-3 space-y-2">
            {DEMO_3MIN_TIMELINE.map(([time, desc]) => (
              <li key={time} className="flex gap-2.5 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
                <span className="shrink-0 font-mono font-bold text-teal-800">{time}</span>
                <span className="text-slate-700">{desc}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
            <ClipboardCheck className="h-4 w-4 text-teal-700" />
            Repository Reproducibility Checklist (7/7)
          </h3>
          <ul className="mt-3 space-y-2">
            {REPRODUCIBILITY_CHECKLIST.map((c) => (
              <li key={c.label} className="flex items-start gap-2 rounded-lg border border-emerald-100 bg-emerald-50/40 px-3 py-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
                <div>
                  <div className="font-medium text-slate-900">{c.label}</div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-500">{c.evidence}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* 5. Evaluation Rubric + Missing 5% Note + Red Flags */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white lg:col-span-2">
          <div className="border-b border-slate-200 px-5 py-3">
            <h2 className="text-base font-bold text-slate-900">Evaluation Strategy &amp; Rubric Audit</h2>
            <p className="mt-0.5 text-[11px] text-amber-900">
              <strong>Weight audit note:</strong> Road-safety impact (25%) + Proof of concept (20%) = <strong>45%</strong>. Listed weights total <strong>95%</strong> before the unweighted &lsquo;Scalability and cost&rsquo; line — confirm the missing 5% with organisers before computing a final score.
              {' '}Illustrative proposal-stage self-check: <strong>49/95</strong> vs post-validation target <strong>84/95</strong> (not an official score).
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Criterion Supplied</th>
                  <th className="px-4 py-2.5">Weight</th>
                  <th className="px-4 py-2.5">What SURAKSHA-VRU Must Prove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {RUBRIC_ROWS.map(([crit, weight, prove]) => (
                  <tr key={crit}>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{crit}</td>
                    <td className="px-4 py-2.5 font-mono font-bold text-teal-800 whitespace-nowrap">{weight}</td>
                    <td className="px-4 py-2.5 text-slate-700">{prove}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-red-200 bg-red-50/40 p-5 text-xs">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-red-950">
            <ShieldAlert className="h-4 w-4 text-red-700" />
            Major Red Flags to Avoid
          </h3>
          <ul className="mt-3 space-y-2 text-red-900">
            {RED_FLAGS.map((flag) => (
              <li key={flag} className="flex items-start gap-2">
                <span className="mt-0.5 font-mono text-[10px] font-bold text-red-700">✕</span>
                <span>{flag}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
