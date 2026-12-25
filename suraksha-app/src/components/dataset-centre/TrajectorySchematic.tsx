'use client'

export function TrajectorySchematic() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Trajectory &amp; Conflict Prediction Model (Risk Engine Logic)</h3>
          <p className="text-xs text-slate-500">
            Visual explanation of SURAKSHA-VRU&apos;s 4-stage geometric conflict logic (<code className="font-mono text-[11px]">cv-engine/cv_engine/ttc_pet.py</code> &amp; <code className="font-mono text-[11px]">risk_engine.py</code>). Illustrative schematic — metric TTC requires calibrated homography.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-700">
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 border-2 border-blue-600 inline-block" /> Bounding box</span>
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-amber-500 inline-block" /> Crossing goal</span>
          <span className="inline-flex items-center gap-1"><span className="h-0.5 w-4 bg-slate-800 inline-block" /> Past trajectory</span>
          <span className="inline-flex items-center gap-1"><span className="h-0.5 w-4 border-b-2 border-dashed border-red-600 inline-block" /> Possible motion</span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: '(a) Unambiguous Tracking',
            note: 'Initial bounding boxes & persistent ByteTrack IDs.',
            svg: (
              <>
                <rect x="0" y="34" width="100" height="32" fill="#f1f5f9" />
                <line x1="0" y1="50" x2="100" y2="50" stroke="#94a3b8" strokeDasharray="3 3" strokeWidth="1" />
                <circle cx="28" cy="24" r="4" fill="#0ea5e9" />
                <rect x="20" y="42" width="16" height="10" rx="2" fill="#dc2626" />
                <circle cx="72" cy="74" r="3.5" fill="#16a34a" />
                <text x="48" y="25" fontSize="10" fill="#334155" fontWeight="bold">?</text>
              </>
            ),
          },
          {
            label: '(b) Goal & Path Forecast',
            note: 'Past history + constant-velocity forecast (0.5–3.0s).',
            svg: (
              <>
                <rect x="0" y="34" width="100" height="32" fill="#f1f5f9" />
                <rect x="44" y="34" width="18" height="32" fill="#fef3c7" stroke="#f59e0b" strokeDasharray="2 2" strokeWidth="0.8" />
                <line x1="12" y1="47" x2="36" y2="47" stroke="#0f172a" strokeWidth="1.5" />
                <line x1="36" y1="47" x2="72" y2="47" stroke="#dc2626" strokeDasharray="2.5 2" strokeWidth="1.5" />
                <rect x="28" y="42" width="14" height="10" rx="2" fill="#dc2626" />
                <line x1="53" y1="78" x2="53" y2="62" stroke="#0f172a" strokeWidth="1.5" />
                <line x1="53" y1="62" x2="53" y2="30" stroke="#dc2626" strokeDasharray="2.5 2" strokeWidth="1.5" />
                <circle cx="53" cy="64" r="3.5" fill="#16a34a" />
              </>
            ),
          },
          {
            label: '(c) Conflict Intersection',
            note: 'Exact 2D first-contact TTC & separation envelope check.',
            svg: (
              <>
                <rect x="0" y="34" width="100" height="32" fill="#f1f5f9" />
                <rect x="44" y="34" width="18" height="32" fill="#fee2e2" stroke="#dc2626" strokeWidth="1" />
                <line x1="14" y1="47" x2="70" y2="47" stroke="#dc2626" strokeDasharray="2 1.5" strokeWidth="1.5" />
                <rect x="34" y="42" width="14" height="10" rx="2" fill="#dc2626" />
                <line x1="53" y1="74" x2="53" y2="36" stroke="#16a34a" strokeDasharray="2 1.5" strokeWidth="1.5" />
                <circle cx="53" cy="54" r="3.5" fill="#16a34a" />
                <text x="50" y="49" fontSize="11" fill="#b91c1c" fontWeight="bold">×</text>
                <circle cx="53" cy="47" r="7" fill="none" stroke="#dc2626" strokeWidth="1" strokeDasharray="1.5 1.5" />
              </>
            ),
          },
          {
            label: '(d) Alert vs Safe Suppression',
            note: 'Triggers HIGH RISK only on closing path; suppresses parallel pass.',
            svg: (
              <>
                <rect x="0" y="34" width="100" height="32" fill="#f1f5f9" />
                <rect x="44" y="34" width="18" height="32" fill="#dcfce7" stroke="#16a34a" strokeWidth="0.9" />
                <line x1="14" y1="47" x2="66" y2="47" stroke="#0f172a" strokeWidth="1.5" />
                <rect x="50" y="42" width="14" height="10" rx="2" fill="#2563eb" />
                <line x1="20" y1="24" x2="76" y2="24" stroke="#16a34a" strokeDasharray="2 1.5" strokeWidth="1.4" />
                <circle cx="42" cy="24" r="3.5" fill="#16a34a" />
                <text x="78" y="27" fontSize="9" fill="#15803d" fontWeight="bold">OK</text>
              </>
            ),
          },
        ].map((p) => (
          <div key={p.label} className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
            <svg viewBox="0 0 100 88" className="h-28 w-full rounded-lg border border-slate-200 bg-white">
              {p.svg}
            </svg>
            <div className="mt-2 text-xs font-semibold text-slate-900">{p.label}</div>
            <div className="text-[11px] text-slate-500">{p.note}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
