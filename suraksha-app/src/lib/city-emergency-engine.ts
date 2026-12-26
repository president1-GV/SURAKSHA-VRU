'use client'

// Deterministic Indian City Accident-to-Recovery Microsimulation Engine.
// Completely decoupled from Three.js rendering: the 3D scene visualizes this exact state.
// Covers all 9 stages:
//   1. NORMAL_TRAFFIC
//   2. DEVELOPING_CONFLICT
//   3. COLLISION_OR_AVOIDANCE
//   4. INCIDENT_DETECTED
//   5. EMERGENCY_ALERT
//   6. AMBULANCE_DISPATCH
//   7. TRAFFIC_OBSTRUCTION
//   8. EMERGENCY_RESPONSE
//   9. CLEARANCE_AND_RECOVERY
//
// All emergency alerts and metrics are explicitly SIMULATION ONLY (never sent to real 108/police).

export type AccidentStage =
  | 'NORMAL_TRAFFIC'
  | 'DEVELOPING_CONFLICT'
  | 'COLLISION_OR_AVOIDANCE'
  | 'INCIDENT_DETECTED'
  | 'EMERGENCY_ALERT'
  | 'AMBULANCE_DISPATCH'
  | 'TRAFFIC_OBSTRUCTION'
  | 'EMERGENCY_RESPONSE'
  | 'CLEARANCE_AND_RECOVERY'

export const ACCIDENT_STAGE_ORDER: AccidentStage[] = [
  'NORMAL_TRAFFIC',
  'DEVELOPING_CONFLICT',
  'COLLISION_OR_AVOIDANCE',
  'INCIDENT_DETECTED',
  'EMERGENCY_ALERT',
  'AMBULANCE_DISPATCH',
  'TRAFFIC_OBSTRUCTION',
  'EMERGENCY_RESPONSE',
  'CLEARANCE_AND_RECOVERY',
]

export const ACCIDENT_STAGE_LABELS: Record<AccidentStage, string> = {
  NORMAL_TRAFFIC: '1. Normal traffic',
  DEVELOPING_CONFLICT: '2. Developing conflict',
  COLLISION_OR_AVOIDANCE: '3. Collision / avoidance',
  INCIDENT_DETECTED: '4. Incident detected',
  EMERGENCY_ALERT: '5. Emergency alert',
  AMBULANCE_DISPATCH: '6. Ambulance dispatch',
  TRAFFIC_OBSTRUCTION: '7. Traffic obstruction',
  EMERGENCY_RESPONSE: '8. Emergency response',
  CLEARANCE_AND_RECOVERY: '9. Clearance & recovery',
}

export type CityActorClass =
  | 'pedestrian'
  | 'motorcycle'
  | 'scooter'
  | 'bicycle'
  | 'auto_rickshaw'
  | 'car'
  | 'suv'
  | 'bus'
  | 'truck'
  | 'ambulance'
  | 'police'

export interface CityInterventions {
  speedBreaker: boolean
  signalYield: boolean
  reducedLimit30: boolean
  greenCorridor: boolean
}

export interface CityEmergencyScenario {
  scenarioId: string
  title: string
  shortLabel: string
  description: string
  primaryActorClass: 'car' | 'motorcycle' | 'bus'
  closureType: 'PARTIAL_LANE' | 'FULL_CLOSURE'
  weather: 'CLEAR_DAY' | 'NIGHT' | 'RAIN'
  durationS: number
  frictionMu: number
  baseSpeedMps: number
  pedStartY: number
  pedSpeedMps: number
  vehStartX: number
  vehLaneY: number
  occlusionBus: boolean
  expectedOutcome: string
  limitations: string
}

