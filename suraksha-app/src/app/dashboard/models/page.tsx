'use client'

import { useEffect, useState } from 'react'
import { Cpu, Layers, ShieldCheck } from 'lucide-react'

interface EvalResult {
  label?: string
  model_size_mb?: number
  test_images_evaluated?: number
  overall?: {
    precision_micro?: number
    recall_micro?: number
    f1_micro?: number
    mAP50_native?: number | null
    mAP50_95_native?: number | null
    avg_latency_ms?: number
    fps?: number
  }
  per_class?: Record<string, { gt_count: number; tp: number; fp: number; fn: number; precision: number; recall: number; f1: number }>
}

interface PipelineSummary {
  assets?: Record<string, string>
  latest_experiment?: {
    run_name?: string
    status?: string
    trained_at?: string
    duration_s?: number
    promotion_status?: string
    hardware?: { torch?: string; cuda_available?: boolean; physical_gpu_detected?: string; device?: string; note?: string; ram_total_gb?: number }
    config?: { base_model?: string; epochs?: number; imgsz?: number; batch?: number; max_train_images?: number }
    artifacts?: { trained_model_copy?: string; trained_model_sha256?: string; trained_model_size_mb?: number }
    final_val_metrics?: Record<string, number | string>
  }
  model_comparison?: {
    evaluated_at?: string
    test_split?: string
    baseline?: EvalResult
    finetuned?: EvalResult
    delta?: { precision_micro?: number; recall_micro?: number; f1_micro?: number }
  }
}

