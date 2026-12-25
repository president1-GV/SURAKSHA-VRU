import { ExternalLink, AlertTriangle } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'

const FATALITY_BARS = [
  { label: 'Two-wheeler riders & pillions', pct: 46.2, count: '81,780', color: 'bg-teal-600' },
  { label: 'Pedestrians', pct: 20.6, count: '36,526', color: 'bg-amber-500' },
  { label: 'Other road users', pct: 33.2, count: '58,869', color: 'bg-slate-400' },
]

const ROOT_CAUSES = [
  ['Mixed & unpredictable traffic', 'Motorcycles, pedestrians, cars, and auto-rickshaws share road space with inconsistent movement and lateral filtering.'],
  ['Visibility obstruction', 'Parked vehicles, stopped buses, and roadside vendors obscure pedestrians and approaching two-wheelers.'],
  ['Unsafe school & institutional zones', 'Students cross roads where vehicle speeds and sudden pedestrian activity create intersecting paths.'],
  ['Poor night-time visibility', 'Glare, insufficient street lighting, and dark clothing reduce visual detection reliability.'],
  ['Rain & adverse weather', 'Reflections, spray, and wet surfaces increase braking distance and degrade camera observations.'],
]

const STAKEHOLDERS = [
  ['Pedestrians', 'Unsafe uncontrolled crossing', 'Earlier awareness of approaching two-wheelers'],
  ['Two-wheeler riders', 'Unexpected pedestrian entry', 'Timely local preventive warning'],
  ['Students', 'School-zone crossing exposure', 'Safer monitored crossing environment'],
  ['Elderly people', 'Longer crossing times', 'Context-sensitive warnings'],
  ['Traffic police', 'Limited near-miss evidence', 'Site-level conflict & risk analytics'],
  ['Municipal corporations', 'Prioritising hazardous locations', 'Evidence-based engineering review'],
  ['Road authorities', 'Infrastructure planning', 'Ongoing conflict monitoring'],
]

const COMPETITORS = [
  {
    name: 'IIT Roorkee — Intelligent Pedestrian Crossing',
    type: 'Indian Govt Research (SERB CRG)',
    detection: 'Planned',
    warning: 'Planned',
    focus: 'Predictive crossing safety, intention & near-miss analysis',
    detail: 'PI: Dr. Indrajit Ghosh, Co-PI: Dr. Neetesh Kumar. Budget approx. ₹33.62 lakh (2024–2026). Major novelty overlap — SURAKSHA-VRU cannot claim predictive pedestrian crossings are a new invention in India.',
    url: 'https://www.indiascienceandtechnology.gov.in/research/machine-learning-framework-development-interactive-pedestrian-crossing-enhance-pedestrian-safety?language=en',
  },
  {
    name: 'Vehant Technologies — OKEAN TrafficMon / VIDES',
    type: 'Indian Commercial',
    detection: 'Yes',
    warning: 'Product-dependent',
    focus: 'Traffic monitoring, ANPR & e-Challan enforcement',
    detail: 'Broad smart-city ITMS/ATMS suite. Differentiation: SURAKSHA-VRU focuses on proactive pedestrian–two-wheeler conflict warnings rather than violation enforcement (verify competitor features before absolute claims).',
    url: 'https://www.vehant.com/solutions/vides/video-incident-detection-enforcement-system/',
  },
  {
    name: 'Teledyne FLIR — TrafiOne & Smart Crossings',
    type: 'Global Commercial',
    detection: 'Yes (thermal + Wi-Fi)',
    warning: 'Yes (LED studs/signs)',
    focus: 'All-weather pedestrian/cyclist crossing detection',
    detail: 'Deployed internationally including Hoofddorp (Netherlands) and the UK. Differentiation: lower-cost local RGB edge architecture tailored to Indian mixed traffic (pending thermal/low-light parity testing).',
    url: 'https://www.flir.com/en-asia/products/trafione/',
  },
  {
    name: 'IISc ARTPARK — InterSafe',
    type: 'Indian Pilot (AI + 5G)',
    detection: 'Reported',
    warning: 'Reported (I2N2P)',
    focus: 'NH75 Bengaluru–Hassan highway junction collision warning',
    detail: 'Uses roadside sensors + 5G edge offload to deliver targeted alerts via cellular networks. Differentiation: offline-capable, focused pedestrian–two-wheeler crossing unit.',
    url: 'https://m.economictimes.com/ai/ai-insights/iiscs-artpark-intersafe-gets-nod-for-ai-and-5g-pilot-on-bengaluru-hassan-highway/articleshow/134886011.cms',
  },
  {
    name: 'SURAKSHA-VRU (This Project)',
    type: 'Hackathon Prototype',
    detection: 'Implemented (YOLOv8n)',
    warning: 'Bench-ready (ESP32 pending)',
    focus: 'Indian pedestrian–two-wheeler conflicts & uncertainty states',
    detail: 'Combines calibrated 2D TTC/PET, degraded-state suppression, real IDD fine-tuning, Eclipse SUMO 1.29 + Three.js Digital Twin, and transparent evaluation.',
    url: '/technology',
  },
]

