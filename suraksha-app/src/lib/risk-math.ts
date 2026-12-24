/**
 * Transparent 2D TTC & heuristic risk calculator for the clearly-labeled
 * SIMULATED interactive sandbox (mirrors cv-engine/cv_engine/ttc_pet.py).
 */
export interface SandboxInputs {
  bikePosX: number
  bikePosY: number
  bikeSpeedMps: number
  pedPosX: number
  pedPosY: number
  pedSpeedMps: number
  calibrated: boolean
  confidence: number
}

export interface SandboxResult {
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'UNKNOWN'
  riskScore: number | null
  ttcSeconds: number | null
  currentDistanceM: number | null
  minProjectedDistanceM: number | null
  closingSpeedMps: number | null
  pathsConverge: boolean
  systemState: 'ACTIVE' | 'DEGRADED'
  summary: string
  evidence: string[]
  limitations: string[]
}

export function evaluateSandboxScenario(input: SandboxInputs): SandboxResult {
  const limitations = [
    'SIMULATED calculation for demonstration only — not a live camera measurement.',
    'Heuristic surrogate safety score; NOT a calibrated collision probability.',
    'Assumes short-term constant velocity; sudden turns or braking invalidate extrapolation.',
  ]

  if (input.confidence < 0.45) {
    return {
      riskLevel: 'UNKNOWN',
      riskScore: null,
      ttcSeconds: null,
      currentDistanceM: null,
      minProjectedDistanceM: null,
      closingSpeedMps: null,
      pathsConverge: false,
      systemState: 'DEGRADED',
      summary: 'Insufficient detection/tracking confidence; unsafe warning suppressed.',
      evidence: [],
      limitations: [...limitations, `Confidence ${input.confidence.toFixed(2)} is below threshold 0.45.`],
    }
  }

  if (!input.calibrated) {
    return {
      riskLevel: 'UNKNOWN',
      riskScore: null,
      ttcSeconds: null,
      currentDistanceM: null,
      minProjectedDistanceM: null,
      closingSpeedMps: null,
      pathsConverge: false,
      systemState: 'DEGRADED',
      summary: 'Camera view is uncalibrated; real-world TTC is unavailable in image space.',
      evidence: [],
      limitations: [...limitations, 'Ground-plane homography required before computing metric TTC.'],
    }
  }

  // Bike moves +x, pedestrian moves +y toward crossing
  const rx = input.pedPosX - input.bikePosX
  const ry = input.pedPosY - input.bikePosY
  const vx = 0 - input.bikeSpeedMps
  const vy = input.pedSpeedMps - 0

  const dist = Math.hypot(rx, ry)
  const combinedRadius = 0.95 + 0.45 + 0.5 // bike + ped + safety margin
  const relSpeedSq = vx * vx + vy * vy

  if (relSpeedSq < 1e-8) {
    return {
      riskLevel: 'LOW',
      riskScore: 10,
      ttcSeconds: null,
      currentDistanceM: Number(dist.toFixed(2)),
      minProjectedDistanceM: Number(dist.toFixed(2)),
      closingSpeedMps: 0,
      pathsConverge: false,
      systemState: 'ACTIVE',
      summary: 'Negligible relative motion; no imminent conflict.',
      evidence: ['Relative velocity is near zero.'],
      limitations,
    }
  }

  const dotRv = rx * vx + ry * vy
  const closingSpeed = -dotRv / Math.max(dist, 1e-9)

  if (closingSpeed < 0.3) {
    return {
      riskLevel: 'LOW',
      riskScore: 10,
      ttcSeconds: null,
      currentDistanceM: Number(dist.toFixed(2)),
      minProjectedDistanceM: Number(dist.toFixed(2)),
      closingSpeedMps: Number(closingSpeed.toFixed(2)),
      pathsConverge: false,
      systemState: 'ACTIVE',
      summary: 'Road users are diverging or closing too slowly to pose an imminent conflict.',
      evidence: [`Closing speed ${closingSpeed.toFixed(2)} m/s < minimum 0.30 m/s.`],
      limitations,
    }
  }

  const tCpa = -dotRv / relSpeedSq
  const dCpa = Math.hypot(rx + vx * tCpa, ry + vy * tCpa)

  if (tCpa <= 0 || tCpa > 6.0 || dCpa > combinedRadius) {
    return {
      riskLevel: 'LOW',
      riskScore: dCpa <= combinedRadius ? 20 : 10,
      ttcSeconds: null,
      currentDistanceM: Number(dist.toFixed(2)),
      minProjectedDistanceM: Number(dCpa.toFixed(2)),
      closingSpeedMps: Number(closingSpeed.toFixed(2)),
      pathsConverge: dCpa <= combinedRadius,
      systemState: 'ACTIVE',
      summary:
        dCpa > combinedRadius
          ? 'Projected paths clear each other — no false warning triggered by proximity alone.'
          : 'Closest approach lies outside the 6.0s warning horizon.',
      evidence: [
        `Min projected separation: ${dCpa.toFixed(2)} m (conflict envelope: ${combinedRadius.toFixed(2)} m).`,
        `Time to closest approach: ${tCpa.toFixed(2)} s.`,
      ],
      limitations,
    }
  }

  let tContact = 0
  if (dist > combinedRadius) {
    const disc = dotRv * dotRv - relSpeedSq * (dist * dist - combinedRadius * combinedRadius)
    tContact = Math.max(0, (-dotRv - Math.sqrt(Math.max(0, disc))) / relSpeedSq)
  }

  let riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' = 'LOW'
  let riskScore = 25
  if (tContact <= 2.0) {
    riskLevel = 'HIGH'
    riskScore = Math.min(100, 75 + (1 - tContact / 2.0) * 25)
  } else if (tContact <= 4.0) {
    riskLevel = 'MEDIUM'
    riskScore = 40 + (1 - (tContact - 2.0) / 2.0) * 34
  }

  return {
    riskLevel,
    riskScore: Number(riskScore.toFixed(1)),
    ttcSeconds: Number(tContact.toFixed(2)),
    currentDistanceM: Number(dist.toFixed(2)),
    minProjectedDistanceM: Number(dCpa.toFixed(2)),
    closingSpeedMps: Number(closingSpeed.toFixed(2)),
    pathsConverge: true,
    systemState: 'ACTIVE',
    summary:
      riskLevel === 'HIGH'
        ? 'High-risk converging interaction between two-wheeler and pedestrian.'
        : riskLevel === 'MEDIUM'
          ? 'Developing conflict; caution indicator advised.'
          : 'Low-risk converging interaction beyond warning threshold.',
    evidence: [
      `Estimated TTC to conflict envelope: ${tContact.toFixed(2)} s.`,
      `Min projected separation: ${dCpa.toFixed(2)} m (envelope: ${combinedRadius.toFixed(2)} m).`,
      `Closing speed: ${closingSpeed.toFixed(2)} m/s.`,
    ],
    limitations,
  }
}

/** Escape CSV cells against spreadsheet formula injection (=, +, -, @). */
export function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value)
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str
  return `"${neutralized.replace(/"/g, '""')}"`
}