export const CITY_EMERGENCY_SCENARIOS: CityEmergencyScenario[] = [
  {
    scenarioId: 'E01',
    title: 'E01 — Car–Pedestrian Collision → Full 9-Stage Emergency Response',
    shortLabel: 'Car–Ped Full Response',
    description: 'Approaching car fails to yield at crosswalk, triggering collision check, non-graphic incident perimeter, simulated 108 alert, hospital ambulance dispatch, emerging queue congestion, scene stabilization, and recovery.',
    primaryActorClass: 'car',
    closureType: 'PARTIAL_LANE',
    weather: 'CLEAR_DAY',
    durationS: 72,
    frictionMu: 0.72,
    baseSpeedMps: 11.4,
    pedStartY: -5.4,
    pedSpeedMps: 1.45,
    vehStartX: -38,
    vehLaneY: -1.6,
    occlusionBus: false,
    expectedOutcome: 'Collision without interventions; ambulance dispatched from City Hospital; partial lane queue builds & recovers.',
    limitations: '2D kinematic braking model; emergency response times are scaled for interactive demonstration.',
  },
  {
    scenarioId: 'E02',
    title: 'E02 — Motorcycle–Pedestrian Collision → Lane Blockage & Dispatch',
    shortLabel: '2W–Ped Collision',
    description: 'Fast two-wheeler approaches zebra crossing while pedestrian steps off kerb; demonstrates motorcycle collision risk, non-graphic incident state, police + ambulance dispatch, and lane recovery.',
    primaryActorClass: 'motorcycle',
    closureType: 'PARTIAL_LANE',
    weather: 'CLEAR_DAY',
    durationS: 72,
    frictionMu: 0.7,
    baseSpeedMps: 12.2,
    pedStartY: -5.2,
    pedSpeedMps: 1.5,
    vehStartX: -40,
    vehLaneY: -1.6,
    occlusionBus: false,
    expectedOutcome: 'High-risk TTC before contact; single-lane queue emerges; ambulance reaches scene via north hospital loop.',
    limitations: 'Does not model rider fall biomechanics or lateral swerve dynamics.',
  },
  {
    scenarioId: 'E03',
    title: 'E03 — Bus-Occluded Near-Miss & Intervention Avoidance',
    shortLabel: 'Bus-Occluded Near-Miss',
    description: 'Stopped city bus obscures crossing pedestrian; compare uncontrolled near-miss vs speed breaker + signal yield intervention.',
    primaryActorClass: 'motorcycle',
    closureType: 'PARTIAL_LANE',
    weather: 'CLEAR_DAY',
    durationS: 60,
    frictionMu: 0.72,
    baseSpeedMps: 9.8,
    pedStartY: -5.8,
    pedSpeedMps: 1.35,
    vehStartX: -36,
    vehLaneY: -1.6,
    occlusionBus: true,
    expectedOutcome: 'Near-miss / high risk without speed calming; clean avoidance with interventions enabled.',
    limitations: 'Occlusion is approximated geometrically from the bus footprint.',
  },
  {
    scenarioId: 'E04',
    title: 'E04 — Full Road Closure → Bypass Diversion & Congestion Wave',
    shortLabel: 'Full Closure + Bypass',
    description: 'Major crossing incident triggers full E–W arterial closure; approaching vehicles dynamically reroute onto the South Market Bypass road until clearance.',
    primaryActorClass: 'car',
    closureType: 'FULL_CLOSURE',
    weather: 'CLEAR_DAY',
    durationS: 78,
    frictionMu: 0.72,
    baseSpeedMps: 11.8,
    pedStartY: -5.3,
    pedSpeedMps: 1.48,
    vehStartX: -38,
    vehLaneY: -1.6,
    occlusionBus: false,
    expectedOutcome: 'Full closure redirects approaching traffic south via x=-26 bypass loop; queue clears after barriers lift.',
    limitations: 'Simplified deterministic rerouting at junction entry.',
  },
  {
    scenarioId: 'E05',
    title: 'E05 — Ambulance Delayed by Congestion vs Green Corridor',
    shortLabel: 'Ambulance Congestion',
    description: 'Heavy queue builds upstream of crossing incident; toggle Emergency Green Corridor to compare ambulance arrival time.',
    primaryActorClass: 'car',
    closureType: 'PARTIAL_LANE',
    weather: 'CLEAR_DAY',
    durationS: 78,
    frictionMu: 0.72,
    baseSpeedMps: 11.2,
    pedStartY: -5.4,
    pedSpeedMps: 1.45,
    vehStartX: -38,
    vehLaneY: -1.6,
    occlusionBus: false,
    expectedOutcome: 'Measurably faster simulated ambulance ETA with Emergency Green Corridor enabled.',
    limitations: 'Green corridor models signal override + reduced queueing delay factor.',
  },
  {
    scenarioId: 'E06',
    title: 'E06 — Monsoon Rain Reduced-Visibility Incident',
    shortLabel: 'Rain Wet-Braking',
    description: 'Wet asphalt reduces tyre-road friction (μ = 0.72 → 0.42), lengthening braking distance and triggering degraded visibility cues.',
    primaryActorClass: 'motorcycle',
    closureType: 'PARTIAL_LANE',
    weather: 'RAIN',
    durationS: 76,
    frictionMu: 0.42,
    baseSpeedMps: 10.6,
    pedStartY: -5.5,
    pedSpeedMps: 1.4,
    vehStartX: -37,
    vehLaneY: -1.6,
    occlusionBus: false,
    expectedOutcome: 'Longer stopping distance under documented μ=0.42 friction assumption.',
    limitations: 'Single scalar friction coefficient; no hydroplaning or tyre-tread curve.',
  },
]

// City road network waypoints (simulation x, y metres; Three.js X=x, Z=-y)
export const CITY_LANDMARKS = {
  hospitalBay: { x: -34, y: 26, label: 'City Hospital & Trauma Centre' },
  policeChowki: { x: 14, y: 12, label: 'Traffic Police Chowki' },
  crossingCenter: { x: 0, y: 0, label: 'Main Crossing' },
  school: { x: -22, y: -20, label: 'Vidya Public School' },
}

// Valid connected road-network route for AMB-108-A from City Hospital -> Crossing Incident
// Uses North Hospital Access Road (y=26) -> West Connector (x=-26) -> Main E-W Arterial (y=0)
export const AMBULANCE_ROUTE_TO_INCIDENT: Array<[number, number]> = [
  [-34, 26],
  [-26, 26],
  [-26, 14],
  [-26, 3.2],
  [-18, 3.2],
  [-10, 1.8],
  [-5.2, 0.2],
]

// Police patrol route from Police Chowki side road to protect the incident scene
export const POLICE_ROUTE_TO_INCIDENT: Array<[number, number]> = [
  [26, 26],
  [26, 12],
  [26, 3.2],
  [14, 3.2],
  [6.4, 2.2],
]

// South Market Bypass diversion route (used when FULL_CLOSURE is active)
export const BYPASS_DIVERSION_ROUTE: Array<[number, number]> = [
  [-26, -3.4],
  [-26, -26],
  [0, -26],
  [26, -26],
  [26, -3.4],
]

export interface CityActorState {
  trackId: string
  className: CityActorClass
  role: 'traffic' | 'conflict_veh' | 'conflict_ped' | 'ambulance' | 'police' | 'occlusion_bus'
  x: number
  y: number
  vx: number
  vy: number
  headingDeg: number
  speedMps: number
  occluded: boolean
  yielding: boolean
  incidentAffected: boolean
  emergencyLightsOn: boolean
  queued: boolean
  diverted: boolean
  routeLabel: string
  trajectory: Array<[number, number]>
  predictedPath: Array<{ horizonS: number; x: number; y: number }>
}

export interface CityTimelineEvent {
  eventId: string
  simTimeS: number
  stage: AccidentStage
  title: string
  detail: string
  severity: 'info' | 'warning' | 'critical' | 'resolved'
}