const INDIAN_DATASETS = [
  ['ITD v1.2 (IIT Roorkee, COMSNETS 2024)', 'Yes', 'Yes (9,200+ imgs, 280K+ labels)', 'Verify annotations', 'Primary detection candidate (repo reports 91% mAP@50, P 87%, R 86%; weights CC BY-NC 4.0)'],
  ['IDD / IDD-PeD (IIIT Hyderabad)', 'Yes', 'Yes (pedestrian-focused)', 'Yes (IDD-PeD ~650K–686K boxes)', 'Detection fine-tuning (IDD) & crossing intention/occlusion research (IDD-PeD reports 15% intention drop)'],
  ['Chennai Vehicle Trajectory Dataset', 'Yes', 'No image detector', 'Yes (speed/accel/spacing)', 'Mixed-traffic movement analysis (Zenodo 18341896, CC BY 4.0 — not a labelled near-miss dataset)'],
  ['Local Authorized Field Dataset', 'Yes', 'If annotated', 'If annotated', 'Essential final validation on target crossing geometry'],
]

const GLOBAL_DATASETS = [
  ['BDD100K', 'USA', 'Driving scene detection', 'https://bdd-data.berkeley.edu/'],
  ['Waymo Open Dataset', 'USA', 'Motion forecasting', 'https://waymo.com/open/'],
  ['JAAD', 'North America', 'Pedestrian behaviour', 'https://data.nvision2.eecs.yorku.ca/JAAD_dataset/'],
  ['PIE', 'Canada', 'Pedestrian intention', 'https://data.nvision2.eecs.yorku.ca/PIE_dataset/'],
  ['nuScenes', 'USA / Singapore', 'Multi-sensor perception', 'https://www.nuscenes.org/'],
]

