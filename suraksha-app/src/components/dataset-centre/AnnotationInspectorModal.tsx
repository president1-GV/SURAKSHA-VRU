'use client'

import { useRef, useState } from 'react'
import { Download, Eye, Pencil, Plus, Trash2, X, ZoomIn, ZoomOut } from 'lucide-react'

export interface BBoxItem {
  class_id: number
  class_name: string
  x: number
  y: number
  w: number
  h: number
  confidence: number
  source: string
}

export interface GalleryItem {
  id: string
  dataset: string
  split: string
  workflow_status: 'APPROVED' | 'QUARANTINED' | string
  quarantine_reason?: string
  url: string
  width: number
  height: number
  license: string
  classes: string[]
  gt_count: number
  ft_count: number
  bs_count: number
  ft_latency_ms: number
  bs_latency_ms: number
  ground_truth: BBoxItem[]
  predictions_finetuned: BBoxItem[]
  predictions_baseline: BBoxItem[]
}

const CLASS_COLOR: Record<string, string> = {
  pedestrian: '#16a34a',
  person: '#16a34a',
  motorcycle: '#ea580c',
  bicycle: '#0891b2',
  auto_rickshaw: '#ca8a04',
  autorickshaw: '#ca8a04',
  car: '#2563eb',
  bus: '#9333ea',
  truck: '#dc2626',
  two_wheeler_rider: '#db2777',
  rider: '#db2777',
}

const EDITABLE_CLASSES = [
  { id: 0, name: 'pedestrian' },
  { id: 1, name: 'motorcycle' },
  { id: 2, name: 'bicycle' },
  { id: 3, name: 'auto_rickshaw' },
  { id: 4, name: 'car' },
  { id: 5, name: 'bus' },
  { id: 6, name: 'truck' },
  { id: 7, name: 'two_wheeler_rider' },
]