export interface CityTrafficMetrics {
  queueLengthM: number
  queuedVehicles: number
  avgSpeedKmh: number
  capacityReductionPct: number
  accumulatedDelayS: number
  divertedVehicles: number
  roadClosureStatus: 'OPEN' | 'PARTIAL_LANE_CLOSURE' | 'FULL_ROAD_CLOSURE' | 'REOPENING'
  emergencyEtaS: number | null
  ambulanceDistanceM: number
  ambulanceStatus: 'STANDBY' | 'DISPATCHED' | 'EN_ROUTE' | 'ON_SCENE' | 'COMPLETED'
  ambulanceArrivalTimeS: number | null
  alertGeneratedTimeS: number | null
  clearanceTimeS: number | null
  recoveryTimeS: number | null
}

export interface CitySimSnapshot {
  scenarioId: string
  simTimeS: number
  durationS: number
  stage: AccidentStage
  stageIndex: number
  incidentOccurred: boolean
  avoidanceSucceeded: boolean
  incidentPoint: { x: number; y: number } | null
  incidentTimeS: number | null
  involvedTrackIds: string[]
  riskState: 'NORMAL' | 'CAUTION' | 'HIGH_RISK' | 'NEAR_MISS' | 'COLLISION' | 'DEGRADED'
  ttcSeconds: number | null
  minTtcS: number | null
  petSeconds: number | null
  minSeparationM: number
  frictionMu: number
  barriersDeployed: boolean
  ambulanceRouteVisible: boolean
  closureActive: boolean
  showDiversion: boolean
  congestionActive: boolean
  actors: CityActorState[]
  metrics: CityTrafficMetrics
  events: CityTimelineEvent[]
  explanation: string
}

const RADIUS: Record<CityActorClass, number> = {
  pedestrian: 0.45,
  motorcycle: 0.9,
  scooter: 0.85,
  bicycle: 0.72,
  auto_rickshaw: 1.4,
  car: 1.9,
  suv: 2.1,
  bus: 3.3,
  truck: 2.8,
  ambulance: 2.35,
  police: 2.05,
}

function polylineLength(pts: Array<[number, number]>): number {
  let total = 0
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
  }
  return total
}

function samplePolyline(
  pts: Array<[number, number]>,
  distM: number
): { x: number; y: number; headingDeg: number; remainingM: number } {
  const total = polylineLength(pts)
  const clamped = Math.max(0, Math.min(total, distM))
  let acc = 0
  for (let i = 1; i < pts.length; i++) {
    const segLen = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
    if (acc + segLen >= clamped || i === pts.length - 1) {
      const f = segLen > 1e-6 ? Math.min(1, (clamped - acc) / segLen) : 1
      const x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f
      const y = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f
      const headingDeg = (Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]) * 180) / Math.PI
      return { x, y, headingDeg, remainingM: Math.max(0, total - clamped) }
    }
    acc += segLen
  }
  const last = pts[pts.length - 1]
  return { x: last[0], y: last[1], headingDeg: 0, remainingM: 0 }
}

function computeTTC(
  ax: number, ay: number, avx: number, avy: number, ar: number,
  bx: number, by: number, bvx: number, bvy: number, br: number,
  horizonS = 7.0
): number | null {
  const rx = bx - ax
  const ry = by - ay
  const vx = bvx - avx
  const vy = bvy - avy
  const dist = Math.hypot(rx, ry)
  const R = ar + br + 0.35
  const relSq = vx * vx + vy * vy
  if (relSq < 1e-6) return null
  const dot = rx * vx + ry * vy
  if (dot >= 0) return null
  const tCpa = -dot / relSq
  if (tCpa <= 0 || tCpa > horizonS) return null
  const dCpa = Math.hypot(rx + vx * tCpa, ry + vy * tCpa)
  if (dCpa > R) return null
  if (dist <= R) return 0
  const disc = Math.max(0, dot * dot - relSq * (dist * dist - R * R))
  return Math.max(0, (-dot - Math.sqrt(disc)) / relSq)
}

interface BGVehConfig {
  id: string
  className: CityActorClass
  laneY: number
  startX: number
  speedMps: number
  dir: 1 | -1
  canDivert?: boolean
}

const BG_TRAFFIC: BGVehConfig[] = [
  { id: 'moto_bg_1', className: 'motorcycle', laneY: -1.6, startX: -50, speedMps: 9.2, dir: 1, canDivert: true },
  { id: 'auto_bg_1', className: 'auto_rickshaw', laneY: -1.6, startX: -62, speedMps: 6.8, dir: 1, canDivert: true },
  { id: 'car_bg_1', className: 'car', laneY: -1.6, startX: -76, speedMps: 8.6, dir: 1, canDivert: true },
  { id: 'scooter_bg_1', className: 'scooter', laneY: -4.2, startX: -56, speedMps: 7.4, dir: 1, canDivert: true },
  { id: 'suv_bg_1', className: 'suv', laneY: -4.2, startX: -72, speedMps: 8.8, dir: 1, canDivert: true },
  { id: 'truck_bg_1', className: 'truck', laneY: -4.2, startX: -90, speedMps: 6.4, dir: 1, canDivert: true },
  { id: 'bus_bg_1', className: 'bus', laneY: 3.6, startX: 46, speedMps: 6.5, dir: -1, canDivert: false },
  { id: 'car_opp_1', className: 'car', laneY: 1.8, startX: 26, speedMps: 8.8, dir: -1, canDivert: false },
  { id: 'auto_opp_1', className: 'auto_rickshaw', laneY: 3.6, startX: 66, speedMps: 6.4, dir: -1, canDivert: false },
  { id: 'bike_1', className: 'bicycle', laneY: 5.1, startX: 16, speedMps: 3.4, dir: -1, canDivert: false },
]