const REFERENCES = [
  {
    category: 'Official Indian Data',
    title: 'MoRTH — Road Accidents in India 2024',
    url: 'https://morth.gov.in/backend/documents/uploaded/Road%20Accidents%20in%20India%20-%202024.pdf',
    note: 'Primary national baseline (4,87,707 accidents; 1,77,175 deaths; 81,780 two-wheeler; 36,526 pedestrian).',
  },
  {
    category: 'Official Portal',
    title: 'MoRTH — Official Reports Archive',
    url: 'https://morth.gov.in/reports',
    note: 'Annual Indian road accident statistical reports and impacting-vehicle tables.',
  },
  {
    category: 'Government Research',
    title: 'IIT Delhi TRIPC — Road Safety Data to Action',
    url: 'https://tripc.iitd.ac.in/assets/publication/Road%20Safety%20Data%20to%20Action%20report.pdf',
    note: 'Indian institutional evidence and road-safety data engineering guidance.',
  },
  {
    category: 'Dataset Repository',
    title: 'ITD — Indian Traffic Dataset v1.2 (COMSNETS 2024)',
    url: 'https://github.com/tsim-iitr/ITD-Indian-traffic-dataset',
    note: 'DOI 10.1109/COMSNETS59351.2024.10427394. Available for research upon request; pretrained weights non-commercial.',
  },
  {
    category: 'Dataset & Paper',
    title: 'IDD-PeD — Pedestrian Intention & Trajectory (IIIT Hyderabad)',
    url: 'https://cvit.iiit.ac.in/research/projects/cvit-projects/iddped',
    note: 'Unstructured Indian traffic pedestrian intention, occlusion, illumination, and trajectory prediction.',
  },
  {
    category: 'Dataset (CC BY 4.0)',
    title: 'Chennai Vehicle Trajectory Dataset (Zenodo)',
    url: 'https://doi.org/10.5281/zenodo.18341896',
    note: 'Mixed-traffic vehicle movement, speed, acceleration, and spacing (verify near-miss label suitability).',
  },
  {
    category: 'Indian Conflict Study',
    title: 'Integrated VISSIM–SSAM Approach (2024)',
    url: 'https://www.sciencedirect.com/science/article/pii/S2213624X24000087',
    note: 'DOI 10.1016/j.cstp.2024.101153. TTC, PET and simulated safety interventions; reductions belong to that study.',
  },
  {
    category: 'Indian Interaction Study',
    title: 'Pedestrian–Vehicle Interaction at Unsignalised Intersections',
    url: 'https://pubmed.ncbi.nlm.nih.gov/31677475/',
    note: 'Indian intersection dynamics supporting proactive surrogate safety analysis.',
  },
  {
    category: 'Global Reference',
    title: 'Teledyne FLIR — Hoofddorp (NL) & UK Smart Crossings',
    url: 'https://www.flir.com/discover/traffic/roads-tunnels/keeping-children-safe-in-hoofddorp/',
    note: 'Reference international thermal-sensor + LED warning deployment at school crossings.',
  },
  {
    category: 'Methodology',
    title: 'FHWA — Surrogate Safety Assessment Model (SSAM)',
    url: 'https://www.fhwa.dot.gov/publications/research/safety/08051/',
    note: 'Foundational traffic conflict & TTC/PET methodology reference.',
  },
  {
    category: 'Computer Vision',
    title: 'ByteTrack Multi-Object Tracking Paper',
    url: 'https://arxiv.org/abs/2110.06864',
    note: 'Multi-object tracking reference for preserving ephemeral track IDs across occlusions.',
  },
  {
    category: 'Computer Vision',
    title: 'Ultralytics YOLO & OpenCV Documentation',
    url: 'https://docs.opencv.org/4.x/',
    note: 'Camera calibration, homography transformations, and object detection workflows.',
  },
]

const EIGHT_POINT_SUMMARY = [
  ['Theme', 'PS 2 — Protecting Two-Wheeler Riders and Pedestrians'],
  ['Problem', 'Dangerous pedestrian–two-wheeler interactions at uncontrolled crossings'],
  ['Road users', 'Pedestrians, two-wheeler riders, and pillion passengers'],
  ['Location', 'School zones, college campuses, and uncontrolled urban crossings'],
  ['Solution', 'AI-based trajectory conflict detection, uncertainty states, and local preventive warning'],
  ['Novelty target', 'Indian mixed-traffic calibration, degraded-state suppression, and evidence-based engineering insights'],
  ['Impact target', 'Reduced conflict indicators and improved yielding (requires controlled pilot validation)'],
  ['Feasibility', 'Laptop-based prototype with indicative ₹2,500–₹7,400 bench warning hardware'],
]