export function AnnotationInspectorModal({
  item,
  onClose,
}: {
  item: GalleryItem
  onClose: () => void
}) {
  const [layer, setLayer] = useState<'gt' | 'ft' | 'bs' | 'compare'>('compare')
  const [confThresh, setConfThresh] = useState(0.25)
  const [zoom, setZoom] = useState(1)
  const [editMode, setEditMode] = useState(false)
  const [drawClass, setDrawClass] = useState(EDITABLE_CLASSES[0])
  const [editableBoxes, setEditableBoxes] = useState<BBoxItem[]>(() => item.ground_truth.map((b) => ({ ...b })))
  const [reviewStatus, setReviewStatus] = useState(item.workflow_status)
  const [hiddenClasses, setHiddenClasses] = useState<Set<string>>(new Set())
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null)
  const [dragCurr, setDragCurr] = useState<{ x: number; y: number } | null>(null)
  const svgRef = useRef<SVGSVGElement | null>(null)

  const toggleClass = (c: string) => {
    setHiddenClasses((prev) => {
      const next = new Set(prev)
      if (next.has(c)) next.delete(c)
      else next.add(c)
      return next
    })
  }

  const getRelPoint = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect()
    if (!rect) return { x: 0, y: 0 }
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    }
  }

  const handleMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!editMode) return
    const pt = getRelPoint(e)
    setDragStart(pt)
    setDragCurr(pt)
  }

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!editMode || !dragStart) return
    setDragCurr(getRelPoint(e))
  }

  const handleMouseUp = () => {
    if (!editMode || !dragStart || !dragCurr) return
    const x = Math.min(dragStart.x, dragCurr.x)
    const y = Math.min(dragStart.y, dragCurr.y)
    const w = Math.abs(dragCurr.x - dragStart.x)
    const h = Math.abs(dragCurr.y - dragStart.y)
    if (w >= 0.015 && h >= 0.015) {
      setEditableBoxes((prev) => [
        ...prev,
        {
          class_id: drawClass.id,
          class_name: drawClass.name,
          x: Number(x.toFixed(4)),
          y: Number(y.toFixed(4)),
          w: Number(w.toFixed(4)),
          h: Number(h.toFixed(4)),
          confidence: 1.0,
          source: 'human_edited',
        },
      ])
    }
    setDragStart(null)
    setDragCurr(null)
  }

  const exportYolo = () => {
    const txt = editableBoxes
      .map((b) => {
        const cx = b.x + b.w / 2
        const cy = b.y + b.h / 2
        return `${Math.max(0, b.class_id)} ${cx.toFixed(6)} ${cy.toFixed(6)} ${b.w.toFixed(6)} ${b.h.toFixed(6)}`
      })
      .join('\n')
    const blob = new Blob([txt + '\n'], { type: 'text/plain' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${item.id}.txt`
    a.click()
  }

  const exportJson = () => {
    const payload = {
      id: item.id,
      dataset: item.dataset,
      split: item.split,
      review_status: reviewStatus,
      width: item.width,
      height: item.height,
      annotations: editableBoxes,
      note: 'Client-side human review export. Persist to Supabase after applying ML migration.',
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${item.id}_reviewed.json`
    a.click()
  }

  const ftVisible = item.predictions_finetuned.filter((b) => b.confidence >= confThresh && !hiddenClasses.has(b.class_name))
  const bsVisible = item.predictions_baseline.filter((b) => b.confidence >= confThresh && !hiddenClasses.has(b.class_name))
  const gtVisible = editableBoxes.filter((b) => !hiddenClasses.has(b.class_name))

  const boxesToRender: Array<{ box: BBoxItem; dashed?: boolean; badge: string }> = []
  if (layer === 'gt' || layer === 'compare') {
    gtVisible.forEach((b) => boxesToRender.push({ box: b, dashed: false, badge: 'GT' }))
  }
  if (layer === 'ft' || layer === 'compare') {
    ftVisible.forEach((b) => boxesToRender.push({ box: b, dashed: layer === 'compare', badge: `${b.confidence.toFixed(2)}` }))
  }
  if (layer === 'bs') {
    bsVisible.forEach((b) => boxesToRender.push({ box: b, dashed: true, badge: `COCO ${b.confidence.toFixed(2)}` }))
  }

  const allClassNames = Array.from(new Set([...editableBoxes, ...item.predictions_finetuned].map((b) => b.class_name))).sort()

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4" role="dialog" aria-modal="true">
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-slate-900">{item.id}</span>
              <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700">{item.dataset} · {item.split.toUpperCase()}</span>
              <span className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${reviewStatus === 'APPROVED' ? 'bg-emerald-100 text-emerald-800' : reviewStatus === 'QUARANTINED' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'}`}>
                {reviewStatus}
              </span>
            </div>
            <div className="text-[11px] text-slate-500">
              {item.width}×{item.height}px · License: {item.license} · Fine-tuned latency: {item.ft_latency_ms} ms
            </div>
          </div>
          <button onClick={onClose} aria-label="Close inspector" className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {([
              ['compare', 'GT + Fine-Tuned'],
              ['gt', `Ground Truth (${gtVisible.length})`],
              ['ft', `SURAKSHA YOLO (${ftVisible.length})`],
              ['bs', `COCO Baseline (${bsVisible.length})`],
            ] as const).map(([k, lbl]) => (
              <button
                key={k}
                onClick={() => setLayer(k)}
                className={`rounded-md border px-2.5 py-1 font-medium ${layer === k ? 'border-teal-700 bg-teal-700 text-white' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'}`}
              >
                <Eye className="mr-1 inline h-3 w-3" />
                {lbl}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-slate-600">
              Conf ≥ {confThresh.toFixed(2)}
              <input type="range" min={0.2} max={0.85} step={0.05} value={confThresh} onChange={(e) => setConfThresh(Number(e.target.value))} className="w-20" />
            </label>
            <button onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))} className="rounded border border-slate-300 bg-white p-1" title="Zoom out">
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="font-mono text-[11px]">{Math.round(zoom * 100)}%</span>
            <button onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))} className="rounded border border-slate-300 bg-white p-1" title="Zoom in">
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => { setEditMode((v) => !v); setLayer('gt') }}
              className={`rounded-md border px-2.5 py-1 font-semibold ${editMode ? 'border-blue-700 bg-blue-700 text-white' : 'border-slate-300 bg-white text-slate-700'}`}
            >
              <Pencil className="mr-1 inline h-3 w-3" />
              {editMode ? 'Drawing Box (Active)' : 'Edit Boxes'}
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="grid flex-1 gap-4 overflow-hidden p-4 lg:grid-cols-4">
          <div className="overflow-auto rounded-xl border border-slate-200 bg-slate-900 lg:col-span-3">
            <div style={{ width: `${zoom * 100}%`, position: 'relative' }} className="mx-auto">
              <img src={item.url} alt={item.id} className="block w-full select-none" draggable={false} />
              <svg
                ref={svgRef}
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                className={`absolute inset-0 h-full w-full ${editMode ? 'cursor-crosshair' : ''}`}
              >
                {boxesToRender.map(({ box, dashed, badge }, i) => {
                  const col = CLASS_COLOR[box.class_name] ?? '#ffffff'
                  return (
                    <g key={`${box.source}-${i}`}>
                      <rect
                        x={box.x * 100}
                        y={box.y * 100}
                        width={box.w * 100}
                        height={box.h * 100}
                        fill={col}
                        fillOpacity={dashed ? 0.08 : 0.05}
                        stroke={col}
                        strokeWidth={dashed ? 0.55 : 0.35}
                        strokeDasharray={dashed ? '1.2 0.8' : undefined}
                      />
                      <text
                        x={box.x * 100 + 0.3}
                        y={Math.max(2, box.y * 100 - 0.5)}
                        fill={col}
                        fontSize="2.2"
                        fontWeight="bold"
                        style={{ paintOrder: 'stroke', stroke: '#0f172a', strokeWidth: '0.45px' }}
                      >
                        {box.class_name} ({badge})
                      </text>
                    </g>
                  )
                })}
                {dragStart && dragCurr && (
                  <rect
                    x={Math.min(dragStart.x, dragCurr.x) * 100}
                    y={Math.min(dragStart.y, dragCurr.y) * 100}
                    width={Math.abs(dragCurr.x - dragStart.x) * 100}
                    height={Math.abs(dragCurr.y - dragStart.y) * 100}
                    fill="#38bdf8"
                    fillOpacity="0.2"
                    stroke="#38bdf8"
                    strokeWidth="0.6"
                  />
                )}
              </svg>
            </div>
          </div>

          {/* Right sidebar: classes, editor & export */}
          <div className="flex flex-col gap-3 overflow-y-auto text-xs">
            {item.quarantine_reason && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-[11px] text-red-900">
                <strong>Quarantine reason:</strong> {item.quarantine_reason}
              </div>
            )}

            <div>
              <div className="font-semibold text-slate-700">Workflow Review Status</div>
              <select
                value={reviewStatus}
                onChange={(e) => setReviewStatus(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="APPROVED">APPROVED</option>
                <option value="UNDER_REVIEW">UNDER_REVIEW</option>
                <option value="ANNOTATED">ANNOTATED</option>
                <option value="QUARANTINED">QUARANTINED</option>
              </select>
            </div>

            {editMode && (
              <div className="rounded-lg border border-blue-200 bg-blue-50 p-2.5">
                <div className="flex items-center gap-1 font-semibold text-blue-900">
                  <Plus className="h-3.5 w-3.5" /> Drag on image to add box
                </div>
                <select
                  value={drawClass.id}
                  onChange={(e) => setDrawClass(EDITABLE_CLASSES.find((c) => c.id === Number(e.target.value)) ?? EDITABLE_CLASSES[0])}
                  className="mt-1.5 w-full rounded border border-blue-300 bg-white px-2 py-1 text-xs"
                >
                  {EDITABLE_CLASSES.map((c) => (
                    <option key={c.id} value={c.id}>{c.id}: {c.name}</option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <div className="font-semibold text-slate-700">Class Visibility Filters</div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {allClassNames.map((cn) => {
                  const hidden = hiddenClasses.has(cn)
                  return (
                    <button
                      key={cn}
                      onClick={() => toggleClass(cn)}
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${hidden ? 'border-slate-200 bg-slate-100 text-slate-400 line-through' : 'border-slate-300 bg-white text-slate-800'}`}
                    >
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: CLASS_COLOR[cn] ?? '#64748b' }} />
                      {cn}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
              <div className="mb-1.5 font-semibold text-slate-700">Ground-Truth / Edited Boxes ({editableBoxes.length})</div>
              <div className="space-y-1 max-h-48 overflow-y-auto">
                {editableBoxes.slice(0, 40).map((b, idx) => (
                  <div key={idx} className="flex items-center justify-between rounded bg-slate-50 px-2 py-1 text-[11px]">
                    <span className="flex items-center gap-1.5 font-mono">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: CLASS_COLOR[b.class_name] ?? '#64748b' }} />
                      {b.class_name}
                    </span>
                    <button
                      onClick={() => setEditableBoxes((prev) => prev.filter((_, j) => j !== idx))}
                      className="text-slate-400 hover:text-red-600"
                      title="Delete box"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button onClick={exportYolo} className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-2.5 py-2 text-[11px] font-semibold text-white hover:bg-slate-800">
                <Download className="h-3.5 w-3.5" /> YOLO .txt
              </button>
              <button onClick={exportJson} className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-[11px] font-semibold text-slate-800 hover:bg-slate-50">
                <Download className="h-3.5 w-3.5" /> JSON
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
