import { ExternalLink } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'

const REFERENCES = [
  {
    category: 'Official Indian Data',
    title: 'MoRTH — Road Accidents in India 2024',
    url: 'https://morth.gov.in/backend/documents/uploaded/Road%20Accidents%20in%20India%20-%202024.pdf',
    note: 'Primary national baseline (4,87,707 accidents; 1,77,175 deaths; 81,780 two-wheeler; 36,526 pedestrian).',
  },
  {
    category: 'Dataset Candidate',
    title: 'ITD — Indian Traffic Dataset v1.2 (COMSNETS 2024)',
    url: 'https://github.com/tsim-iitr/ITD-Indian-traffic-dataset',
    note: 'Repository reports 9,200+ images, 280,000+ labels, CC BY-NC 4.0 pretrained weights. Verify licensing & split before use.',
  },
  {
    category: 'Dataset Candidate',
    title: 'IDD — India Driving Dataset (IIIT Hyderabad)',
    url: 'https://idd.insaan.iiit.ac.in/',
    note: 'Unstructured Indian road scenes; not a labelled near-miss TTC ground-truth dataset.',
  },
  {
    category: 'Indian Conflict Study',
    title: 'Integrated VISSIM-SSAM Approach (Kolkata, 2024)',
    url: 'https://www.sciencedirect.com/science/article/pii/S2213624X24000087',
    note: 'DOI 10.1016/j.cstp.2024.101153. Study accuracy/reductions belong to that simulation, not SURAKSHA-VRU.',
  },
  {
    category: 'Indian Interaction Study',
    title: 'Pedestrian-Vehicle Interaction at Unsignalised Intersections (India, 2019)',
    url: 'https://pubmed.ncbi.nlm.nih.gov/31677475/',
    note: 'Supports trajectory-based surrogate safety measures instead of proximity-only alerts.',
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
    url: 'https://docs.opencv.org/',
    note: 'Camera calibration, homography transformations, and detection workflows.',
  },
]

export default function ResearchPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold text-slate-900">Research &amp; Dataset References</h1>
        <p className="mt-2 text-sm text-slate-600">
          Published benchmark metrics and study reductions belong strictly to their original authors and are never presented as SURAKSHA-VRU results.
        </p>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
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
              <h2 className="mt-1.5 text-sm font-semibold text-slate-900">{ref.title}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{ref.note}</p>
            </a>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