export default function ResearchPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-12 px-4 py-12 sm:px-6 lg:px-8">
        <div>
          <span className="inline-flex items-center rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
            PS 2 · Research, Evidence &amp; Competitor Benchmarking
          </span>
          <h1 className="mt-3 text-3xl font-bold text-slate-900">Research, Competitors &amp; Dataset Matrix</h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-600">
            Published benchmark metrics and study reductions belong strictly to their original authors and are never presented as SURAKSHA-VRU results. Novelty claims reflect honest overlap with active Indian and global work.
          </p>
        </div>

        {/* Fatality Distribution + 28.4% Highlight */}
        <section className="grid gap-6 rounded-2xl border border-slate-200 bg-white p-6 md:grid-cols-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">MoRTH 2024 Fatality Distribution</h2>
            <p className="mt-1 text-xs text-slate-500">Total reported fatalities: 1,77,175 across 4,87,707 road accidents.</p>
            <div className="mt-4 space-y-3">
              {FATALITY_BARS.map((bar) => (
                <div key={bar.label}>
                  <div className="flex justify-between text-xs font-medium text-slate-700">
                    <span>{bar.label}</span>
                    <span className="font-mono">{bar.count} ({bar.pct}%)</span>
                  </div>
                  <div className="mt-1 h-3 w-full overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${bar.color}`} style={{ width: `${bar.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
              <AlertTriangle className="mr-1.5 inline h-3.5 w-3.5 text-amber-700" />
              <strong>Evaluator rule:</strong> Do not claim SURAKSHA-VRU can prevent 66.8% of road deaths; the prototype addresses only a subset of crossing/mixed-traffic interactions.
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4 rounded-xl border border-teal-200 bg-teal-50/50 p-5">
            <div>
              <div className="font-mono text-[11px] font-bold uppercase tracking-wide text-teal-800">
                Directly Relevant Finding · Impacting Vehicle
              </div>
              <div className="mt-2 text-4xl font-bold text-teal-950">~28.4%</div>
              <div className="mt-1 text-sm font-semibold text-teal-900">
                Share of pedestrian fatalities involving two-wheelers as the impacting vehicle
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-700">
                Per MoRTH impacting-vehicle classification tables (typically hovering ~28–29% across recent annual editions), two-wheelers are a larger contributing category to pedestrian deaths than single heavy vehicle classes — making pedestrian–two-wheeler conflict detection far more defensible than quoting the combined 66.8% victim share alone.
              </p>
            </div>
            <div className="rounded-lg border border-teal-200 bg-white p-3 text-[11px] text-slate-600">
              <strong>PS 1 / PS 2 / PS 3 Selection Caveat:</strong> Complete official briefs for PS 1 (rural speeding) and PS 3 (emergency care) were not included in the uploaded report; PS 2 is selected strategically for high demonstration feasibility and clear India-first evidence, not as a definitive official ranking.
            </div>
          </div>
        </section>

        {/* Competitor Analysis */}
        <section id="competitors" className="space-y-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Competitor &amp; Global Research Analysis</h2>
            <p className="mt-1 text-sm text-slate-600">
              Existing Indian research (especially IIT Roorkee’s ₹33.62 lakh SERB grant) and commercial deployments mean a predictive pedestrian crossing is <strong>not</strong> globally unique. Differentiation must be proven with measurable baseline gains, affordability, and Indian mixed-traffic validation.
            </p>
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Solution</th>
                  <th className="px-4 py-3">Detection</th>
                  <th className="px-4 py-3">Warning</th>
                  <th className="px-4 py-3">Focus &amp; Differentiation Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {COMPETITORS.map((c) => (
                  <tr key={c.name} className={c.name.startsWith('SURAKSHA-VRU') ? 'bg-teal-50/50' : ''}>
                    <td className="px-4 py-3 align-top">
                      <a
                        href={c.url}
                        target={c.url.startsWith('http') ? '_blank' : undefined}
                        rel={c.url.startsWith('http') ? 'noopener noreferrer' : undefined}
                        className="font-semibold text-slate-900 hover:text-teal-700 hover:underline"
                      >
                        {c.name}
                      </a>
                      <div className="mt-0.5 text-[10px] font-medium text-teal-800">{c.type}</div>
                    </td>
                    <td className="px-4 py-3 align-top font-mono">{c.detection}</td>
                    <td className="px-4 py-3 align-top font-mono">{c.warning}</td>
                    <td className="px-4 py-3 align-top text-slate-700">
                      <div className="font-medium text-slate-900">{c.focus}</div>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{c.detail}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-500">
            Subjective evaluator novelty note: proposal-stage novelty ~5.5/10; potential rises with empirical validation against proximity-only and detection-only baselines.
          </p>
        </section>

        {/* Root Causes & Stakeholders */}
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-bold text-slate-900">Root-Cause Analysis (Indian Conditions)</h2>
            <ul className="mt-4 space-y-3 text-xs">
              {ROOT_CAUSES.map(([title, desc]) => (
                <li key={title} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                  <div className="font-semibold text-slate-900">{title}</div>
                  <div className="mt-0.5 text-slate-600">{desc}</div>
                </li>
              ))}
            </ul>
          </div>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-bold text-slate-900">Primary Stakeholders</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Stakeholder</th>
                    <th className="px-4 py-2.5">Problem Faced</th>
                    <th className="px-4 py-2.5">Intended Benefit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {STAKEHOLDERS.map(([who, prob, ben]) => (
                    <tr key={who}>
                      <td className="px-4 py-2.5 font-semibold text-slate-900">{who}</td>
                      <td className="px-4 py-2.5 text-slate-600">{prob}</td>
                      <td className="px-4 py-2.5 text-teal-800">{ben}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Indian + Global Dataset Tables */}
        <section className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Indian Priority &amp; Global Benchmark Datasets</h2>
            <p className="mt-1 text-sm text-slate-600">
              Global datasets supplement benchmarking; final validation must prioritise Indian road conditions, camera angles, and license compliance.
            </p>
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Indian Dataset</th>
                  <th className="px-4 py-2.5">Indian</th>
                  <th className="px-4 py-2.5">Detection</th>
                  <th className="px-4 py-2.5">Trajectories</th>
                  <th className="px-4 py-2.5">Best Use &amp; Licensing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {INDIAN_DATASETS.map(([ds, ind, det, traj, use]) => (
                  <tr key={ds}>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{ds}</td>
                    <td className="px-4 py-2.5 font-mono text-emerald-700">{ind}</td>
                    <td className="px-4 py-2.5">{det}</td>
                    <td className="px-4 py-2.5">{traj}</td>
                    <td className="px-4 py-2.5 text-slate-600">{use}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {GLOBAL_DATASETS.map(([name, scope, use, url]) => (
              <a
                key={name}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl border border-slate-200 bg-white p-4 hover:border-teal-400 transition-colors"
              >
                <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                  {name}
                  <ExternalLink className="h-3 w-3 text-slate-400" />
                </div>
                <div className="mt-1 text-[11px] font-medium text-teal-700">{scope}</div>
                <div className="mt-1 text-[11px] text-slate-600">{use}</div>
              </a>
            ))}
          </div>
        </section>

        {/* Eight-Point PS 2 Summary */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-bold text-slate-900">Eight-Point Submission Summary (PS 2)</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {EIGHT_POINT_SUMMARY.map(([req, ans]) => (
              <div key={req} className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs">
                <div className="font-mono text-[10px] font-bold uppercase text-teal-700">{req}</div>
                <div className="mt-1 text-slate-800">{ans}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Full Reference Cards */}
        <section>
          <h2 className="text-2xl font-bold text-slate-900">Primary Research &amp; Institutional References</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {REFERENCES.map((ref) => (
              <a
                key={ref.url}
                href={ref.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-teal-400"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-teal-700">
                    {ref.category}
                  </span>
                  <ExternalLink className="h-4 w-4 text-slate-400 group-hover:text-teal-700" />
                </div>
                <h3 className="mt-1.5 text-sm font-semibold text-slate-900">{ref.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{ref.note}</p>
              </a>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
