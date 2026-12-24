export default function ModelsPage() {
  const models = [
    {
      name: 'RoadSafetyOrchestrator + 2D TTC/PET Risk Engine',
      version: '1.1.0-draft',
      status: 'VERIFIED (UNIT TESTS)',
      license: 'Project source',
      metrics: [
        ['Precision / Recall / F1', 'NOT YET EVALUATED'],
        ['False-alert rate (real footage)', 'NOT YET EVALUATED'],
        ['Missed-conflict rate', 'NOT YET EVALUATED'],
        ['Warning lead time (field)', 'NOT YET EVALUATED'],
        ['Offline SIMULATED unit suite', '21/21 planned (see docs/TEST_RESULTS.md)'],
      ],
    },
    {
      name: 'YOLO Object Detector (configurable classes)',
      version: 'NOT CONFIGURED',
      status: 'NOT CONFIGURED',
      license: 'Review ITD v1.2 (CC BY-NC 4.0) & Ultralytics (AGPL-3.0)',
      metrics: [
        ['mAP@50 (SURAKSHA-VRU test set)', 'NOT YET EVALUATED'],
        ['Pedestrian recall', 'NOT YET EVALUATED'],
        ['Two-wheeler recall', 'NOT YET EVALUATED'],
        ['Auto-rickshaw class', 'Config supported; trained weights pending'],
      ],
    },
    {
      name: 'ByteTrack Multi-Object Tracker',
      version: 'NOT CONFIGURED',
      status: 'NOT CONFIGURED',
      license: 'MIT (verify upstream before bundling)',
      metrics: [
        ['IDF1 / HOTA', 'NOT YET EVALUATED'],
        ['ID switches', 'NOT YET EVALUATED'],
        ['Trajectory ADE / FDE', 'NOT YET EVALUATED'],
      ],
    },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Model Monitoring &amp; Evaluation Status</h1>
        <p className="mt-1 text-sm text-slate-600">
          Metrics without held-out evaluation evidence strictly display <code className="font-mono text-xs">NOT YET EVALUATED</code>. Third-party benchmarks are never presented as SURAKSHA-VRU results.
        </p>
      </div>

      <div className="space-y-4">
        {models.map((m) => (
          <div key={m.name} className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">{m.name}</h2>
                <p className="text-xs text-slate-500">Version: <code className="font-mono">{m.version}</code> · License: {m.license}</p>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{m.status}</span>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
              {m.metrics.map(([k, v]) => (
                <div key={k} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  <div className="text-slate-500">{k}</div>
                  <div className="mt-0.5 font-mono font-semibold text-slate-800">{v}</div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
