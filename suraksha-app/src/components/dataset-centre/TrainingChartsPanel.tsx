'use client'

import { useState } from 'react'
import { Cpu, Terminal } from 'lucide-react'

interface EpochRow {
  epoch?: number
  'train/box_loss'?: number
  'train/cls_loss'?: number
  'train/dfl_loss'?: number
  'val/box_loss'?: number
  'val/cls_loss'?: number
  'val/dfl_loss'?: number
  'metrics/precision(B)'?: number
  'metrics/recall(B)'?: number
  'metrics/mAP50(B)'?: number
  'metrics/mAP50-95(B)'?: number
}

interface ExperimentData {
  run_name?: string
  status?: string
  trained_at?: string
  duration_s?: number
  promotion_status?: string
  hardware?: Record<string, unknown>
  config?: Record<string, unknown>
  artifacts?: Record<string, unknown>
  epoch_history?: EpochRow[]
}

function MiniLineChart({
  title,
  values,
  color,
  unit = '',
}: {
  title: string
  values: number[]
  color: string
  unit?: string
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)
  if (values.length === 0) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-400">
        {title}: no data
      </div>
    )
  }
  const minV = Math.min(...values)
  const maxV = Math.max(...values)
  const pad = Math.max(0.01, (maxV - minV) * 0.15)
  const lo = Math.max(0, minV - pad)
  const hi = maxV + pad
  const W = 240
  const H = 110
  const pts = values.map((v, i) => {
    const x = values.length === 1 ? W / 2 : 28 + (i / (values.length - 1)) * (W - 38)
    const y = H - 22 - ((v - lo) / Math.max(1e-6, hi - lo)) * (H - 36)
    return { x, y, v, ep: i + 1 }
  })
  const polyline = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const active = hoverIdx !== null ? pts[hoverIdx] : pts[pts.length - 1]

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold text-slate-800">{title}</span>
        <span className="font-mono font-bold" style={{ color }}>
          ep{active.ep}: {active.v.toFixed(3)}{unit}
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-1.5 w-full">
        {[0, 0.5, 1].map((t) => {
          const y = 14 + t * (H - 36)
          const label = (hi - t * (hi - lo)).toFixed(2)
          return (
            <g key={t}>
              <line x1={26} y1={y} x2={W - 6} y2={y} stroke="#e2e8f0" strokeWidth="0.8" />
              <text x={2} y={y + 3} fontSize="7" fill="#64748b">{label}</text>
            </g>
          )
        })}
        <polyline fill="none" stroke={color} strokeWidth="2" points={polyline} />
        {pts.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={hoverIdx === i ? 4 : 2.5}
            fill={color}
            onMouseEnter={() => setHoverIdx(i)}
            onMouseLeave={() => setHoverIdx(null)}
            className="cursor-pointer"
          />
        ))}
        <text x={28} y={H - 5} fontSize="7" fill="#64748b">1</text>
        <text x={W - 14} y={H - 5} fontSize="7" fill="#64748b">{values.length}</text>
      </svg>
    </div>
  )
}