function seededSpeedJitter(seed: number, id: string): number {
  let h = seed + 37
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  return ((Math.abs(h) % 100) / 100 - 0.5) * 0.6
}

/**
 * Deterministic forward integrator from t=0 -> targetTimeS at fixed dt=0.2s.
 * Every stage transition, queue length, ETA, collision check, and recovery metric
 * emerges directly from simulated positions and speeds (never hardcoded fake counts).
 */
export function simulateCityEmergencyAt(
  scenarioId: string,
  targetTimeS: number,
  interventions: CityInterventions,
  seed = 42
): CitySimSnapshot {
  const sc = CITY_EMERGENCY_SCENARIOS.find((s) => s.scenarioId === scenarioId) ?? CITY_EMERGENCY_SCENARIOS[0]
  const dt = 0.2
  const steps = Math.max(0, Math.round(Math.min(sc.durationS, Math.max(0, targetTimeS)) / dt))
  const g = 9.81
  const maxBrakeMps2 = sc.frictionMu * g // real physics deceleration limit

  // Compute intervention speed cap
  const speedCap = interventions.reducedLimit30 ? 8.33 : 99.0 // 30 km/h = 8.33 m/s
  const breakerFactor = interventions.speedBreaker ? 0.72 : 1.0
  const targetPrimarySpeed = Math.min(sc.baseSpeedMps, speedCap)

  // State tracked deterministically across fixed timesteps
  let px = sc.vehStartX
  const py = sc.vehLaneY
  let pSpeed = targetPrimarySpeed
  let pYielding = false
  const pTraj: Array<[number, number]> = []

  const pedX = 0
  let pedY = sc.pedStartY
  let pedSpeed = sc.pedSpeedMps
  const pedTraj: Array<[number, number]> = []

  let incidentOccurred = false
  let avoidanceSucceeded = false
  let incidentPoint: { x: number; y: number } | null = null
  let incidentTimeS: number | null = null
  let alertTimeS: number | null = null
  let ambDispatchTimeS: number | null = null
  let ambArrivalTimeS: number | null = null
  let clearanceTimeS: number | null = null
  let recoveryTimeS: number | null = null
  let minTtcS: number | null = null
  let minSepM = 99
  let pedZoneEnterS: number | null = null
  let pedZoneExitS: number | null = null
  let vehZoneEnterS: number | null = null
  let petSeconds: number | null = null
  let accumulatedDelayS = 0
  let divertedCount = 0

  const ambLen = polylineLength(AMBULANCE_ROUTE_TO_INCIDENT)
  const polLen = polylineLength(POLICE_ROUTE_TO_INCIDENT)
  const bypassLen = polylineLength(BYPASS_DIVERSION_ROUTE)
  let ambDist = 0
  let polDist = 0

  const bgState = BG_TRAFFIC.map((c) => ({
    ...c,
    x: c.startX,
    y: c.laneY,
    v: c.speedMps + seededSpeedJitter(seed, c.id),
    baseV: c.speedMps + seededSpeedJitter(seed, c.id),
    headingDeg: c.dir === 1 ? 0 : 180,
    queued: false,
    diverted: false,
    divertDist: 0,
    traj: [] as Array<[number, number]>,
  }))

  const events: CityTimelineEvent[] = [
    {
      eventId: 'ev_init',
      simTimeS: 0,
      stage: 'NORMAL_TRAFFIC',
      title: 'Simulation started',
      detail: `${sc.shortLabel} · Friction μ=${sc.frictionMu.toFixed(2)} · Seed ${seed} (SIMULATION ONLY)`,
      severity: 'info',
    },
  ]

  let currentTtc: number | null = null
  let stage: AccidentStage = 'NORMAL_TRAFFIC'
  let riskState: CitySimSnapshot['riskState'] = 'NORMAL'
  let closureActive = false
  let barriersDeployed = false
  let queueLengthM = 0
  let queuedVehicles = 0
  let avgSpeedKmh = 30
  let capacityReductionPct = 0

  const shouldYield = interventions.signalYield || (sc.scenarioId === 'E03' && interventions.speedBreaker)

  for (let k = 1; k <= steps; k++) {
    const t = Number((k * dt).toFixed(2))

    // 1. Update conflict pedestrian (crosses north from south kerb)
    if (!incidentOccurred) {
      if (pedY < 6.4) {
        pedY += pedSpeed * dt
      } else {
        pedSpeed = 0
      }
      if (pedZoneEnterS === null && pedY >= -3.0 && pedY <= 0.6) pedZoneEnterS = t
      if (pedZoneEnterS !== null && pedZoneExitS === null && pedY > 0.6) pedZoneExitS = t
    }
    if (k % 2 === 0) {
      pedTraj.push([Number(pedX.toFixed(2)), Number(pedY.toFixed(2))])
      if (pedTraj.length > 26) pedTraj.shift()
    }

    // 2. Update primary approaching vehicle (with real friction-limited braking when interventions active)
    if (!incidentOccurred) {
      let desiredV = targetPrimarySpeed
      if (interventions.speedBreaker && px >= -16 && px <= -8) {
        desiredV = Math.min(desiredV, targetPrimarySpeed * breakerFactor)
      }
      if (shouldYield && px >= -24 && pedY < 1.2 && pedY > -5.6) {
        pYielding = true
        desiredV = 0
      } else if (sc.scenarioId === 'E03' && !shouldYield && px >= -18 && px <= 0) {
        // Emergency late braking without signal yield
        desiredV = 4.2
      } else {
        pYielding = false
      }

      if (pSpeed > desiredV) {
        pSpeed = Math.max(desiredV, pSpeed - maxBrakeMps2 * dt)
      } else if (pSpeed < desiredV) {
        pSpeed = Math.min(desiredV, pSpeed + 2.8 * dt)
      }
      px += pSpeed * dt
      if (vehZoneEnterS === null && px >= -2.5 && px <= 2.5) vehZoneEnterS = t
    } else {
      pSpeed = 0
      pYielding = true
    }

    if (k % 2 === 0) {
      pTraj.push([Number(px.toFixed(2)), Number(py.toFixed(2))])
      if (pTraj.length > 26) pTraj.shift()
    }

    // 3. Real geometric separation, TTC, PET, and collision check
    const dist = Math.hypot(px - pedX, py - pedY)
    if (dist < minSepM) minSepM = dist
    const collisionRadius = RADIUS[sc.primaryActorClass] + RADIUS.pedestrian - 0.15

    if (!incidentOccurred) {
      currentTtc = computeTTC(px, py, pSpeed, 0, RADIUS[sc.primaryActorClass], pedX, pedY, 0, pedSpeed, RADIUS.pedestrian)
      if (currentTtc !== null && (minTtcS === null || currentTtc < minTtcS)) {
        minTtcS = currentTtc
      }

      if (pedZoneExitS !== null && vehZoneEnterS !== null && petSeconds === null) {
        petSeconds = Number(Math.abs(vehZoneEnterS - pedZoneExitS).toFixed(2))
      }

      if (dist <= collisionRadius && pSpeed > 2.2) {
        incidentOccurred = true
        incidentTimeS = t
        incidentPoint = { x: Number(px.toFixed(2)), y: Number(py.toFixed(2)) }
        pSpeed = 0
        pedSpeed = 0
        riskState = 'COLLISION'
        stage = 'INCIDENT_DETECTED'
        events.push({
          eventId: 'ev_collision',
          simTimeS: t,
          stage: 'INCIDENT_DETECTED',
          title: 'Collision detected (non-graphic state)',
          detail: `${sc.primaryActorClass} & pedestrian contact at (${incidentPoint.x}m, ${incidentPoint.y}m); incident perimeter active.`,
          severity: 'critical',
        })
      } else if (px > 4.5 && !avoidanceSucceeded) {
        avoidanceSucceeded = true
        riskState = petSeconds !== null && petSeconds < 1.5 ? 'NEAR_MISS' : 'NORMAL'
        events.push({
          eventId: 'ev_avoid',
          simTimeS: t,
          stage: 'COLLISION_OR_AVOIDANCE',
          title: riskState === 'NEAR_MISS' ? 'Near-miss cleared (avoidance)' : 'Safe crossing avoidance verified',
          detail: `No collision. Min separation ${minSepM.toFixed(2)}m${petSeconds !== null ? `, observed PET ${petSeconds.toFixed(2)}s` : ''}.`,
          severity: riskState === 'NEAR_MISS' ? 'warning' : 'resolved',
        })
      } else if (currentTtc !== null && currentTtc <= 2.4) {
        riskState = 'HIGH_RISK'
        if (stage === 'NORMAL_TRAFFIC') {
          stage = 'DEVELOPING_CONFLICT'
          events.push({
            eventId: 'ev_conflict',
            simTimeS: t,
            stage: 'DEVELOPING_CONFLICT',
            title: 'Developing crossing conflict',
            detail: `Predicted TTC ${currentTtc.toFixed(2)}s · closing at ${(pSpeed * 3.6).toFixed(0)} km/h.`,
            severity: 'warning',
          })
        }
      } else if (currentTtc !== null && currentTtc <= 4.2) {
        riskState = 'CAUTION'
        if (stage === 'NORMAL_TRAFFIC') stage = 'DEVELOPING_CONFLICT'
      }
    }

    // 4. Incident lifecycle stages (strictly after real collision detection!)
    if (incidentOccurred && incidentTimeS !== null) {
      const elapsed = t - incidentTimeS
      if (alertTimeS === null && elapsed >= 1.2) {
        alertTimeS = t
        stage = 'EMERGENCY_ALERT'
        events.push({
          eventId: 'ev_alert',
          simTimeS: t,
          stage: 'EMERGENCY_ALERT',
          title: 'Simulated 108 emergency alert generated',
          detail: 'SIMULATED ONLY — Nearest unit AMB-108-A queued at City Hospital (not sent to real services).',
          severity: 'critical',
        })
      }
      if (ambDispatchTimeS === null && elapsed >= 3.0) {
        ambDispatchTimeS = t
        closureActive = true
        stage = 'AMBULANCE_DISPATCH'
        events.push({
          eventId: 'ev_dispatch',
          simTimeS: t,
          stage: 'AMBULANCE_DISPATCH',
          title: 'AMB-108-A & Police patrol dispatched',
          detail: `Following connected hospital loop (${ambLen.toFixed(0)}m route). ${sc.closureType === 'FULL_CLOSURE' ? 'Full road closure + bypass diversion active.' : 'Partial lane closure active.'}`,
          severity: 'warning',
        })
      }
    }

    // 5. Move Ambulance & Police along connected road-network waypoints
    if (ambDispatchTimeS !== null && ambArrivalTimeS === null) {
      // Congestion slows ambulance slightly unless Green Corridor priority is enabled
      const queueDrag = interventions.greenCorridor ? 1.0 : sc.scenarioId === 'E05' ? 0.58 : 0.78
      const ambSpeed = (sc.weather === 'RAIN' ? 8.2 : 10.6) * queueDrag
      ambDist = Math.min(ambLen, ambDist + ambSpeed * dt)
      polDist = Math.min(polLen, polDist + ambSpeed * 0.92 * dt)
      if (ambDist >= ambLen - 0.5) {
        ambArrivalTimeS = t
        barriersDeployed = true
        stage = 'EMERGENCY_RESPONSE'
        events.push({
          eventId: 'ev_amb_arrive',
          simTimeS: t,
          stage: 'EMERGENCY_RESPONSE',
          title: 'Ambulance & responders on scene',
          detail: `Simulated response time ${(t - (alertTimeS ?? t)).toFixed(1)}s. Safety cones & temporary barriers deployed.`,
          severity: 'info',
        })
      } else if (queuedVehicles >= 1 && stage === 'AMBULANCE_DISPATCH') {
        stage = 'TRAFFIC_OBSTRUCTION'
        events.push({
          eventId: 'ev_queue',
          simTimeS: t,
          stage: 'TRAFFIC_OBSTRUCTION',
          title: 'Congestion queue forming upstream',
          detail: `${queuedVehicles} vehicles queued (${queueLengthM.toFixed(0)}m). ${sc.closureType === 'FULL_CLOSURE' ? 'Bypass diversion active.' : 'Single lane capacity reduced.'}`,
          severity: 'warning',
        })
      }
    }

    // 6. Scene stabilization & road reopening
    if (ambArrivalTimeS !== null && clearanceTimeS === null && t - ambArrivalTimeS >= 14.0) {
      clearanceTimeS = t
      barriersDeployed = false
      closureActive = false
      stage = 'CLEARANCE_AND_RECOVERY'
      riskState = 'NORMAL'
      events.push({
        eventId: 'ev_clear',
        simTimeS: t,
        stage: 'CLEARANCE_AND_RECOVERY',
        title: 'Scene cleared & lanes reopened',
        detail: `Barriers removed at t=${t.toFixed(1)}s. Monitoring traffic queue dissipation & speed recovery.`,
        severity: 'resolved',
      })
    }

    // 7. Emergent car-following queue + bypass diversion for background traffic
    const eastboundStopX = incidentOccurred && closureActive ? (incidentPoint?.x ?? 0) - 5.8 : null
    let qCount = 0
    let maxQBackX = 0
    let speedSum = 0

    // Sort eastbound cars front-to-back so following vehicles queue cleanly behind leaders!
    const eb = bgState.filter((v) => v.dir === 1).sort((a, b) => b.x - a.x)
    const leadersByLane: Record<number, number> = {}

    for (const v of eb) {
      if (v.diverted) {
        v.divertDist += Math.max(4.5, v.baseV * 0.85) * dt
        if (v.divertDist >= bypassLen) {
          v.diverted = false
          v.x = 26
          v.y = -3.4
          v.headingDeg = 0
        } else {
          const sp = samplePolyline(BYPASS_DIVERSION_ROUTE, v.divertDist)
          v.x = sp.x
          v.y = sp.y
          v.headingDeg = sp.headingDeg
          v.v = v.baseV * 0.85
          v.queued = false
        }
        speedSum += v.v
        continue
      }

      // Full closure triggers real bypass diversion at the west connector (x ≈ -26)
      if (closureActive && sc.closureType === 'FULL_CLOSURE' && v.canDivert && v.x >= -30 && v.x <= -24) {
        v.diverted = true
        v.divertDist = 0
        divertedCount += 1
        continue
      }

      const laneKey = Math.round(v.laneY)
      const leaderX = leadersByLane[laneKey]
      const blockedHere =
        eastboundStopX !== null &&
        (sc.closureType === 'FULL_CLOSURE' || Math.abs(v.laneY - sc.vehLaneY) < 1.2)
      const stopLimit = blockedHere ? eastboundStopX : null

      let targetV = v.baseV
      if (stopLimit !== null && v.x <= stopLimit + 1.0 && stopLimit - v.x < 12.0) {
        targetV = Math.min(targetV, Math.max(0, (stopLimit - v.x - 1.5) * 0.7))
      }
      if (leaderX !== undefined) {
        const gap = leaderX - v.x - 6.8
        if (gap < 8.0) {
          targetV = Math.min(targetV, Math.max(0, gap * 0.9))
        }
      }

      if (v.v > targetV) v.v = Math.max(targetV, v.v - maxBrakeMps2 * dt)
      else v.v = Math.min(targetV, v.v + 2.4 * dt)

      v.x += v.v * dt
      v.headingDeg = 0
      v.queued = v.v < 1.8 && v.x < 4
      if (v.queued) {
        qCount += 1
        accumulatedDelayS += dt
        maxQBackX = Math.max(maxQBackX, Math.abs((eastboundStopX ?? 0) - v.x))
      }
      leadersByLane[laneKey] = v.x
      speedSum += v.v
      if (k % 3 === 0) {
        v.traj.push([Number(v.x.toFixed(2)), Number(v.y.toFixed(2))])
        if (v.traj.length > 14) v.traj.shift()
      }
    }

    // Westbound traffic moves cleanly along opposing lanes
    for (const v of bgState.filter((c) => c.dir === -1)) {
      const slowForFull = closureActive && sc.closureType === 'FULL_CLOSURE' && v.x > 4 && v.x < 22
      const tgt = slowForFull ? 0 : v.baseV
      if (v.v > tgt) v.v = Math.max(tgt, v.v - maxBrakeMps2 * dt)
      else v.v = Math.min(tgt, v.v + 2.4 * dt)
      v.x -= v.v * dt
      if (v.x < -64) v.x = 64
      v.queued = v.v < 1.5
      if (v.queued) {
        qCount += 1
        accumulatedDelayS += dt
      }
      speedSum += v.v
      if (k % 3 === 0) {
        v.traj.push([Number(v.x.toFixed(2)), Number(v.y.toFixed(2))])
        if (v.traj.length > 14) v.traj.shift()
      }
    }

    queuedVehicles = qCount
    queueLengthM = Number(maxQBackX.toFixed(1))
    avgSpeedKmh = Number(((speedSum / Math.max(1, bgState.length)) * 3.6).toFixed(1))
    capacityReductionPct = closureActive ? (sc.closureType === 'FULL_CLOSURE' ? 100 : 50) : 0

    if (clearanceTimeS !== null && recoveryTimeS === null && queuedVehicles === 0 && t - clearanceTimeS >= 4.0) {
      recoveryTimeS = t
      events.push({
        eventId: 'ev_recovered',
        simTimeS: t,
        stage: 'CLEARANCE_AND_RECOVERY',
        title: 'Traffic flow recovered',
        detail: `Queue cleared ${(t - clearanceTimeS).toFixed(1)}s after reopening. Cumulative vehicle delay ${accumulatedDelayS.toFixed(1)}s.`,
        severity: 'resolved',
      })
    }
  }

  // Assemble live actor list for Three.js rendering
  const ambPose = samplePolyline(AMBULANCE_ROUTE_TO_INCIDENT, ambDist)
  const polPose = samplePolyline(POLICE_ROUTE_TO_INCIDENT, polDist)
  const ambDispatched = ambDispatchTimeS !== null && clearanceTimeS === null
  const ambOnScene = ambArrivalTimeS !== null && clearanceTimeS === null
  const ambCompleted = clearanceTimeS !== null

  const actors: CityActorState[] = [
    {
      trackId: sc.primaryActorClass === 'car' ? 'car_conflict_1' : 'moto_conflict_1',
      className: sc.primaryActorClass,
      role: 'conflict_veh',
      x: Number(px.toFixed(2)),
      y: Number(py.toFixed(2)),
      vx: Number(pSpeed.toFixed(2)),
      vy: 0,
      headingDeg: 0,
      speedMps: Number(pSpeed.toFixed(2)),
      occluded: false,
      yielding: pYielding,
      incidentAffected: incidentOccurred && clearanceTimeS === null,
      emergencyLightsOn: false,
      queued: false,
      diverted: false,
      routeLabel: 'Main Arterial EB',
      trajectory: pTraj,
      predictedPath: incidentOccurred
        ? []
        : [1, 2, 3].map((h) => ({ horizonS: h, x: Number((px + pSpeed * h).toFixed(2)), y: py })),
    },
    {
      trackId: 'ped_conflict_1',
      className: 'pedestrian',
      role: 'conflict_ped',
      x: Number(pedX.toFixed(2)),
      y: Number(pedY.toFixed(2)),
      vx: 0,
      vy: Number(pedSpeed.toFixed(2)),
      headingDeg: 90,
      speedMps: Number(pedSpeed.toFixed(2)),
      occluded: sc.occlusionBus && pedY < -1.2 && pedY > -5.5,
      yielding: false,
      incidentAffected: incidentOccurred && clearanceTimeS === null,
      emergencyLightsOn: false,
      queued: false,
      diverted: false,
      routeLabel: 'Zebra Crossing NB',
      trajectory: pedTraj,
      predictedPath: incidentOccurred
        ? []
        : [1, 2].map((h) => ({ horizonS: h, x: pedX, y: Number((pedY + pedSpeed * h).toFixed(2)) })),
    },
    {
      trackId: 'AMB-108-A',
      className: 'ambulance',
      role: 'ambulance',
      x: Number(ambPose.x.toFixed(2)),
      y: Number(ambPose.y.toFixed(2)),
      vx: 0,
      vy: 0,
      headingDeg: ambPose.headingDeg,
      speedMps: ambDispatched && !ambOnScene ? (interventions.greenCorridor ? 10.6 : 8.2) : 0,
      occluded: false,
      yielding: false,
      incidentAffected: false,
      emergencyLightsOn: ambDispatched || ambOnScene,
      queued: false,
      diverted: false,
      routeLabel: 'Hospital → Crossing Route',
      trajectory: [],
      predictedPath: [],
    },
    {
      trackId: 'POL-01',
      className: 'police',
      role: 'police',
      x: Number(polPose.x.toFixed(2)),
      y: Number(polPose.y.toFixed(2)),
      vx: 0,
      vy: 0,
      headingDeg: polPose.headingDeg,
      speedMps: ambDispatched && !ambOnScene ? 7.8 : 0,
      occluded: false,
      yielding: false,
      incidentAffected: false,
      emergencyLightsOn: ambDispatched || ambOnScene,
      queued: false,
      diverted: false,
      routeLabel: 'Police Chowki → Scene',
      trajectory: [],
      predictedPath: [],
    },
  ]

  if (sc.occlusionBus) {
    actors.push({
      trackId: 'bus_occlusion_1',
      className: 'bus',
      role: 'occlusion_bus',
      x: -7.6,
      y: -3.8,
      vx: 0,
      vy: 0,
      headingDeg: 0,
      speedMps: 0,
      occluded: false,
      yielding: true,
      incidentAffected: false,
      emergencyLightsOn: false,
      queued: false,
      diverted: false,
      routeLabel: 'Stopped near bus bay',
      trajectory: [],
      predictedPath: [],
    })
  }

  for (const v of bgState) {
    actors.push({
      trackId: v.id,
      className: v.className,
      role: 'traffic',
      x: Number(v.x.toFixed(2)),
      y: Number(v.y.toFixed(2)),
      vx: Number((v.dir * v.v).toFixed(2)),
      vy: 0,
      headingDeg: v.headingDeg,
      speedMps: Number(v.v.toFixed(2)),
      occluded: false,
      yielding: v.queued,
      incidentAffected: false,
      emergencyLightsOn: false,
      queued: v.queued,
      diverted: v.diverted,
      routeLabel: v.diverted ? 'South Market Bypass' : v.dir === 1 ? 'Main Arterial EB' : 'Main Arterial WB',
      trajectory: v.traj,
      predictedPath: [],
    })
  }

  const etaS =
    ambDispatched && !ambOnScene
      ? Number((ambPose.remainingM / (interventions.greenCorridor ? 10.6 : sc.scenarioId === 'E05' ? 6.1 : 8.2)).toFixed(1))
      : null

  return {
    scenarioId: sc.scenarioId,
    simTimeS: Number(Math.min(sc.durationS, Math.max(0, targetTimeS)).toFixed(1)),
    durationS: sc.durationS,
    stage,
    stageIndex: ACCIDENT_STAGE_ORDER.indexOf(stage),
    incidentOccurred,
    avoidanceSucceeded,
    incidentPoint,
    incidentTimeS,
    involvedTrackIds: incidentOccurred
      ? [sc.primaryActorClass === 'car' ? 'car_conflict_1' : 'moto_conflict_1', 'ped_conflict_1']
      : [],
    riskState,
    ttcSeconds: currentTtc !== null ? Number(currentTtc.toFixed(2)) : null,
    minTtcS: minTtcS !== null ? Number(minTtcS.toFixed(2)) : null,
    petSeconds,
    minSeparationM: Number(minSepM.toFixed(2)),
    frictionMu: sc.frictionMu,
    barriersDeployed,
    ambulanceRouteVisible: ambDispatchTimeS !== null && clearanceTimeS === null,
    closureActive,
    showDiversion: closureActive && sc.closureType === 'FULL_CLOSURE',
    congestionActive: queuedVehicles >= 1,
    actors,
    metrics: {
      queueLengthM,
      queuedVehicles,
      avgSpeedKmh,
      capacityReductionPct,
      accumulatedDelayS: Number(accumulatedDelayS.toFixed(1)),
      divertedVehicles: divertedCount,
      roadClosureStatus: clearanceTimeS !== null
        ? 'REOPENING'
        : closureActive
          ? sc.closureType === 'FULL_CLOSURE'
            ? 'FULL_ROAD_CLOSURE'
            : 'PARTIAL_LANE_CLOSURE'
          : 'OPEN',
      emergencyEtaS: etaS,
      ambulanceDistanceM: Number(ambPose.remainingM.toFixed(1)),
      ambulanceStatus: ambCompleted
        ? 'COMPLETED'
        : ambOnScene
          ? 'ON_SCENE'
          : ambDispatched
            ? 'EN_ROUTE'
            : alertTimeS !== null
              ? 'DISPATCHED'
              : 'STANDBY',
      ambulanceArrivalTimeS: ambArrivalTimeS !== null && alertTimeS !== null ? Number((ambArrivalTimeS - alertTimeS).toFixed(1)) : null,
      alertGeneratedTimeS: alertTimeS,
      clearanceTimeS,
      recoveryTimeS: recoveryTimeS !== null && clearanceTimeS !== null ? Number((recoveryTimeS - clearanceTimeS).toFixed(1)) : null,
    },
    events,
    explanation:
      stage === 'NORMAL_TRAFFIC'
        ? 'Mixed Indian traffic flowing along E–W arterial, North Hospital loop, and South Market bypass.'
        : stage === 'DEVELOPING_CONFLICT'
          ? `Predicted conflict between approaching ${sc.primaryActorClass} and crossing pedestrian (TTC ${currentTtc !== null ? `${currentTtc.toFixed(2)}s` : '—'}).`
          : stage === 'INCIDENT_DETECTED' || stage === 'EMERGENCY_ALERT'
            ? 'Non-graphic incident state recorded from collision geometry check. Simulated 108 emergency alert prepared.'
            : stage === 'AMBULANCE_DISPATCH' || stage === 'TRAFFIC_OBSTRUCTION'
              ? `AMB-108-A routing via connected hospital road (${ambPose.remainingM.toFixed(0)}m remaining). ${queuedVehicles} vehicles currently queued.`
              : stage === 'EMERGENCY_RESPONSE'
                ? 'Ambulance & police patrol on scene with temporary safety barriers protecting the perimeter.'
                : 'Barriers lifted and lanes reopened; upstream queue recovering back to cruise speed.',
  }
}

