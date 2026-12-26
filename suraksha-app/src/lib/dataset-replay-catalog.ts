'use client'

// Verified Dataset-to-Simulation Provenance Catalog.
// Strictly honest labels: never invents measured trajectories from image-only datasets
// and never labels recorded/synthetic data as LIVE INPUT.

export type ProvenanceLabel =
  | 'REAL_DATA_REPLAY'
  | 'DATASET_DERIVED'
  | 'SYNTHETIC'
  | 'HYBRID'
  | 'LIVE_INPUT'

export interface SimulationDatasetEntry {
  id: string
  name: string
  sourceUrl: string
  license: string
  format: string
  provenance: ProvenanceLabel
  hasTrajectories: boolean
  canReplayDirectly: boolean
  linkedMode: 'city_emergency' | 'sumo_replay' | 'interactive' | null
  actionHref?: string
  statusText: string
  limitation: string
}

export const SIMULATION_DATASET_CATALOG: SimulationDatasetEntry[] = [
  {
    id: 'SUMO_TRACI_TRACE',
    name: 'Eclipse SUMO 1.29 + TraCI Recorded Trace',
    sourceUrl: '/pipeline/digital_twin_telemetry.json',
    license: 'EPL-2.0 (Eclipse SUMO)',
    format: 'JSON trajectory frames (70 steps, 13 tracks)',
    provenance: 'SYNTHETIC',
    hasTrajectories: true,
    canReplayDirectly: true,
    linkedMode: 'sumo_replay',
    statusText: 'Available · 12 conflict events evaluated by RiskEngine',
    limitation: 'Microsimulation trace, not real roadside CCTV measurements.',
  },
  {
    id: 'CITY_OD_NETWORK',
    name: 'Indian City OD Network Generator (4×3 Grid)',
    sourceUrl: 'https://github.com/president1-GV/SURAKSHA-VRU',
    license: 'Project MIT / Original',
    format: 'Deterministic Dijkstra + LHT demand model',
    provenance: 'HYBRID',
    hasTrajectories: true,
    canReplayDirectly: true,
    linkedMode: 'city_emergency',
    statusText: 'Active · Class ratios informed by IDD_Detection_CPPE5',
    limitation: 'Synthetic road geometry & OD demand; not real-time city telemetry.',
  },
  {
    id: 'IDD_CPPE5',
    name: 'India Driving Dataset (IDD_Detection_CPPE5 subset)',
    sourceUrl: 'https://huggingface.co/datasets/izzako/IDD_Detection_CPPE5',
    license: 'Research / Verify upstream IIIT-H IDD terms',
    format: 'Parquet → 1,755 valid images / 20,313 YOLO boxes',
    provenance: 'DATASET_DERIVED',
    hasTrajectories: false,
    canReplayDirectly: false,
    linkedMode: null,
    actionHref: '/dashboard/datasets',
    statusText: 'Extracted · Used for YOLOv8n training & class mix weights',
    limitation: 'Image-only detection dataset (NO temporal trajectories). Cannot replay directly as moving vehicles.',
  },
  {
    id: 'MOTOR_TWO_WHEEL',
    name: 'MOTOR Two-Wheeler Riding Video (10_074.mp4)',
    sourceUrl: 'https://huggingface.co/datasets/Voxel51/motor_two_wheel_rider',
    license: 'Verify ICRA 2026 research terms',
    format: 'MP4 video (1920×1080, 30 FPS, 31 ByteTrack IDs)',
    provenance: 'REAL_DATA_REPLAY',
    hasTrajectories: true,
    canReplayDirectly: false,
    linkedMode: null,
    actionHref: '/dashboard/ai-demo',
    statusText: 'Verified video demo · ByteTrack IDs extracted',
    limitation: 'Uncalibrated image-space pixels; not homography-mapped onto the 3D city grid.',
  },
  {
    id: 'ITD_SAMPLE',
    name: 'Indian Traffic Dataset (ITD — sample repo)',
    sourceUrl: 'https://github.com/tsim-iitr/ITD-Indian-traffic-dataset',
    license: 'CC BY-NC 4.0 (weights); full dataset request required',
    format: 'Sample images + research metadata',
    provenance: 'DATASET_DERIVED',
    hasTrajectories: false,
    canReplayDirectly: false,
    linkedMode: null,
    actionHref: '/dashboard/datasets',
    statusText: 'Partial sample · Full 9,200+ images require author approval',
    limitation: 'Static samples only; no direct trajectory replay available.',
  },
  {
    id: 'MORTH_2024',
    name: 'MoRTH Road Accidents in India — 2024 Report',
    sourceUrl: 'https://morth.gov.in/backend/documents/uploaded/Road%20Accidents%20in%20India%20-%202024.pdf',
    license: 'Government of India Public Report',
    format: 'PDF aggregate national statistics',
    provenance: 'SYNTHETIC',
    hasTrajectories: false,
    canReplayDirectly: false,
    linkedMode: null,
    actionHref: '/research',
    statusText: 'Reference evidence · Not CV training imagery',
    limitation: 'Aggregate fatality statistics only; cannot generate trajectories.',
  },
  {
    id: 'LIVE_CAMERA_WORKER',
    name: 'Authorized Live Camera / RTSP Worker',
    sourceUrl: '/dashboard/cameras',
    license: 'Site-specific authorization required',
    format: 'WebRTC / RTSP → YOLOv8n + ByteTrack',
    provenance: 'LIVE_INPUT',
    hasTrajectories: true,
    canReplayDirectly: false,
    linkedMode: null,
    actionHref: '/dashboard/live',
    statusText: 'OFFLINE — Connect authenticated worker for live input',
    limitation: 'No live roadside camera attached to this cloud deployment.',
  },
]
