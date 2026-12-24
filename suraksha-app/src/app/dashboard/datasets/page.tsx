import { ExternalLink } from 'lucide-react'

const DATASETS = [
  {
    name: 'Indian Traffic Dataset (ITD v1.2)',
    institution: 'IIT Roorkee (TSIM Lab)',
    viewpoint: 'Roadside',
    use: 'Indian traffic detection, two-wheelers, pedestrians, day/night mixed traffic',
    license: 'Pretrained models CC BY-NC 4.0; verify dataset terms',
    url: 'https://github.com/tsim-iitr/ITD-Indian-traffic-dataset',
    status: 'CATALOGED_ONLY',
  },
  {
    name: 'India Driving Dataset (IDD)',
    institution: 'IIIT Hyderabad',
    viewpoint: 'Driving / Ego-view',
    use: 'Indian road scenes, unstructured roads, adverse weather, domain adaptation',
    license: 'Verify IIIT-H research/non-commercial terms',
    url: 'https://indiadrivingdata.org/',
    status: 'CATALOGED_ONLY',
  },
  {
    name: 'MOTOR Two-Wheeler Rider Dataset',
    institution: 'IIIT Hyderabad / Voxel51',
    viewpoint: 'Multiview rider',
    use: 'Two-wheeler rider behaviour, manoeuvres & Indian traffic interactions',
    license: 'Verify Hugging Face / ICRA26 terms',
    url: 'https://huggingface.co/datasets/Voxel51/motor_two_wheel_rider',
    status: 'CATALOGED_ONLY',
  },
  {
    name: 'SIDDI Dataset',
    institution: 'IIIT Sri City (EIDS Lab)',
    viewpoint: 'Driving video (rural)',
    use: 'Rural & semi-urban Indian roads, unstructured traffic',
    license: 'Verify research access permission',
    url: 'https://iiits.ac.in/research/research-groups/edge-intelligence-and-distributed-systems-eids-lab/',
    status: 'CATALOGED_ONLY',
  },
  {
    name: 'INDRA Dataset',
    institution: 'RoadCross Assistant',
    viewpoint: 'Crossing video',
    use: 'Pedestrian road-crossing behaviour & safe/unsafe intervals',
    license: 'Verify terms on official page',
    url: 'https://roadcross-assistant.github.io/Website/dataset.html',
    status: 'CATALOGED_ONLY',
  },
  {
    name: 'EyeonTraffic (EoT)',
    institution: 'GitHub Research',
    viewpoint: 'Aerial / intersection',
    use: 'Indian intersection trajectories & lane-less tracking evaluation',
    license: 'Verify repository license',
    url: 'https://github.com/NaveenKumar-1311/EoT-EyeonTraffic',
    status: 'CATALOGED_ONLY',
  },
  {
    name: 'TrafficCAM',
    institution: 'PMC Research',
    viewpoint: 'Stationary camera',
    use: 'Stationary traffic-camera scene segmentation & road regions',
    license: 'Verify publication terms',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7619726/',
    status: 'CATALOGED_ONLY',
  },
  {
    name: 'IDS-JODHA',
    institution: 'IDS-JODHA Research',
    viewpoint: 'Urban / multimodal',
    use: 'Dense Indian urban traffic & rainy conditions',
    license: 'Verify official dataset terms',
    url: 'https://shaaashvat.github.io/ids-jodha/',
    status: 'CATALOGED_ONLY',
  },
  {
    name: 'Pune Heterogeneous Traffic Count',
    institution: 'Mendeley Data',
    viewpoint: 'Counts ONLY (no video)',
    use: 'Traffic-flow analytics & pilot exposure planning (NOT video/TTC ground truth)',
    license: 'Verify Mendeley Data terms',
    url: 'https://data.mendeley.com/datasets/xnf2k6n288/1',
    status: 'CATALOGED_ONLY',
  },
]

const CATEGORIES = ['LIVE_CAMERA', 'AUTHORIZED_CCTV', 'RECORDED_VIDEO', 'RESEARCH_DATASET', 'SIMULATED']

export default function DatasetsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Indian Dataset Registry</h1>
        <p className="mt-1 text-sm text-slate-600">
          Recorded research datasets are <strong>not</strong> live CCTV feeds. All entries are honestly marked <code className="font-mono text-xs">CATALOGED_ONLY</code> until licensed, downloaded, and verified through <code className="font-mono text-xs">cv-engine/datasets/prepare_dataset.py</code>.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <span key={c} className="rounded-full border border-slate-200 bg-white px-3 py-1 font-mono text-[11px] font-medium text-slate-700">
            {c}
          </span>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {DATASETS.map((d) => (
          <div key={d.name} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
            <div>
              <div className="flex items-start justify-between gap-2">
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                  {d.viewpoint}
                </span>
                <span className="rounded bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-800">
                  {d.status}
                </span>
              </div>
              <h2 className="mt-2.5 text-sm font-semibold text-slate-900">{d.name}</h2>
              <p className="text-[11px] text-slate-500">{d.institution}</p>
              <p className="mt-2 text-xs text-slate-600">{d.use}</p>
              <p className="mt-2 text-[11px] text-slate-500"><strong>License:</strong> {d.license}</p>
            </div>
            <a
              href={d.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:underline"
            >
              Open official source
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        ))}
      </div>
    </div>
  )
}
