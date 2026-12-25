'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  Film,
  Layers,
  Search,
  ShieldAlert,
  Sparkles,
  Tag,
} from 'lucide-react'
import { AnnotationInspectorModal, type GalleryItem } from '@/components/dataset-centre/AnnotationInspectorModal'
import { TrainingChartsPanel } from '@/components/dataset-centre/TrainingChartsPanel'
import { TrajectorySchematic } from '@/components/dataset-centre/TrajectorySchematic'

interface GalleryIndex {
  generated_at?: string
  total_items: number
  approved_count: number
  quarantined_count: number
  classes: Record<string, string>
  demo_video?: {
    url: string
    poster: string
    source_dataset: string
    source_label: string
    filename: string
    resolution: string
    fps: number
    duration_s: number
    size_mb: number
  } | null
  items: GalleryItem[]
}

interface PipelineSummary {
  generated_at?: string
  assets?: Record<string, string>
  download_manifest?: {
    updated_at?: string
    disk_free_gb?: number
    datasets?: Record<string, {
      dataset?: string
      source?: string
      upstream_source?: string
      license?: string
      status?: string
      official_gated_note?: string
      full_dataset_note?: string
      manual_steps?: string
    }>
  }
  extraction_manifest?: {
    datasets?: Record<string, { status?: string; images_extracted?: number; images?: number; count?: number; sample_images?: number }>
  }
  split_manifest?: {
    total_images?: number
    total_boxes?: number
    scene_count?: number
    leakage_check_passed?: boolean
    random_seed?: number
    split_counts?: Record<string, number>
    split_ratios_actual?: Record<string, number>
  }
  quality_report?: {
    source_stats?: Record<string, Record<string, number | string>>
    quality_checks?: {
      raw_candidates?: number
      corrupt_images_removed?: number
      exact_sha256_duplicates_removed?: number
      near_duplicates_dhash_removed?: number
      unique_valid_images?: number
      total_valid_bboxes?: number
      leakage_check_passed?: boolean
      top_resolutions?: Record<string, number>
    }
    class_totals?: Record<string, number>
    storage_mb?: { raw?: number; extracted?: number; training_ready?: number; total?: number }
    videos?: Array<{ dataset?: string; path?: string; size_mb?: number; width?: number; height?: number; fps?: number; duration_s?: number; status?: string }>
  }
  latest_experiment?: Record<string, unknown> & {
    run_name?: string
    status?: string
    trained_at?: string
    duration_s?: number
    promotion_status?: string
    hardware?: Record<string, unknown>
    config?: Record<string, unknown>
    artifacts?: Record<string, unknown>
    epoch_history?: Array<Record<string, number>>
  }
  model_comparison?: {
    delta?: { precision_micro?: number; recall_micro?: number; f1_micro?: number }
    finetuned?: { overall?: { precision_micro?: number; recall_micro?: number; f1_micro?: number; mAP50_native?: number } }
  }
  video_inference?: {
    frames_processed?: number
    measured_processing_fps?: number
    avg_inference_latency_ms?: number
    unique_track_ids?: number
    calibration_status?: string
    detections_by_class?: Record<string, number>
    risk_state_frame_counts?: Record<string, number>
  }
  checksum_verification?: { passed?: number; failed?: number; ok?: boolean; verified_at?: string }
  storage_report?: {
    disk_total_gb?: number
    disk_free_gb?: number
    project_managed_gb?: number
    project_managed_mb?: number
    breakdown?: Record<string, { files: number; mb: number }>
  }
  dataset_version?: {
    version_id?: string
    split_manifest_sha256?: string | null
    status?: string
    license_restrictions?: string
  }
  model_registry?: {
    model_name?: string
    exported_format?: string
    exported_path?: string
    exported_size_mb?: number
    source_sha256?: string
    approval_status?: string
  }
}

type MainTab = 'data' | 'detections' | 'video' | 'training' | 'quality' | 'sources'

const STATUS_BADGE: Record<string, string> = {
  DOWNLOADED_SUBSET: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  DOWNLOADED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  PARTIAL_SAMPLE_REPO_DOWNLOADED: 'bg-sky-100 text-sky-800 border-sky-200',
  CODE_REPO_CLONED: 'bg-sky-100 text-sky-800 border-sky-200',
  MANUAL_ACCESS_OR_GDRIVE_ERROR: 'bg-amber-100 text-amber-800 border-amber-200',
}