export default function ModelsPage() {
  const [summary, setSummary] = useState<PipelineSummary | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch('/pipeline/pipeline_summary.json', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d: PipelineSummary) => setSummary(d))
      .catch((e) => setError(e instanceof Error ? e.message : 'Unavailable'))
  }, [])

  const exp = summary?.latest_experiment
  const cmp = summary?.model_comparison
  const base = cmp?.baseline
  const ft = cmp?.finetuned

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Model Training, Evaluation &amp; Registry</h1>
          <p className="mt-1 text-sm text-slate-600">
            Real YOLO training logs, checkpoints, and held-out Indian traffic test-set evaluation. No fabricated accuracy claims.
          </p>
        </div>
        {exp?.promotion_status && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-mono text-xs font-semibold text-amber-800">
            <ShieldCheck className="h-3.5 w-3.5" />
            {exp.promotion_status}
          </span>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Evaluation snapshot unavailable ({error}). Run training &amp; export snapshot scripts to populate live curves.
        </div>
      )}

      {/* Experiment Metadata Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card label="Latest Training Run" value={exp?.run_name ?? 'PENDING'} sub={exp?.status ?? 'Not yet executed'} />
        <Card label="Epochs / Resolution" value={exp?.config ? `${exp.config.epochs} ep @ ${exp.config.imgsz}px` : '—'} sub={`Batch ${exp?.config?.batch ?? '—'} · Base: ${exp?.config?.base_model ?? '—'}`} />
        <Card label="Duration &amp; Size" value={exp?.duration_s != null ? `${exp.duration_s.toFixed(1)}s` : '—'} sub={exp?.artifacts?.trained_model_size_mb != null ? `Weights: ${exp.artifacts.trained_model_size_mb} MB` : 'Checkpoint pending'} />
        <Card label="Compute Device" value={exp?.hardware?.cuda_available ? 'CUDA GPU' : (exp?.hardware?.device?.toUpperCase() ?? '—')} sub={exp?.hardware?.physical_gpu_detected ? `Detected: ${exp.hardware.physical_gpu_detected}` : exp?.hardware?.torch ?? '—'} />
      </div>

      {exp?.hardware?.note && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-700">
          <Cpu className="mr-1.5 inline h-3.5 w-3.5 text-slate-500" />
          <strong>Hardware note:</strong> {exp.hardware.note}
        </div>
      )}

      {/* Advanced Training Graphs */}
      {summary?.assets?.advanced_training_graphs && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-3">
            <h2 className="text-sm font-semibold text-slate-900">Advanced Training Graphs (Real Ultralytics results.csv)</h2>
            <p className="text-xs text-slate-500">Box, class &amp; DFL losses alongside Precision, Recall, mAP@50 and mAP@50-95 across actual epochs.</p>
          </div>
          <img src={summary.assets.advanced_training_graphs} alt="Advanced YOLO Training Graphs" className="w-full object-contain" />
        </div>
      )}

      {/* Held-Out Test Comparison */}
      {cmp && base && ft && (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-3">
              <h2 className="text-sm font-semibold text-slate-900">Held-Out Test Comparison: Pretrained COCO vs Fine-Tuned Indian Traffic</h2>
              <p className="text-xs text-slate-500">Evaluated on {ft.test_images_evaluated ?? 0} strictly held-out sequence-grouped test images (IoU ≥ 0.50).</p>
            </div>
            {summary?.assets?.model_comparison && (
              <img src={summary.assets.model_comparison} alt="Baseline vs fine-tuned model comparison chart" className="w-full object-contain border-b border-slate-200" />
            )}
            <div className="overflow-x-auto p-4">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Model</th>
                    <th className="px-3 py-2">Precision</th>
                    <th className="px-3 py-2">Recall</th>
                    <th className="px-3 py-2">F1</th>
                    <th className="px-3 py-2">mAP@50</th>
                    <th className="px-3 py-2">mAP@50:95</th>
                    <th className="px-3 py-2">Latency</th>
                    <th className="px-3 py-2">FPS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono">
                  <tr>
                    <td className="px-3 py-2 font-sans font-medium text-slate-800">{base.label}</td>
                    <td className="px-3 py-2">{base.overall?.precision_micro?.toFixed(4)}</td>
                    <td className="px-3 py-2">{base.overall?.recall_micro?.toFixed(4)}</td>
                    <td className="px-3 py-2">{base.overall?.f1_micro?.toFixed(4)}</td>
                    <td className="px-3 py-2">N/A</td>
                    <td className="px-3 py-2">N/A</td>
                    <td className="px-3 py-2">{base.overall?.avg_latency_ms} ms</td>
                    <td className="px-3 py-2">{base.overall?.fps}</td>
                  </tr>
                  <tr className="bg-teal-50/60">
                    <td className="px-3 py-2 font-sans font-semibold text-teal-900">{ft.label}</td>
                    <td className="px-3 py-2 font-semibold">{ft.overall?.precision_micro?.toFixed(4)}</td>
                    <td className="px-3 py-2 font-semibold">{ft.overall?.recall_micro?.toFixed(4)}</td>
                    <td className="px-3 py-2 font-semibold">{ft.overall?.f1_micro?.toFixed(4)}</td>
                    <td className="px-3 py-2 font-semibold">{ft.overall?.mAP50_native != null ? ft.overall.mAP50_native.toFixed(4) : '—'}</td>
                    <td className="px-3 py-2 font-semibold">{ft.overall?.mAP50_95_native != null ? ft.overall.mAP50_95_native.toFixed(4) : '—'}</td>
                    <td className="px-3 py-2">{ft.overall?.avg_latency_ms} ms</td>
                    <td className="px-3 py-2">{ft.overall?.fps}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {ft.per_class && (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-5 py-3">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Layers className="h-4 w-4 text-teal-700" />
                  Per-Class Held-Out Metrics (Fine-Tuned Model)
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2">Class</th>
                      <th className="px-4 py-2">GT Boxes</th>
                      <th className="px-4 py-2">TP</th>
                      <th className="px-4 py-2">FP</th>
                      <th className="px-4 py-2">FN</th>
                      <th className="px-4 py-2">Precision</th>
                      <th className="px-4 py-2">Recall</th>
                      <th className="px-4 py-2">F1</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono">
                    {Object.entries(ft.per_class).map(([cls, m]) => (
                      <tr key={cls}>
                        <td className="px-4 py-2 font-sans font-medium text-slate-900">{cls}</td>
                        <td className="px-4 py-2">{m.gt_count}</td>
                        <td className="px-4 py-2">{m.tp}</td>
                        <td className="px-4 py-2">{m.fp}</td>
                        <td className="px-4 py-2">{m.fn}</td>
                        <td className="px-4 py-2">{m.precision.toFixed(3)}</td>
                        <td className="px-4 py-2">{m.recall.toFixed(3)}</td>
                        <td className="px-4 py-2 font-semibold">{m.f1.toFixed(3)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {exp?.artifacts?.trained_model_sha256 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs">
          <div className="font-semibold text-slate-800">Checkpoint Integrity (SHA-256)</div>
          <div className="mt-1 break-all font-mono text-[11px] text-slate-600">
            {exp.artifacts.trained_model_copy} · {exp.artifacts.trained_model_sha256}
          </div>
        </div>
      )}
    </div>
  )
}

function Card({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className="mt-1 truncate text-xl font-bold text-slate-900">{value}</div>
      <div className="mt-0.5 text-[11px] text-slate-500">{sub}</div>
    </div>
  )
}