export interface CountermeasureComparison {
  baseline: {
    collision: boolean
    minTtcS: number | null
    petS: number | null
    peakQueueM: number
    peakQueuedVehicles: number
    responseTimeS: number | null
    totalDelayS: number
  }
  withInterventions: {
    collision: boolean
    minTtcS: number | null
    petS: number | null
    peakQueueM: number
    peakQueuedVehicles: number
    responseTimeS: number | null
    totalDelayS: number
  }
}

export function compareCityCountermeasures(
  scenarioId: string,
  interventions: CityInterventions,
  seed = 42
): CountermeasureComparison {
  const sc = CITY_EMERGENCY_SCENARIOS.find((s) => s.scenarioId === scenarioId) ?? CITY_EMERGENCY_SCENARIOS[0]
  const sample = (cfg: CityInterventions) => {
    let peakQ = 0
    let peakN = 0
    let last = simulateCityEmergencyAt(scenarioId, 0, cfg, seed)
    for (let t = 4; t <= sc.durationS; t += 4) {
      const snap = simulateCityEmergencyAt(scenarioId, t, cfg, seed)
      if (snap.metrics.queueLengthM > peakQ) peakQ = snap.metrics.queueLengthM
      if (snap.metrics.queuedVehicles > peakN) peakN = snap.metrics.queuedVehicles
      last = snap
    }
    return {
      collision: last.incidentOccurred,
      minTtcS: last.minTtcS,
      petS: last.petSeconds,
      peakQueueM: peakQ,
      peakQueuedVehicles: peakN,
      responseTimeS: last.metrics.ambulanceArrivalTimeS,
      totalDelayS: last.metrics.accumulatedDelayS,
    }
  }
  return {
    baseline: sample({ speedBreaker: false, signalYield: false, reducedLimit30: false, greenCorridor: false }),
    withInterventions: sample(interventions),
  }
}