export default function DatasetIntelligenceCentrePage() {
  const [tab, setTab] = useState<MainTab>('data')
  const [summary, setSummary] = useState<PipelineSummary | null>(null)
  const [gallery, setGallery] = useState<GalleryIndex | null>(null)
  const [search, setSearch] = useState('')
  const [workflowFilter, setWorkflowFilter] = useState<'ALL' | 'APPROVED' | 'QUARANTINED'>('ALL')
  const [splitFilter, setSplitFilter] = useState<string>('ALL')
  const [classFilter, setClassFilter] = useState<string | null>(null)
  const [selectedItem, setSelectedItem] = useState<GalleryItem | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      fetch('/pipeline/pipeline_summary.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`summary HTTP ${r.status}`)))),
      fetch('/pipeline/gallery_index.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([sum, gal]) => {
        setSummary(sum)
        setGallery(gal)
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Pipeline snapshot unavailable'))
  }, [])

  const items = useMemo(() => gallery?.items ?? [], [gallery])
  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items.filter((it) => {
      if (workflowFilter !== 'ALL' && it.workflow_status !== workflowFilter) return false
      if (splitFilter !== 'ALL' && it.split !== splitFilter) return false
      if (classFilter && !it.classes.includes(classFilter)) return false
      if (q && !it.id.toLowerCase().includes(q) && !it.dataset.toLowerCase().includes(q) && !it.classes.some((c) => c.toLowerCase().includes(q))) {
        return false
      }
      return true
    })
  }, [items, search, workflowFilter, splitFilter, classFilter])

  const allTags = useMemo(() => {
    const counts: Record<string, number> = {}
    items.forEach((it) => it.classes.forEach((c) => { counts[c] = (counts[c] ?? 0) + 1 }))
    return Object.entries(counts).sort((a, b) => b[1] - a[1])
  }, [items])

  const exportReportJson = () => {
    const blob = new Blob([JSON.stringify(summary ?? {}, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'suraksha_vru_dataset_report.json'
    a.click()
  }

  const exportClassCsv = () => {
    const rows = [['class', 'annotated_boxes']]
    Object.entries(summary?.quality_report?.class_totals ?? {}).forEach(([k, v]) => rows.push([k, String(v)]))
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n') + '\n'], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'suraksha_vru_class_distribution.csv'
    a.click()
  }

  const qc = summary?.quality_report?.quality_checks
  const split = summary?.split_manifest
  const storage = summary?.quality_report?.storage_mb
  const checksum = summary?.checksum_verification
  const dlCount = Object.keys(summary?.download_manifest?.datasets ?? {}).length

  return (
    <div className="space-y-5">
      {/* Operational Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Dataset Intelligence Centre</h1>
            {checksum && (
              <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${checksum.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-800'}`}>
                {checksum.ok ? <CheckCircle2 className="h-3 w-3" /> : <ShieldAlert className="h-3 w-3" />}
                SHA-256: {checksum.passed ?? 0} OK
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Real Indian traffic datasets, interactive annotation review, YOLOv8n training telemetry, ByteTrack replay &amp; provenance.
            All counts computed from actual verified files.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={exportClassCsv} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          <button onClick={exportReportJson} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800">
            <Download className="h-3.5 w-3.5" /> Export Data Report
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {error}. Run <code className="font-mono text-xs">python scripts/suraksha_cli.py dataset export-ui</code> to refresh snapshot.
        </div>
      )}

      {/* Top KPI Strip */}
      <div className="grid gap-3 grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
        <Kpi label="Datasets Cataloged" value={String(dlCount || '—')} sub="Official + mirrors" />
        <Kpi label="Clean Valid Images" value={qc?.unique_valid_images?.toLocaleString() ?? '—'} sub={`Seed ${split?.random_seed ?? 42}`} />
        <Kpi label="Videos Verified" value={String(summary?.quality_report?.videos?.length ?? '—')} sub="MOTOR MP4 clips" />
        <Kpi label="GT Bounding Boxes" value={qc?.total_valid_bboxes?.toLocaleString() ?? '—'} sub="Human-annotated IDD" />
        <Kpi label="Storage Used" value={storage?.total != null ? `${(storage.total / 1000).toFixed(2)} GB` : '—'} sub={`Ready: ${storage?.training_ready ?? 0} MB`} />
        <Kpi label="Model F1 Delta" value={summary?.model_comparison?.delta?.f1_micro != null ? `+${summary.model_comparison.delta.f1_micro.toFixed(3)}` : '—'} sub={`mAP50: ${summary?.model_comparison?.finetuned?.overall?.mAP50_native?.toFixed(3) ?? '—'}`} highlight />
      </div>

      {/* Nested Operational Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {([
          { id: 'data', label: `Data & Gallery (${gallery?.total_items ?? 0})`, icon: Layers },
          { id: 'detections', label: 'Annotated Detections', icon: Sparkles },
          { id: 'video', label: 'Video & Trajectories', icon: Film },
          { id: 'training', label: 'Training & Models', icon: Tag },
          { id: 'quality', label: 'Quality & Quarantine', icon: ShieldAlert },
          { id: 'sources', label: 'Sources & Licenses', icon: Database },
        ] as const).map((t) => {
          const Icon = t.icon
          const active = tab === t.id
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-semibold transition-colors ${active ? 'border-teal-700 text-teal-800 bg-teal-50/40' : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'}`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          )
        })}
      </div>

      {/* TAB 1: V7-STYLE DATA & GALLERY EXPLORER */}
      {tab === 'data' && (
        <div className="grid gap-5 lg:grid-cols-4">
          <div className="space-y-3 lg:col-span-3">
            {/* Search & split filter bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
              <div className="flex flex-1 items-center gap-2 min-w-[200px]">
                <Search className="h-4 w-4 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search image ID, dataset, or class (e.g., auto_rickshaw, pedestrian)..."
                  className="w-full text-xs outline-none text-slate-800 placeholder:text-slate-400"
                />
              </div>
              <div className="flex items-center gap-1.5 text-[11px]">
                {(['ALL', 'test', 'val', 'train', 'quarantine'] as const).map((sp) => (
                  <button
                    key={sp}
                    onClick={() => setSplitFilter(sp)}
                    className={`rounded-md border px-2 py-1 font-mono font-semibold uppercase ${splitFilter === sp ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
                  >
                    {sp}
                  </button>
                ))}
              </div>
            </div>

            {/* Thumbnail Grid */}
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
              {filteredItems.map((it) => (
                <button
                  key={it.id}
                  onClick={() => setSelectedItem(it)}
                  className="group overflow-hidden rounded-xl border border-slate-200 bg-white text-left transition-all hover:border-teal-500 hover:shadow-md"
                >
                  <div className="relative aspect-[16/10] bg-slate-100 overflow-hidden">
                    <img src={it.url} alt={it.id} className="h-full w-full object-cover transition-transform group-hover:scale-105" loading="lazy" />
                    <span className={`absolute top-1.5 right-1.5 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold shadow ${it.workflow_status === 'APPROVED' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
                      {it.workflow_status === 'APPROVED' ? it.split.toUpperCase() : 'QUARANTINED'}
                    </span>
                    <span className="absolute bottom-1.5 left-1.5 rounded bg-slate-900/80 px-1.5 py-0.5 font-mono text-[9px] text-white">
                      GT:{it.gt_count} · YOLO:{it.ft_count}
                    </span>
                  </div>
                  <div className="p-2.5">
                    <div className="truncate font-mono text-[11px] font-semibold text-slate-800">{it.id}</div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {it.classes.slice(0, 3).map((c) => (
                        <span key={c} className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-medium text-slate-600">{c}</span>
                      ))}
                      {it.classes.length > 3 && <span className="text-[9px] text-slate-400">+{it.classes.length - 3}</span>}
                    </div>
                  </div>
                </button>
              ))}
            </div>
            {filteredItems.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
                No images match the current filter. Reset filters in the right panel.
              </div>
            )}
          </div>

          {/* Right Workflow Sidebar (matching reference screenshot) */}
          <aside className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 h-fit">
            <div>
              <div className="text-xs font-bold text-slate-900">Active Workflow</div>
              <p className="text-[11px] text-slate-500">Click any image to open the interactive viewer &amp; editor.</p>
              <div className="mt-2.5 space-y-1 text-xs">
                {([
                  ['ALL', 'All Items', gallery?.total_items ?? 0],
                  ['APPROVED', 'Complete / Approved (IDD)', gallery?.approved_count ?? 0],
                  ['QUARANTINED', 'Quarantined (Auto-Label QA)', gallery?.quarantined_count ?? 0],
                ] as const).map(([val, lbl, cnt]) => (
                  <button
                    key={val}
                    onClick={() => setWorkflowFilter(val)}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-medium ${workflowFilter === val ? 'bg-teal-50 text-teal-900 border border-teal-200' : 'text-slate-700 hover:bg-slate-50'}`}
                  >
                    <span>{lbl}</span>
                    <span className="font-mono text-[11px]">{cnt}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-200 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">Filter by Class Tag</span>
                {classFilter && (
                  <button onClick={() => setClassFilter(null)} className="text-[10px] font-semibold text-teal-700 hover:underline">Clear</button>
                )}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {allTags.map(([cls, cnt]) => (
                  <button
                    key={cls}
                    onClick={() => setClassFilter(classFilter === cls ? null : cls)}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium ${classFilter === cls ? 'border-teal-700 bg-teal-700 text-white' : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'}`}
                  >
                    <span>{cls}</span>
                    <span className="opacity-70">{cnt}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-200 pt-3 text-[11px] text-slate-600 space-y-1">
              <div className="font-semibold text-slate-800">Dataset Readiness</div>
              <div>Train split: <strong>{split?.split_counts?.train ?? 0}</strong> imgs</div>
              <div>Val split: <strong>{split?.split_counts?.val ?? 0}</strong> imgs</div>
              <div>Test split: <strong>{split?.split_counts?.test ?? 0}</strong> imgs (held-out)</div>
              <div>Leakage check: <strong className="text-emerald-700">{split?.leakage_check_passed ? 'PASSED' : 'PENDING'}</strong></div>
            </div>
          </aside>
        </div>
      )}

      {/* TAB 2: ANNOTATED DETECTIONS */}
      {tab === 'detections' && (
        <div className="space-y-5">
          {summary?.assets?.real_annotations_preview && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-5 py-3">
                <h2 className="text-sm font-semibold text-slate-900">Verified Human-Annotated Ground Truth (IDD Indian Roads)</h2>
                <p className="text-xs text-slate-500">4 dense Indian mixed-traffic scenes featuring pedestrians, two-wheeler riders, auto-rickshaws, cars, buses &amp; trucks.</p>
              </div>
              <img src={summary.assets.real_annotations_preview} alt="Verified IDD human annotations" className="w-full object-contain" />
            </div>
          )}
          {summary?.assets?.image_detection_demo && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-5 py-3">
                <h2 className="text-sm font-semibold text-slate-900">Real Trained YOLOv8n Side-by-Side Inference (Original | AI Output)</h2>
                <p className="text-xs text-slate-500">Actual prediction on held-out Indian road image <code className="font-mono">idd_train_108.jpg</code>.</p>
              </div>
              <img src={summary.assets.image_detection_demo} alt="Side-by-side real YOLO inference" className="w-full object-contain" />
            </div>
          )}
        </div>
      )}

      {/* TAB 3: VIDEO & TRAJECTORIES */}
      {tab === 'video' && (
        <div className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-2">
            {gallery?.demo_video && (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white flex flex-col">
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">Playable Indian Riding Footage ({gallery.demo_video.filename})</h2>
                    <p className="text-[11px] text-slate-500">{gallery.demo_video.source_dataset} · {gallery.demo_video.resolution} · {gallery.demo_video.fps} FPS · {gallery.demo_video.duration_s}s</p>
                  </div>
                  <span className="rounded bg-sky-100 px-2 py-0.5 font-mono text-[10px] font-bold text-sky-800">{gallery.demo_video.source_label}</span>
                </div>
                <video controls playsInline preload="metadata" poster={gallery.demo_video.poster} className="w-full aspect-video bg-slate-950">
                  <source src={gallery.demo_video.url} type="video/mp4" />
                </video>
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 text-xs">
              <h2 className="text-sm font-semibold text-slate-900">Measured ByteTrack Video Telemetry</h2>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-slate-50 p-3 border border-slate-200"><div className="text-slate-500">Frames Processed</div><div className="text-xl font-bold text-slate-900">{summary?.video_inference?.frames_processed ?? '—'}</div></div>
                <div className="rounded-lg bg-slate-50 p-3 border border-slate-200"><div className="text-slate-500">Unique Track IDs</div><div className="text-xl font-bold text-slate-900">{summary?.video_inference?.unique_track_ids ?? '—'}</div></div>
                <div className="rounded-lg bg-slate-50 p-3 border border-slate-200"><div className="text-slate-500">Measured Speed</div><div className="text-xl font-bold text-slate-900">{summary?.video_inference?.measured_processing_fps ?? '—'} FPS</div></div>
                <div className="rounded-lg bg-amber-50 p-3 border border-amber-200"><div className="text-amber-800">Calibration</div><div className="text-sm font-bold text-amber-950">{summary?.video_inference?.calibration_status ?? 'UNCALIBRATED'}</div></div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(summary?.video_inference?.detections_by_class ?? {}).map(([c, n]) => (
                  <span key={c} className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px]">{c}: <strong>{n}</strong></span>
                ))}
              </div>
              <p className="text-[11px] text-slate-500">Recorded dataset replay is never presented as live CCTV. Image-space speeds (px/s) are shown until site-specific homography calibration is completed.</p>
            </div>
          </div>

          {summary?.assets?.video_intelligence_4panel && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-5 py-3">
                <h2 className="text-sm font-semibold text-slate-900">4-Panel Video Intelligence Output (Calibration · ByteTrack · Trajectories · Risk)</h2>
              </div>
              <img src={summary.assets.video_intelligence_4panel} alt="4-panel video intelligence output" className="w-full object-contain" />
            </div>
          )}

          <TrajectorySchematic />
        </div>
      )}

      {/* TAB 4: TRAINING & MODELS COMMAND CENTRE */}
      {tab === 'training' && (
        <TrainingChartsPanel experiment={summary?.latest_experiment} assets={summary?.assets} />
      )}

      {/* TAB 5: QUALITY & QUARANTINE */}
      {tab === 'quality' && (
        <div className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-red-200 bg-red-50/60 p-5 text-xs text-red-950 space-y-2">
              <div className="flex items-center gap-2 text-sm font-bold">
                <ShieldAlert className="h-4 w-4 text-red-700" />
                Quality Gate: INDIAN_ROAD Auto-Labels Quarantined
              </div>
              <p>{String(summary?.quality_report?.source_stats?.INDIAN_ROAD?.qa_note ?? 'Visual QA rejected misaligned machine-generated labels pending human re-annotation.')}</p>
              <button onClick={() => { setWorkflowFilter('QUARANTINED'); setSplitFilter('quarantine'); setTab('data') }} className="mt-1 inline-flex items-center gap-1 rounded-lg bg-red-700 px-3 py-1.5 font-semibold text-white hover:bg-red-800">
                Inspect 4 Quarantined Samples in Gallery →
              </button>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs space-y-1.5">
              <div className="text-sm font-semibold text-slate-900">Automated Validation Metrics</div>
              <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-[11px]">
                <div>Corrupt images removed: <strong>{qc?.corrupt_images_removed ?? 0}</strong></div>
                <div>Exact SHA-256 dups: <strong>{qc?.exact_sha256_duplicates_removed ?? 0}</strong></div>
                <div>Near dups (dHash): <strong>{qc?.near_duplicates_dhash_removed ?? 0}</strong></div>
                <div>Leakage check: <strong className="text-emerald-700">{qc?.leakage_check_passed ? 'PASSED' : 'FAIL'}</strong></div>
              </div>
            </div>
          </div>
          {summary?.assets?.class_distribution && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-5 py-3 text-sm font-semibold text-slate-900">Unified Class Distribution by Split</div>
              <img src={summary.assets.class_distribution} alt="Class distribution chart" className="w-full object-contain" />
            </div>
          )}
        </div>
      )}

      {/* TAB 6: SOURCES, LICENSES & STORAGE */}
      {tab === 'sources' && (
        <div className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Object.entries(summary?.download_manifest?.datasets ?? {}).map(([key, d]) => (
              <div key={key} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-xs">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono font-bold text-slate-900">{key}</span>
                    <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${STATUS_BADGE[d.status ?? ''] ?? 'bg-slate-100 text-slate-700 border-slate-200'}`}>{d.status}</span>
                  </div>
                  {d.license && <p className="mt-2 text-slate-600"><strong>License:</strong> {d.license}</p>}
                  {d.official_gated_note && <p className="mt-2 rounded bg-amber-50 p-2 text-amber-900">{d.official_gated_note}</p>}
                  {d.full_dataset_note && <p className="mt-2 rounded bg-slate-50 p-2 text-slate-600">{d.full_dataset_note}</p>}
                  {d.manual_steps && <p className="mt-2 rounded bg-amber-50 p-2 text-amber-900">{d.manual_steps}</p>}
                </div>
                {d.source && (
                  <a href={d.source} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline">
                    Open source <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            ))}
          </div>

          {/* Dataset Version, Model Registry & Exact Storage Breakdown */}
          <div className="grid gap-4 md:grid-cols-3 text-xs">
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1.5">
              <div className="font-semibold text-slate-900">Dataset Version</div>
              <div className="font-mono text-sm font-bold text-teal-800">{summary?.dataset_version?.version_id ?? '—'}</div>
              <div className="text-slate-600">Status: <strong>{summary?.dataset_version?.status ?? '—'}</strong></div>
              {summary?.dataset_version?.split_manifest_sha256 && (
                <div className="break-all font-mono text-[10px] text-slate-500">Manifest SHA-256: {summary.dataset_version.split_manifest_sha256.slice(0, 24)}…</div>
              )}
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1.5">
              <div className="font-semibold text-slate-900">Exported Model Registry</div>
              <div className="font-mono text-sm font-bold text-slate-900">{summary?.model_registry?.model_name ?? '—'}</div>
              <div className="text-slate-600">Format: <strong>{summary?.model_registry?.exported_format?.toUpperCase() ?? '—'}</strong> · {summary?.model_registry?.exported_size_mb ?? '—'} MB</div>
              <div className="text-amber-800 font-mono text-[10px]">{summary?.model_registry?.approval_status ?? '—'}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1.5">
              <div className="font-semibold text-slate-900">Exact Local Disk Usage</div>
              <div className="font-mono text-sm font-bold text-slate-900">{summary?.storage_report?.project_managed_gb ?? '—'} GB managed</div>
              <div className="text-slate-600">Disk free: <strong>{summary?.storage_report?.disk_free_gb ?? '—'} GB</strong> / {summary?.storage_report?.disk_total_gb ?? '—'} GB</div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-[11px] text-emerald-300 overflow-x-auto">
            <div className="mb-1.5 text-slate-400">Unified CLI Commands (Windows / Linux / macOS)</div>
            <pre>{`python scripts/suraksha_cli.py dataset list
python scripts/suraksha_cli.py dataset download
python scripts/suraksha_cli.py dataset extract
python scripts/suraksha_cli.py dataset validate
python scripts/suraksha_cli.py dataset prepare
python scripts/suraksha_cli.py model train --epochs 8 --imgsz 320
python scripts/suraksha_cli.py model evaluate --imgsz 320
python scripts/suraksha_cli.py dataset export-ui`}</pre>
          </div>
        </div>
      )}

      {selectedItem && (
        <AnnotationInspectorModal item={selectedItem} onClose={() => setSelectedItem(null)} />
      )}
    </div>
  )
}

function Kpi({ label, value, sub, highlight }: { label: string; value: string; sub: string; highlight?: boolean }) {
  return (
    <div className={`rounded-xl border p-3.5 ${highlight ? 'border-teal-300 bg-teal-50/60' : 'border-slate-200 bg-white'}`}>
      <div className="text-[11px] font-medium text-slate-500">{label}</div>
      <div className="mt-0.5 text-xl font-bold text-slate-900">{value}</div>
      <div className="truncate text-[10px] text-slate-500">{sub}</div>
    </div>
  )
}