export function TrainingChartsPanel({
  experiment,
  assets,
}: {
  experiment?: ExperimentData
  assets?: Record<string, string>
}) {
  const [topTab, setTopTab] = useState<'Overview' | 'Train' | 'Predict' | 'Export' | 'Deploy'>('Train')
  const [subTab, setSubTab] = useState<'Charts' | 'Console' | 'System'>('Charts')

  const hist = experiment?.epoch_history ?? []
  const getArr = (k: keyof EpochRow) => hist.map((r) => Number(r[k] ?? 0)).filter((v) => !Number.isNaN(v))

  return (
    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
      {/* Top command bar matching reference screenshot */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-2.5">
        <div className="flex flex-wrap items-center gap-1">
          {(['Overview', 'Train', 'Predict', 'Export', 'Deploy'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTopTab(t)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${topTab === t ? 'bg-white text-slate-900 shadow-sm border border-slate-200' : 'text-slate-600 hover:text-slate-900'}`}
            >
              {t}
            </button>
          ))}
        </div>
        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
          {experiment?.status ?? 'PENDING'} · {experiment?.run_name ?? 'suraksha_vru_yolov8n'}
        </span>
      </div>

      {topTab === 'Train' && (
        <div className="p-5 space-y-4">
          <div className="flex items-center gap-4 border-b border-slate-200 text-xs">
            {(['Charts', 'Console', 'System'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setSubTab(s)}
                className={`border-b-2 pb-2 font-semibold ${subTab === s ? 'border-slate-900 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
              >
                {s}
              </button>
            ))}
          </div>

          {subTab === 'Charts' && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <MiniLineChart title="metrics/precision(B)" values={getArr('metrics/precision(B)')} color="#2563eb" />
                <MiniLineChart title="metrics/recall(B)" values={getArr('metrics/recall(B)')} color="#0d9488" />
                <MiniLineChart title="metrics/mAP50(B)" values={getArr('metrics/mAP50(B)')} color="#d97706" />
                <MiniLineChart title="metrics/mAP50-95(B)" values={getArr('metrics/mAP50-95(B)')} color="#7c3aed" />
                <MiniLineChart title="train/box_loss" values={getArr('train/box_loss')} color="#dc2626" />
                <MiniLineChart title="train/cls_loss" values={getArr('train/cls_loss')} color="#ea580c" />
                <MiniLineChart title="val/box_loss" values={getArr('val/box_loss')} color="#475569" />
                <MiniLineChart title="val/cls_loss" values={getArr('val/cls_loss')} color="#64748b" />
              </div>
              {assets?.model_comparison && (
                <img src={assets.model_comparison} alt="Baseline vs fine-tuned model comparison" className="w-full rounded-xl border border-slate-200 object-contain" />
              )}
            </div>
          )}

          {subTab === 'Console' && (
            <div className="rounded-xl bg-slate-950 p-4 font-mono text-[11px] text-emerald-300 overflow-x-auto">
              <div className="mb-2 flex items-center gap-1.5 text-slate-400">
                <Terminal className="h-3.5 w-3.5" /> Real Ultralytics Training Epoch Log ({hist.length} epochs recorded)
              </div>
              <pre>{hist.map((r) => `Epoch ${String(r.epoch ?? '').padStart(2)} | box=${r['train/box_loss']} cls=${r['train/cls_loss']} dfl=${r['train/dfl_loss']} | val_cls=${r['val/cls_loss']} | P=${r['metrics/precision(B)']} R=${r['metrics/recall(B)']} mAP50=${r['metrics/mAP50(B)']} mAP50-95=${r['metrics/mAP50-95(B)']}`).join('\n') || 'No epoch logs recorded yet.'}</pre>
            </div>
          )}

          {subTab === 'System' && (
            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                  <Cpu className="h-4 w-4 text-teal-700" /> Compute Environment
                </div>
                <pre className="font-mono text-[11px] text-slate-700 whitespace-pre-wrap">{JSON.stringify(experiment?.hardware ?? {}, null, 2)}</pre>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                <div className="font-semibold text-slate-900">Training Hyperparameters &amp; Artifacts</div>
                <pre className="font-mono text-[11px] text-slate-700 whitespace-pre-wrap">{JSON.stringify({ config: experiment?.config, artifacts: experiment?.artifacts }, null, 2)}</pre>
              </div>
            </div>
          )}
        </div>
      )}

      {topTab === 'Overview' && (
        <div className="p-5 grid gap-4 md:grid-cols-3 text-xs">
          <div className="rounded-xl border border-slate-200 p-4">
            <div className="text-slate-500">Model Architecture</div>
            <div className="mt-1 text-lg font-bold text-slate-900">YOLOv8n (3.13M params)</div>
            <div className="text-slate-600">8.6 GFLOPs · 6.46 MB weights</div>
          </div>
          <div className="rounded-xl border border-slate-200 p-4">
            <div className="text-slate-500">Training Duration</div>
            <div className="mt-1 text-lg font-bold text-slate-900">{experiment?.duration_s ?? '—'}s</div>
            <div className="text-slate-600">Completed {experiment?.trained_at ? new Date(experiment.trained_at).toLocaleString() : '—'}</div>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
            <div className="text-amber-800">Promotion Status</div>
            <div className="mt-1 text-lg font-bold text-amber-950">{experiment?.promotion_status ?? 'PENDING_HUMAN_REVIEW'}</div>
            <div className="text-amber-800">Requires human sign-off before field deployment.</div>
          </div>
        </div>
      )}

      {topTab === 'Predict' && (
        <div className="p-5 space-y-3 text-xs">
          <p className="text-slate-600">Actual held-out prediction comparison and training/validation curves from our verified clean IDD dataset:</p>
          <div className="grid gap-4 md:grid-cols-2">
            <img src={assets?.image_detection_demo ?? '/pipeline/image_detection_demo.jpg'} alt="Side-by-side real YOLO inference" className="w-full rounded-xl border border-slate-200 object-contain" />
            <img src={assets?.model_comparison ?? '/pipeline/model_comparison.png'} alt="Baseline vs fine-tuned model comparison" className="w-full rounded-xl border border-slate-200 object-contain" />
          </div>
          {assets?.advanced_training_graphs && (
            <img src={assets.advanced_training_graphs} alt="Advanced YOLO Training Graphs" className="w-full rounded-xl border border-slate-200 object-contain" />
          )}
        </div>
      )}

      {topTab === 'Export' && (
        <div className="p-5 space-y-3 text-xs">
          <div className="font-semibold text-slate-900">Export Trained Checkpoint to ONNX / TorchScript</div>
          <pre className="rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-emerald-300">python scripts/suraksha_cli.py model export --format onnx --imgsz 320</pre>
          <p className="text-slate-600">Source weights SHA-256: <code className="font-mono break-all">{String(experiment?.artifacts?.trained_model_sha256 ?? '—')}</code></p>
        </div>
      )}

      {topTab === 'Deploy' && (
        <div className="p-5 space-y-3 text-xs">
          <div className="font-semibold text-slate-900">Dedicated Worker Inference Deployment</div>
          <p className="text-slate-600">Inference runs inside the separate Python FastAPI service (`cv-engine/api.py`) or live RTSP worker (`cv-engine/worker.py`) — never inside Vercel serverless functions.</p>
          <pre className="rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-emerald-300 overflow-x-auto">{`# Start FastAPI image & track inference service\nuvicorn api:app --app-dir cv-engine --host 0.0.0.0 --port 8000\n\n# Start live webcam / authorized RTSP camera worker\npython cv-engine/worker.py --source 0 --weights models/trained/suraksha_vru_yolov8n.pt --allow-local`}</pre>
        </div>
      )}
    </div>
  )
}
