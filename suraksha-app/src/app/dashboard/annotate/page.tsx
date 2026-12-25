'use client'

import { useRef, useState } from 'react'
import { Download, Plus, Trash2, Upload } from 'lucide-react'

interface AnnotationItem {
  event_id: string
  scenario_id: string
  start_time_s: number
  end_time_s: number
  event_class:
    | 'pedestrian_two_wheeler_conflict'
    | 'near_miss_candidate'
    | 'safe_interaction'
    | 'occlusion_event'
    | 'uncertain_event'
  source_type: 'REAL_ANNOTATED' | 'SIMULATION'
  annotator: string
  dataset_version: string
  occluded: boolean
  uncertain: boolean
  notes: string
  annotated_at: string
}

interface PredItem {
  event_id: string
  scenario_id: string
  detected_time_s: number
  risk_state: string
}

interface EvalOut {
  status: string
  tp: number
  fp: number
  fn: number
  precision: number | null
  recall: number | null
  f1: number | null
  message: string
}

function evaluateClientSide(
  gt: AnnotationItem[],
  preds: PredItem[],
  timeTolS = 1.5
): EvalOut {
  const conflictGt = gt.filter(
    (g) =>
      g.event_class === 'pedestrian_two_wheeler_conflict' ||
      g.event_class === 'near_miss_candidate'
  )
  const activePreds = preds.filter(
    (p) => p.risk_state === 'HIGH_RISK' || p.risk_state === 'HIGH'
  )
  if (conflictGt.length === 0) {
    return {
      status: 'NOT_EVALUABLE',
      tp: 0,
      fp: activePreds.length,
      fn: 0,
      precision: null,
      recall: null,
      f1: null,
      message: 'NOT EVALUABLE — Ground-truth conflict annotations required.',
    }
  }
  const matchedGt = new Set<string>()
  const matchedPr = new Set<string>()
  for (const g of conflictGt) {
    for (const p of activePreds) {
      if (matchedPr.has(p.event_id) || p.scenario_id !== g.scenario_id) continue
      if (p.detected_time_s >= g.start_time_s - timeTolS && p.detected_time_s <= g.end_time_s + timeTolS) {
        matchedGt.add(g.event_id)
        matchedPr.add(p.event_id)
        break
      }
    }
  }
  const tp = matchedGt.size
  const fp = activePreds.length - matchedPr.size
  const fn = conflictGt.length - tp
  const precision = tp + fp > 0 ? tp / (tp + fp) : null
  const recall = tp + fn > 0 ? tp / (tp + fn) : null
  const f1 = precision !== null && recall !== null && precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : null
  return {
    status: 'EVALUATED',
    tp,
    fp,
    fn,
    precision,
    recall,
    f1,
    message: `Matched with ±${timeTolS.toFixed(1)}s tolerance (1:1 greedy matching).`,
  }
}

