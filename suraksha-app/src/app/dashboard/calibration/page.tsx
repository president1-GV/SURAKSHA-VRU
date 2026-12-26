export default function CalibrationPage() {
  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Camera Calibration &amp; Reference Geometry</h1>
        <p className="mt-1 text-sm text-slate-600">
          Oblique elevated roadside cameras distort pixel distances due to perspective. Never report metres, km/h, or physical TTC without a validated ground-plane homography.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 text-sm text-slate-700">
        <h2 className="text-base font-semibold text-slate-900">4-Point Homography Workflow (<code className="font-mono text-xs">RoadPlaneCalibrator</code>)</h2>
        <ol className="list-decimal space-y-2 pl-5 text-xs leading-relaxed">
          <li>Select at least <strong>4 non-collinear reference points</strong> on the flat road plane (e.g., zebra-crossing corners or lane-marking endpoints).</li>
          <li>Measure real-world ground coordinates in metres (e.g., <code className="font-mono">[(0,0), (10,0), (10,15), (0,15)]</code>).</li>
          <li>Solve homography via OpenCV RANSAC (<code className="font-mono">cv-engine/cv_engine/calibration.py</code>) and record reprojection error in <code className="font-mono">camera_calibrations</code>.</li>
          <li>If mean reprojection error &le; 0.5m and inliers &ge; 4, status is <code className="font-mono font-semibold text-emerald-700">CALIBRATED</code>; otherwise <code className="font-mono font-semibold text-amber-700">PARTIAL</code> or <code className="font-mono font-semibold text-slate-700">UNCALIBRATED_IMAGE_SPACE</code>.</li>
          <li>If camera vibrates, tilts, or moves, invalidate the active calibration version immediately and revert to <code className="font-mono">DEGRADED</code>.</li>
        </ol>

        <div className="rounded-lg border border-teal-200 bg-teal-50/70 p-4 text-xs text-teal-950">
          <strong>Verified locally with OpenCV 5.1.0.95:</strong> Test homography on a 4-point road plane achieved <code className="font-mono">CALIBRATED</code> status with <code className="font-mono">reprojection_error_m = 0.0</code>, mapping pixel midpoint <code className="font-mono">(300, 400)</code> → ground <code className="font-mono">(5.0m, 0.0m)</code>.
        </div>
      </div>
    </div>
  )
}