export default function AnnotatePage() {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const [videoUrl, setVideoUrl] = useState<string>('/pipeline/motor_demo.mp4')
  const [scenarioId, setScenarioId] = useState<string>('MOTOR_10_074')
  const [annotator, setAnnotator] = useState<string>('')
  const [datasetVersion, setDatasetVersion] = useState<string>('v1-manual-review')
  const [eventClass, setEventClass] = useState<AnnotationItem['event_class']>('near_miss_candidate')
  const [startS, setStartS] = useState<string>('0.0')
  const [endS, setEndS] = useState<string>('1.0')
  const [occluded, setOccluded] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const [notes, setNotes] = useState('')
  const [items, setItems] = useState<AnnotationItem[]>([])
  const [preds, setPreds] = useState<PredItem[]>([])
  const [error, setError] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  function captureTime(target: 'start' | 'end') {
    const t = videoRef.current ? videoRef.current.currentTime : 0
    const formatted = t.toFixed(2)
    if (target === 'start') setStartS(formatted)
    else setEndS(formatted)
  }

  function stepVideo(delta: number) {
    if (!videoRef.current) return
    videoRef.current.pause()
    videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime + delta)
  }

  function handleLocalVideo(file: File | null) {
    if (!file) return
    if (!file.type.startsWith('video/')) {
      setError('Select a valid local video file (MP4/WebM/MOV).')
      return
    }
    setError(null)
    if (videoUrl.startsWith('blob:')) URL.revokeObjectURL(videoUrl)
    setVideoUrl(URL.createObjectURL(file))
    setScenarioId(file.name.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40))
    setMsg('Loaded local authorized video in browser memory (never uploaded automatically).')
  }

  function handleAdd() {
    setError(null)
    setMsg(null)
    const s = Number(startS)
    const e = Number(endS)
    if (!Number.isFinite(s) || !Number.isFinite(e) || s < 0 || e < s) {
      setError('Invalid timestamps: ensure 0 ≤ start_time_s ≤ end_time_s.')
      return
    }
    if (!annotator.trim()) {
      setError('Enter annotator name/ID for provenance tracking.')
      return
    }
    const next: AnnotationItem = {
      event_id: `gt_${Date.now()}_${items.length + 1}`,
      scenario_id: scenarioId.trim() || 'VIDEO_1',
      start_time_s: Number(s.toFixed(2)),
      end_time_s: Number(e.toFixed(2)),
      event_class: eventClass,
      source_type: 'REAL_ANNOTATED',
      annotator: annotator.trim().slice(0, 64),
      dataset_version: datasetVersion.trim().slice(0, 40) || 'v1-manual-review',
      occluded,
      uncertain,
      notes: notes.trim().slice(0, 500),
      annotated_at: new Date().toISOString(),
    }
    setItems((prev) => [...prev, next])
    setNotes('')
    setMsg(`Added independent ground-truth annotation ${next.event_id}.`)
  }

  function exportJson() {
    const payload = {
      schema_version: '1.0.0',
      exported_at: new Date().toISOString(),
      source_type: 'REAL_ANNOTATED',
      note: 'Independent human annotations — never auto-generated from model predictions.',
      ground_truth: items,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `suraksha-vru-gt-annotations-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function importPreds(file: File | null) {
    if (!file) return
    try {
      const parsed = JSON.parse(await file.text())
      const arr = Array.isArray(parsed) ? parsed : parsed.predictions
      if (!Array.isArray(arr)) throw new Error('Expected JSON array or { predictions: [] }')
      setPreds(arr as PredItem[])
      setError(null)
      setMsg(`Loaded ${arr.length} prediction records for comparison.`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid prediction JSON file.')
    }
  }

  const evalResult = evaluateClientSide(items, preds)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Ground-Truth Annotation Workbench</h1>
          <p className="mt-1 text-sm text-slate-600">
            Create independent human conflict labels (<code className="font-mono text-xs">REAL_ANNOTATED</code>) and export JSON compatible with{' '}
            <code className="font-mono text-xs">cv-engine/evaluation/conflict_evaluator.py</code>.
          </p>
        </div>
        <button
          onClick={exportJson}
          disabled={items.length === 0}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          Export GT JSON ({items.length})
        </button>
      </div>

      <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-950">
        <strong>Provenance rule:</strong> Never use model predictions as ground truth without independent human review. Public IDD/MOTOR datasets do not ship conflict start/end labels.
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100">
              <Upload className="h-3.5 w-3.5" />
              Open local authorized video
              <input type="file" accept="video/*" className="hidden" onChange={(e) => handleLocalVideo(e.target.files?.[0] ?? null)} />
            </label>
            <div className="flex gap-1.5 text-xs">
              <button type="button" onClick={() => stepVideo(-0.2)} className="rounded border border-slate-300 px-2 py-1 hover:bg-slate-100">-0.2s</button>
              <button type="button" onClick={() => stepVideo(0.2)} className="rounded border border-slate-300 px-2 py-1 hover:bg-slate-100">+0.2s</button>
              <button type="button" onClick={() => captureTime('start')} className="rounded bg-slate-900 px-2.5 py-1 text-white">Mark Start</button>
              <button type="button" onClick={() => captureTime('end')} className="rounded bg-teal-700 px-2.5 py-1 text-white">Mark End</button>
            </div>
          </div>
          <video ref={videoRef} src={videoUrl} controls className="aspect-video w-full rounded-lg bg-slate-950" />
        </div>

        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs">
          <h2 className="text-sm font-semibold text-slate-900">Add Labelled Event</h2>
          <div>
            <label className="block font-medium text-slate-600">Video / Scenario ID</label>
            <input value={scenarioId} onChange={(e) => setScenarioId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-medium text-slate-600">Start (s)</label>
              <input type="number" step="0.05" min="0" value={startS} onChange={(e) => setStartS(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono" />
            </div>
            <div>
              <label className="block font-medium text-slate-600">End (s)</label>
              <input type="number" step="0.05" min="0" value={endS} onChange={(e) => setEndS(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono" />
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-600">Event Class</label>
            <select value={eventClass} onChange={(e) => setEventClass(e.target.value as AnnotationItem['event_class'])} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5">
              <option value="pedestrian_two_wheeler_conflict">pedestrian_two_wheeler_conflict</option>
              <option value="near_miss_candidate">near_miss_candidate</option>
              <option value="safe_interaction">safe_interaction</option>
              <option value="occlusion_event">occlusion_event</option>
              <option value="uncertain_event">uncertain_event</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-medium text-slate-600">Annotator *</label>
              <input required placeholder="e.g. reviewer_01" value={annotator} onChange={(e) => setAnnotator(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
            </div>
            <div>
              <label className="block font-medium text-slate-600">Dataset Ver.</label>
              <input value={datasetVersion} onChange={(e) => setDatasetVersion(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
            </div>
          </div>
          <div className="flex gap-4 pt-1">
            <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={occluded} onChange={(e) => setOccluded(e.target.checked)} /> Occluded</label>
            <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={uncertain} onChange={(e) => setUncertain(e.target.checked)} /> Uncertain</label>
          </div>
          <textarea rows={2} placeholder="Independent observation notes…" value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
          <button type="button" onClick={handleAdd} className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 font-semibold text-white hover:bg-teal-800">
            <Plus className="h-3.5 w-3.5" /> Add annotation
          </button>
          {error && <div role="alert" className="rounded border border-red-200 bg-red-50 px-2.5 py-1.5 text-red-800">{error}</div>}
          {msg && <div role="status" className="rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-emerald-900">{msg}</div>}
        </div>
      </div>

      {/* Live evaluator comparison */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Evaluate Against Predictions JSON</h2>
            <p className="text-xs text-slate-500">{evalResult.message}</p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
            <Upload className="h-3.5 w-3.5" />
            Import Predictions JSON ({preds.length})
            <input type="file" accept="application/json" className="hidden" onChange={(e) => importPreds(e.target.files?.[0] ?? null)} />
          </label>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 font-mono text-xs sm:grid-cols-6">
          <Mini label="Status" value={evalResult.status} />
          <Mini label="TP" value={String(evalResult.tp)} />
          <Mini label="FP" value={String(evalResult.fp)} />
          <Mini label="FN" value={String(evalResult.fn)} />
          <Mini label="Precision" value={evalResult.precision !== null ? evalResult.precision.toFixed(3) : 'N/A'} />
          <Mini label="Recall" value={evalResult.recall !== null ? evalResult.recall.toFixed(3) : 'N/A'} />
        </div>
      </div>

      {/* Annotation list */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            0 ground-truth annotations recorded in this session. Mark events on the video timeline above to build an independent evaluation set.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Scenario</th>
                  <th className="px-4 py-2.5">Window</th>
                  <th className="px-4 py-2.5">Class</th>
                  <th className="px-4 py-2.5">Annotator</th>
                  <th className="px-4 py-2.5">Flags</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((it) => (
                  <tr key={it.event_id}>
                    <td className="px-4 py-2 font-mono">{it.scenario_id}</td>
                    <td className="px-4 py-2 font-mono">{it.start_time_s}s → {it.end_time_s}s</td>
                    <td className="px-4 py-2 font-medium text-slate-900">{it.event_class}</td>
                    <td className="px-4 py-2 text-slate-600">{it.annotator}</td>
                    <td className="px-4 py-2 text-slate-500">{[it.occluded ? 'occluded' : null, it.uncertain ? 'uncertain' : null].filter(Boolean).join(', ') || '—'}</td>
                    <td className="px-4 py-2 text-right">
                      <button onClick={() => setItems((prev) => prev.filter((x) => x.event_id !== it.event_id))} aria-label="Delete annotation" className="text-red-600 hover:text-red-800">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-2 text-center">
      <div className="text-[10px] text-slate-500">{label}</div>
      <div className="mt-0.5 truncate font-bold text-slate-900">{value}</div>
    </div>
  )
}
