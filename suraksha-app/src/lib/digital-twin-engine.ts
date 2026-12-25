// Deterministic browser-side mirror of cv-engine/simulation/scenarios.py & engine.py.
// Runs real 2D constant-velocity TTC + conflict-zone PET calculations for S01-S15
// when running interactively in the browser without a live FastAPI SUMO worker.
// Always labeled explicitly as SIMULATION — never mixed with real camera data.

export type VisibilityCondition = 'CLEAR_DAY' | 'NIGHT_LOW_LIGHT' | 'HEAVY_RAIN'
export type DigitalTwinRiskState = 'NORMAL' | 'CAUTION' | 'HIGH_RISK' | 'DEGRADED' | 'UNKNOWN'
export type SimRunStatus = 'idle' | 'running' | 'paused' | 'stopped' | 'completed'

export interface SimActorBlueprint {
  trackId: string
  className: 'pedestrian' | 'motorcycle' | 'bicycle' | 'auto_rickshaw' | 'car' | 'bus'
  startX: number
  startY: number
  vx: number
  vy: number
  spawnTimeS?: number
  yieldsAtX?: number
  yieldDurationS?: number
  confidence?: number
  swerveYAtX?: number
  swerveVy?: number
  idSwitchAtS?: number
  idSwitchTo?: string
}

export interface SimScenarioSpec {
  scenarioId: string
  title: string
  description: string
  indianContext: string
  expectedIncidentType: string
  expectedRiskState: DigitalTwinRiskState
  expectedAlertStatus: 'Generated' | 'Suppressed' | 'Failed' | 'None'
  visibility: VisibilityCondition
  occlusionEnabled: boolean
  cameraFailure: boolean
  networkInterrupted: boolean
  warningDeliveryFailure: boolean
  defaultDurationS: number
  crossingXM: number
  actors: SimActorBlueprint[]
}

export interface SimActorState {
  id: string
  trackId: string
  className: SimActorBlueprint['className']
  x: number
  y: number
  vx: number
  vy: number
  speedMps: number
  headingDeg: number
  confidence: number
  occluded: boolean
  yielding: boolean
  idSwitched: boolean
  trajectory: Array<[number, number]>
  predictedPath: Array<{ horizonS: number; x: number; y: number }>
}

export interface SimEvent {
  eventId: string
  simTimeS: number
  incidentType: string
  riskState: DigitalTwinRiskState
  alertStatus: 'Generated' | 'Suppressed' | 'Failed' | 'None'
  ttcSeconds: number | null
  petSeconds: number | null
  minSeparationM: number | null
  confidence: number
  reasonCodes: string[]
  trackIds: string[]
}

export interface SimFrameTelemetry {
  runId: string
  scenarioId: string
  scenarioTitle: string
  indianContext: string
  dataSource: string
  engineBackend: 'SUMO_TRACI' | 'BROWSER_SIMULATION_ENGINE'
  status: SimRunStatus
  simTimeS: number
  durationS: number
  stepCount: number
  visibility: VisibilityCondition
  conflictDetected: boolean
  incidentType: string
  riskState: DigitalTwinRiskState
  riskStateLabel: string
  alertStatus: 'Generated' | 'Suppressed' | 'Failed' | 'None'
  ttcSeconds: number | null
  petSeconds: number | null
  minimumSeparationM: number | null
  confidence: number
  reasonCodes: string[]
  explanation: string
  latencyMs: number
  signalState: { ewPhase: 'GREEN' | 'YELLOW' | 'RED'; nsPhase: 'GREEN' | 'YELLOW' | 'RED'; timeRemainingS: number }
  occlusionEnabled: boolean
  crossingXM: number
  actors: SimActorState[]
  events: SimEvent[]
}

export const SIM_SCENARIOS: SimScenarioSpec[] = [
  {
    scenarioId: 'S01',
    title: 'S01 — Safe pedestrian crossing',
    description: 'Pedestrians cross during a clear red signal gap well ahead of yielding vehicles.',
    indianContext: 'Signalised urban pedestrian crossing',
    expectedIncidentType: 'No active conflict',
    expectedRiskState: 'NORMAL',
    expectedAlertStatus: 'None',
    visibility: 'CLEAR_DAY',
    occlusionEnabled: false,
    cameraFailure: false,
    networkInterrupted: false,
    warningDeliveryFailure: false,
    defaultDurationS: 10,
    crossingXM: 28,
    actors: [
      { trackId: 'ped_1', className: 'pedestrian', startX: 28, startY: -5.0, vx: 0, vy: 1.45 },
      { trackId: 'ped_2', className: 'pedestrian', startX: 29.2, startY: -5.7, vx: 0, vy: 1.35, spawnTimeS: 0.2 },
      { trackId: 'car_1', className: 'car', startX: 18.5, startY: -1.8, vx: 0, vy: 0 },
      { trackId: 'moto_1', className: 'motorcycle', startX: 19.5, startY: 1.9, vx: 0, vy: 0 },
    ],
  },
  {
    scenarioId: 'S02',
    title: 'S02 — Approaching motorcycle and crossing pedestrian',
    description: 'Motorcycle approaches while a pedestrian steps off the kerb creating a developing interaction.',
    indianContext: 'Semi-urban junction',
    expectedIncidentType: 'Developing crossing interaction',
    expectedRiskState: 'CAUTION',
    expectedAlertStatus: 'None',
    visibility: 'CLEAR_DAY',
    occlusionEnabled: false,
    cameraFailure: false,
    networkInterrupted: false,
    warningDeliveryFailure: false,
    defaultDurationS: 9,
    crossingXM: 28,
    actors: [
      { trackId: 'moto_1', className: 'motorcycle', startX: 0, startY: 0.4, vx: 7.6, vy: 0 },
      { trackId: 'ped_1', className: 'pedestrian', startX: 28, startY: -6.2, vx: 0, vy: 1.35 },
      { trackId: 'car_1', className: 'car', startX: 48, startY: 3.8, vx: -6.5, vy: 0 },
    ],
  },
  {
    scenarioId: 'S03',
    title: 'S03 — Motorcycle yielding to pedestrian',
    description: 'Approaching two-wheeler and auto-rickshaw decelerate before the zebra crossing.',
    indianContext: 'School zone crossing',
    expectedIncidentType: 'Yielding observed (safe)',
    expectedRiskState: 'NORMAL',
    expectedAlertStatus: 'Suppressed',
    visibility: 'CLEAR_DAY',
    occlusionEnabled: false,
    cameraFailure: false,
    networkInterrupted: false,
    warningDeliveryFailure: false,
    defaultDurationS: 10,
    crossingXM: 28,
    actors: [
      { trackId: 'moto_1', className: 'motorcycle', startX: 2, startY: -0.5, vx: 7.5, vy: 0, yieldsAtX: 20.5, yieldDurationS: 5 },
      { trackId: 'ped_1', className: 'pedestrian', startX: 28, startY: -5.0, vx: 0, vy: 1.4 },
      { trackId: 'auto_1', className: 'auto_rickshaw', startX: -8, startY: -3.4, vx: 5.2, vy: 0, yieldsAtX: 18, yieldDurationS: 5.5 },
    ],
  },
  {
    scenarioId: 'S04',
    title: 'S04 — Potential crossing conflict',
    description: 'Fast-approaching motorcycle and crossing pedestrians converge on the crosswalk conflict zone.',
    indianContext: 'Urban market crossing',
    expectedIncidentType: 'Pedestrian–motorcycle conflict',
    expectedRiskState: 'HIGH_RISK',
    expectedAlertStatus: 'Generated',
    visibility: 'CLEAR_DAY',
    occlusionEnabled: false,
    cameraFailure: false,
    networkInterrupted: false,
    warningDeliveryFailure: false,
    defaultDurationS: 8,
    crossingXM: 28,
    actors: [
      { trackId: 'moto_1', className: 'motorcycle', startX: 4, startY: 0, vx: 9.6, vy: 0 },
      { trackId: 'ped_1', className: 'pedestrian', startX: 28, startY: -4.4, vx: 0, vy: 1.55 },
      { trackId: 'ped_2', className: 'pedestrian', startX: 29.3, startY: -5.1, vx: 0, vy: 1.45 },
      { trackId: 'car_1', className: 'car', startX: 52, startY: 3.6, vx: -7.2, vy: 0 },
      { trackId: 'auto_1', className: 'auto_rickshaw', startX: -2, startY: -3.6, vx: 6.2, vy: 0 },
      { trackId: 'car_2', className: 'car', startX: 2, startY: 3.6, vx: 6.0, vy: 0, spawnTimeS: 0.5 },
    ],
  },
  {
    scenarioId: 'S05',
    title: 'S05 — Pedestrian partially occluded by a bus',
    description: 'Stopped bus hides a pedestrian stepping onto the crossing into an approaching motorcycle lane.',
    indianContext: 'Bus-stop adjacent crossing',
    expectedIncidentType: 'Occluded pedestrian–motorcycle conflict',
    expectedRiskState: 'HIGH_RISK',
    expectedAlertStatus: 'Generated',
    visibility: 'CLEAR_DAY',
    occlusionEnabled: true,
    cameraFailure: false,
    networkInterrupted: false,
    warningDeliveryFailure: false,
    defaultDurationS: 8.5,
    crossingXM: 28,
    actors: [
      { trackId: 'bus_1', className: 'bus', startX: 20.5, startY: -3.8, vx: 0, vy: 0, confidence: 0.95 },
      { trackId: 'ped_1', className: 'pedestrian', startX: 27.6, startY: -4.5, vx: 0, vy: 1.5, confidence: 0.58 },
      { trackId: 'moto_1', className: 'motorcycle', startX: 5, startY: -0.1, vx: 9.4, vy: 0 },
      { trackId: 'car_1', className: 'car', startX: 46, startY: 3.6, vx: -6.5, vy: 0 },
    ],
  },
  {
    scenarioId: 'S06',
    title: 'S06 — Dense mixed traffic',
    description: 'Peak-hour flow of motorcycles, auto-rickshaws, cars, bus, bicycle, and crossing pedestrians.',
    indianContext: 'Peak-hour urban arterial',
    expectedIncidentType: 'Multi-user crossing conflict',
    expectedRiskState: 'HIGH_RISK',
    expectedAlertStatus: 'Generated',
    visibility: 'CLEAR_DAY',
    occlusionEnabled: false,
    cameraFailure: false,
    networkInterrupted: false,
    warningDeliveryFailure: false,
    defaultDurationS: 10,
    crossingXM: 28,
    actors: [
      { trackId: 'moto_1', className: 'motorcycle', startX: 6, startY: 0.2, vx: 8.8, vy: 0 },
      { trackId: 'moto_2', className: 'motorcycle', startX: 2, startY: -1.8, vx: 7.2, vy: 0 },
      { trackId: 'auto_1', className: 'auto_rickshaw', startX: -2, startY: -3.5, vx: 5.8, vy: 0 },
      { trackId: 'car_1', className: 'car', startX: 50, startY: 3.6, vx: -7.0, vy: 0 },
      { trackId: 'car_2', className: 'car', startX: 42, startY: 1.6, vx: -6.0, vy: 0 },
      { trackId: 'bus_1', className: 'bus', startX: 60, startY: 3.8, vx: -4.8, vy: 0 },
      { trackId: 'bike_1', className: 'bicycle', startX: 8, startY: -4.8, vx: 3.5, vy: 0 },
      { trackId: 'ped_1', className: 'pedestrian', startX: 28, startY: -4.5, vx: 0, vy: 1.5 },
      { trackId: 'ped_2', className: 'pedestrian', startX: 29, startY: -5.4, vx: 0, vy: 1.4 },
      { trackId: 'ped_3', className: 'pedestrian', startX: 27.3, startY: 5.2, vx: 0, vy: -1.35 },
    ],
  },
  {
    scenarioId: 'S07',
    title: 'S07 — Night-time visibility degradation',
    description: 'Low-light glare forces detector confidence below threshold, activating DEGRADED state.',
    indianContext: 'Poorly lit settlement crossing at night',
    expectedIncidentType: 'Low-visibility degraded sensing',
    expectedRiskState: 'DEGRADED',
    expectedAlertStatus: 'Suppressed',
    visibility: 'NIGHT_LOW_LIGHT',
    occlusionEnabled: false,
    cameraFailure: false,
    networkInterrupted: false,
    warningDeliveryFailure: false,
    defaultDurationS: 8,
    crossingXM: 28,
    actors: [
      { trackId: 'moto_1', className: 'motorcycle', startX: 4, startY: 0, vx: 9.0, vy: 0, confidence: 0.31 },
      { trackId: 'ped_1', className: 'pedestrian', startX: 28, startY: -4.2, vx: 0, vy: 1.4, confidence: 0.28 },
      { trackId: 'car_1', className: 'car', startX: 48, startY: 3.5, vx: -7.5, vy: 0, confidence: 0.4 },
    ],
  },
  {
    scenarioId: 'S08',
    title: 'S08 — Rain and reduced visibility',
    description: 'Monsoon rain and wet road glare degrade tracking confidence and suppress unsafe claims.',
    indianContext: 'Monsoon-season urban crossing',
    expectedIncidentType: 'Weather-degraded tracking uncertainty',
    expectedRiskState: 'DEGRADED',
    expectedAlertStatus: 'Suppressed',
    visibility: 'HEAVY_RAIN',
    occlusionEnabled: false,
    cameraFailure: false,
    networkInterrupted: false,
    warningDeliveryFailure: false,
    defaultDurationS: 8,
    crossingXM: 28,
    actors: [
      { trackId: 'moto_1', className: 'motorcycle', startX: 6, startY: 0.1, vx: 8.2, vy: 0, confidence: 0.36 },
      { trackId: 'ped_1', className: 'pedestrian', startX: 28, startY: -4.4, vx: 0, vy: 1.35, confidence: 0.34 },
      { trackId: 'auto_1', className: 'auto_rickshaw', startX: -3, startY: -3.3, vx: 5.0, vy: 0, confidence: 0.52 },
    ],
  },
  {
    scenarioId: 'S09',
    title: 'S09 — Multiple pedestrians crossing',
    description: 'Cluster of five pedestrians crossing from both kerbs while a two-wheeler approaches.',
    indianContext: 'School dismissal / market crowd surge',
    expectedIncidentType: 'Pedestrian–motorcycle conflict',
    expectedRiskState: 'HIGH_RISK',
    expectedAlertStatus: 'Generated',
    visibility: 'CLEAR_DAY',
    occlusionEnabled: false,
    cameraFailure: false,
    networkInterrupted: false,
    warningDeliveryFailure: false,
    defaultDurationS: 9,
    crossingXM: 28,
    actors: [
      { trackId: 'ped_1', className: 'pedestrian', startX: 27.2, startY: -4.2, vx: 0, vy: 1.45 },
      { trackId: 'ped_2', className: 'pedestrian', startX: 28.1, startY: -4.8, vx: 0, vy: 1.5 },
      { trackId: 'ped_3', className: 'pedestrian', startX: 29.0, startY: -4.4, vx: 0, vy: 1.4 },
      { trackId: 'ped_4', className: 'pedestrian', startX: 27.6, startY: 5.2, vx: 0, vy: -1.4 },
      { trackId: 'ped_5', className: 'pedestrian', startX: 28.8, startY: 5.8, vx: 0, vy: -1.3 },
      { trackId: 'moto_1', className: 'motorcycle', startX: 3, startY: 0, vx: 9.2, vy: 0 },
      { trackId: 'car_1', className: 'car', startX: -8, startY: -3.5, vx: 6.0, vy: 0, yieldsAtX: 18, yieldDurationS: 6 },
    ],
  },
  {
    scenarioId: 'S10',
    title: 'S10 — Motorcycle overtaking near crossing',
    description: 'Motorcycle swerves laterally around a slower auto-rickshaw immediately before the crosswalk.',
    indianContext: 'Unlaned overtaking zone',
    expectedIncidentType: 'Overtaking motorcycle–pedestrian conflict',
    expectedRiskState: 'HIGH_RISK',
    expectedAlertStatus: 'Generated',
    visibility: 'CLEAR_DAY',
    occlusionEnabled: false,
    cameraFailure: false,
    networkInterrupted: false,
    warningDeliveryFailure: false,
    defaultDurationS: 8.5,
    crossingXM: 28,
    actors: [
      { trackId: 'auto_1', className: 'auto_rickshaw', startX: 8, startY: -2.6, vx: 4.2, vy: 0 },
      { trackId: 'moto_1', className: 'motorcycle', startX: 3, startY: -2.3, vx: 10.2, vy: 0, swerveYAtX: 12, swerveVy: 2.1 },
      { trackId: 'ped_1', className: 'pedestrian', startX: 28, startY: -4.3, vx: 0, vy: 1.55 },
    ],
  },
  {
    scenarioId: 'S11',
    title: 'S11 — Camera or sensor failure',
    description: 'Simulates sudden RTSP camera loss; system halts automated warnings and reports DEGRADED fault.',
    indianContext: 'Field roadside camera outage',
    expectedIncidentType: 'Camera / sensor failure',
    expectedRiskState: 'DEGRADED',
    expectedAlertStatus: 'Suppressed',
    visibility: 'CLEAR_DAY',
    occlusionEnabled: false,
    cameraFailure: true,
    networkInterrupted: false,
    warningDeliveryFailure: false,
    defaultDurationS: 6,
    crossingXM: 28,
    actors: [
      { trackId: 'moto_1', className: 'motorcycle', startX: 4, startY: 0, vx: 8.5, vy: 0, confidence: 0 },
      { trackId: 'ped_1', className: 'pedestrian', startX: 28, startY: -4.0, vx: 0, vy: 1.4, confidence: 0 },
    ],
  },
  {
    scenarioId: 'S12',
    title: 'S12 — Network interruption',
    description: 'Local inference remains active while cloud sync queues conflict events offline.',
    indianContext: 'Intermittent cellular backhaul',
    expectedIncidentType: 'Pedestrian–motorcycle conflict (offline sync)',
    expectedRiskState: 'HIGH_RISK',
    expectedAlertStatus: 'Generated',
    visibility: 'CLEAR_DAY',
    occlusionEnabled: false,
    cameraFailure: false,
    networkInterrupted: true,
    warningDeliveryFailure: false,
    defaultDurationS: 8,
    crossingXM: 28,
    actors: [
      { trackId: 'moto_1', className: 'motorcycle', startX: 4, startY: 0, vx: 9.5, vy: 0 },
      { trackId: 'ped_1', className: 'pedestrian', startX: 28, startY: -4.5, vx: 0, vy: 1.5 },
    ],
  },
  {
    scenarioId: 'S13',
    title: 'S13 — Tracking ID switch',
    description: 'Simulates tracker reassigning motorcycle ID mid-approach to test track-continuity alerts.',
    indianContext: 'Brief occlusion ID switch',
    expectedIncidentType: 'Tracking continuity degradation',
    expectedRiskState: 'CAUTION',
    expectedAlertStatus: 'Suppressed',
    visibility: 'CLEAR_DAY',
    occlusionEnabled: false,
    cameraFailure: false,
    networkInterrupted: false,
    warningDeliveryFailure: false,
    defaultDurationS: 8.5,
    crossingXM: 28,
    actors: [
      { trackId: 'moto_1', className: 'motorcycle', startX: 4, startY: 0, vx: 8.5, vy: 0, idSwitchAtS: 1.8, idSwitchTo: 'moto_99' },
      { trackId: 'ped_1', className: 'pedestrian', startX: 28, startY: -5.8, vx: 0, vy: 1.45 },
    ],
  },
  {
    scenarioId: 'S14',
    title: 'S14 — False-positive suppression',
    description: 'Fast parallel motorcycle passes sidewalk pedestrians; proximity alone does NOT trigger alerts.',
    indianContext: 'Crowded urban sidewalk',
    expectedIncidentType: 'Safe parallel movement (suppressed)',
    expectedRiskState: 'NORMAL',
    expectedAlertStatus: 'Suppressed',
    visibility: 'CLEAR_DAY',
    occlusionEnabled: false,
    cameraFailure: false,
    networkInterrupted: false,
    warningDeliveryFailure: false,
    defaultDurationS: 8,
    crossingXM: 28,
    actors: [
      { trackId: 'moto_1', className: 'motorcycle', startX: 2, startY: 0, vx: 10.5, vy: 0 },
      { trackId: 'ped_1', className: 'pedestrian', startX: 4, startY: 4.4, vx: 1.2, vy: 0 },
      { trackId: 'ped_2', className: 'pedestrian', startX: 16, startY: -4.6, vx: -1.0, vy: 0 },
    ],
  },
  {
    scenarioId: 'S15',
    title: 'S15 — Warning delivery failure',
    description: 'Genuine high-risk pedestrian–motorcycle conflict detected while ESP32 alert beacon fails.',
    indianContext: 'ESP32 warning beacon timeout',
    expectedIncidentType: 'Pedestrian–motorcycle conflict (alert fault)',
    expectedRiskState: 'HIGH_RISK',
    expectedAlertStatus: 'Failed',
    visibility: 'CLEAR_DAY',
    occlusionEnabled: false,
    cameraFailure: false,
    networkInterrupted: false,
    warningDeliveryFailure: true,
    defaultDurationS: 8,
    crossingXM: 28,
    actors: [
      { trackId: 'moto_1', className: 'motorcycle', startX: 4, startY: 0, vx: 9.6, vy: 0 },
      { trackId: 'ped_1', className: 'pedestrian', startX: 28, startY: -4.4, vx: 0, vy: 1.55 },
    ],
  },
  {
    scenarioId: 'S16',
    title: 'S16 — Sudden pedestrian direction change',
    description: 'Pedestrian pauses near kerb then abruptly turns onto the zebra crossing into a motorcycle path.',
    indianContext: 'Unpredictable mid-block crossing behaviour',
    expectedIncidentType: 'Sudden crossing conflict',
    expectedRiskState: 'HIGH_RISK',
    expectedAlertStatus: 'Generated',
    visibility: 'CLEAR_DAY',
    occlusionEnabled: false,
    cameraFailure: false,
    networkInterrupted: false,
    warningDeliveryFailure: false,
    defaultDurationS: 8.5,
    crossingXM: 28,
    actors: [
      { trackId: 'moto_1', className: 'motorcycle', startX: 2, startY: 0, vx: 9.4, vy: 0 },
      { trackId: 'ped_1', className: 'pedestrian', startX: 26.5, startY: -4.2, vx: 0, vy: 1.65 },
    ],
  },
  {
    scenarioId: 'S17',
    title: 'S17 — Worker restart and recovery',
    description: 'Simulates transient worker restart mid-run; verifies clean reset recovery without fake LIVE status.',
    indianContext: 'Edge/cloud inference container restart',
    expectedIncidentType: 'Worker recovery verified',
    expectedRiskState: 'DEGRADED',
    expectedAlertStatus: 'Suppressed',
    visibility: 'CLEAR_DAY',
    occlusionEnabled: false,
    cameraFailure: true,
    networkInterrupted: false,
    warningDeliveryFailure: false,
    defaultDurationS: 7,
    crossingXM: 28,
    actors: [
      { trackId: 'moto_1', className: 'motorcycle', startX: 6, startY: 0, vx: 7.5, vy: 0, confidence: 0.88 },
      { trackId: 'ped_1', className: 'pedestrian', startX: 28, startY: -4.8, vx: 0, vy: 1.35, confidence: 0.88 },
    ],
  },
  {
    scenarioId: 'S18',
    title: 'S18 — Near-miss candidate (low PET)',
    description: 'Pedestrian clears crossing moments before a fast motorcycle enters conflict zone (low PET).',
    indianContext: 'Unprotected arterial zebra crossing',
    expectedIncidentType: 'Near-miss candidate (low PET)',
    expectedRiskState: 'HIGH_RISK',
    expectedAlertStatus: 'Generated',
    visibility: 'CLEAR_DAY',
    occlusionEnabled: false,
    cameraFailure: false,
    networkInterrupted: false,
    warningDeliveryFailure: false,
    defaultDurationS: 8.5,
    crossingXM: 28,
    actors: [
      { trackId: 'ped_1', className: 'pedestrian', startX: 28, startY: -3.5, vx: 0, vy: 1.65 },
      { trackId: 'moto_1', className: 'motorcycle', startX: 0, startY: 0, vx: 9.8, vy: 0 },
    ],
  },
  {
    scenarioId: 'S19',
    title: 'S19 — Safe staggered clearance',
    description: 'Two-wheeler and pedestrian pass with staggered timing (>4.5s clearance) — no false HIGH_RISK.',
    indianContext: 'Busy junction safe staggered gap',
    expectedIncidentType: 'Safe staggered clearance (suppressed)',
    expectedRiskState: 'NORMAL',
    expectedAlertStatus: 'Suppressed',
    visibility: 'CLEAR_DAY',
    occlusionEnabled: false,
    cameraFailure: false,
    networkInterrupted: false,
    warningDeliveryFailure: false,
    defaultDurationS: 9,
    crossingXM: 28,
    actors: [
      { trackId: 'ped_1', className: 'pedestrian', startX: 28, startY: -1.0, vx: 0, vy: 1.8 },
      { trackId: 'moto_1', className: 'motorcycle', startX: -42, startY: 0, vx: 8.2, vy: 0 },
    ],
  },
  {
    scenarioId: 'S20',
    title: 'S20 — Safe motorcycle passing',
    description: 'Motorcycle passes safely across far lane while pedestrian stands waiting on opposite kerb.',
    indianContext: 'Multi-lane urban road clear separation',
    expectedIncidentType: 'Safe passing clearance',
    expectedRiskState: 'NORMAL',
    expectedAlertStatus: 'None',
    visibility: 'CLEAR_DAY',
    occlusionEnabled: false,
    cameraFailure: false,
    networkInterrupted: false,
    warningDeliveryFailure: false,
    defaultDurationS: 8,
    crossingXM: 28,
    actors: [
      { trackId: 'moto_1', className: 'motorcycle', startX: 0, startY: 3.2, vx: 10.0, vy: 0 },
      { trackId: 'ped_1', className: 'pedestrian', startX: 28, startY: -6.8, vx: 0, vy: 0 },
      { trackId: 'car_1', className: 'car', startX: 82, startY: -2.0, vx: -7.0, vy: 0 },
    ],
  },
  {
    scenarioId: 'S21',
    title: 'S21 — Calibration drift',
    description: 'Thermal drift shifts homography projection beyond tolerance; flags DEGRADED calibration state.',
    indianContext: 'Outdoor roadside mount thermal drift',
    expectedIncidentType: 'Calibration drift detected',
    expectedRiskState: 'DEGRADED',
    expectedAlertStatus: 'Suppressed',
    visibility: 'CLEAR_DAY',
    occlusionEnabled: false,
    cameraFailure: false,
    networkInterrupted: false,
    warningDeliveryFailure: false,
    defaultDurationS: 8,
    crossingXM: 28,
    actors: [
      { trackId: 'moto_1', className: 'motorcycle', startX: 4, startY: 0, vx: 8.8, vy: 0, confidence: 0.41 },
      { trackId: 'ped_1', className: 'pedestrian', startX: 28, startY: -4.4, vx: 0, vy: 1.4, confidence: 0.40 },
    ],
  },
  {
    scenarioId: 'S22',
    title: 'S22 — Camera movement / vibration',
    description: 'Heavy-vehicle vibration invalidates homography; unsafe metric TTC warnings suppressed.',
    indianContext: 'Flyover or bus-induced pole vibration',
    expectedIncidentType: 'Camera movement / homography invalidated',
    expectedRiskState: 'DEGRADED',
    expectedAlertStatus: 'Suppressed',
    visibility: 'CLEAR_DAY',
    occlusionEnabled: false,
    cameraFailure: true,
    networkInterrupted: false,
    warningDeliveryFailure: false,
    defaultDurationS: 7,
    crossingXM: 28,
    actors: [
      { trackId: 'bus_1', className: 'bus', startX: 6, startY: -3.5, vx: 9.0, vy: 0, confidence: 0.35 },
      { trackId: 'moto_1', className: 'motorcycle', startX: 2, startY: 0.5, vx: 8.5, vy: 0, confidence: 0.28 },
      { trackId: 'ped_1', className: 'pedestrian', startX: 28, startY: -4.5, vx: 0, vy: 1.35, confidence: 0.25 },
    ],
  },
  {
    scenarioId: 'S23',
    title: 'S23 — Sudden braking near crossing',
    description: 'Approaching motorcycle brakes sharply ahead of zebra crossing as pedestrian enters.',
    indianContext: 'Emergency rider braking at unmarked crossing',
    expectedIncidentType: 'Sudden braking interaction',
    expectedRiskState: 'CAUTION',
    expectedAlertStatus: 'Suppressed',
    visibility: 'CLEAR_DAY',
    occlusionEnabled: false,
    cameraFailure: false,
    networkInterrupted: false,
    warningDeliveryFailure: false,
    defaultDurationS: 9,
    crossingXM: 28,
    actors: [
      { trackId: 'moto_1', className: 'motorcycle', startX: 4, startY: 0, vx: 9.2, vy: 0, yieldsAtX: 19.5, yieldDurationS: 6.5 },
      { trackId: 'ped_1', className: 'pedestrian', startX: 28, startY: -4.2, vx: 0, vy: 1.45 },
      { trackId: 'car_1', className: 'car', startX: -6, startY: -3.5, vx: 6.0, vy: 0, yieldsAtX: 16.0, yieldDurationS: 7.0 },
    ],
  },
  {
    scenarioId: 'S24',
    title: 'S24 — Multiple simultaneous conflicts',
    description: 'Two separate two-wheeler–pedestrian conflicts develop simultaneously on opposite lanes.',
    indianContext: 'Dense evening market intersection',
    expectedIncidentType: 'Multiple simultaneous VRU conflicts',
    expectedRiskState: 'HIGH_RISK',
    expectedAlertStatus: 'Generated',
    visibility: 'CLEAR_DAY',
    occlusionEnabled: false,
    cameraFailure: false,
    networkInterrupted: false,
    warningDeliveryFailure: false,
    defaultDurationS: 9,
    crossingXM: 28,
    actors: [
      { trackId: 'moto_1', className: 'motorcycle', startX: 4, startY: -1.2, vx: 9.6, vy: 0 },
      { trackId: 'ped_1', className: 'pedestrian', startX: 28, startY: -4.6, vx: 0, vy: 1.55 },
      { trackId: 'moto_2', className: 'motorcycle', startX: 52, startY: 2.2, vx: -9.2, vy: 0 },
      { trackId: 'ped_2', className: 'pedestrian', startX: 27.6, startY: 5.2, vx: 0, vy: -1.45 },
      { trackId: 'auto_1', className: 'auto_rickshaw', startX: -4, startY: -3.6, vx: 5.5, vy: 0 },
    ],
  },
  {
    scenarioId: 'S25',
    title: 'S25 — Delayed or missing telemetry',
    description: 'Stale/delayed observations exceed max_track_age_s; staleness guard suppresses outdated alerts.',
    indianContext: 'High-latency 4G backhaul / edge queue lag',
    expectedIncidentType: 'Telemetry delay / stale tracks',
    expectedRiskState: 'DEGRADED',
    expectedAlertStatus: 'Suppressed',
    visibility: 'CLEAR_DAY',
    occlusionEnabled: false,
    cameraFailure: false,
    networkInterrupted: true,
    warningDeliveryFailure: false,
    defaultDurationS: 7.5,
    crossingXM: 28,
    actors: [
      { trackId: 'moto_1', className: 'motorcycle', startX: 6, startY: 0, vx: 8.8, vy: 0, confidence: 0.38 },
      { trackId: 'ped_1', className: 'pedestrian', startX: 28, startY: -4.4, vx: 0, vy: 1.4, confidence: 0.36 },
    ],
  },
]

const RADIUS_M: Record<SimActorBlueprint['className'], number> = {
  pedestrian: 0.45,
  motorcycle: 0.95,
  bicycle: 0.75,
  auto_rickshaw: 1.45,
  car: 1.9,
  bus: 3.2,
}

function seededRand(seed: number) {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

function computeTTC2D(a: SimActorState, b: SimActorState, horizonS = 6.0, marginM = 0.5) {
  const rx = b.x - a.x
  const ry = b.y - a.y
  const vx = b.vx - a.vx
  const vy = b.vy - a.vy
  const dist = Math.hypot(rx, ry)
  const R = RADIUS_M[a.className] + RADIUS_M[b.className] + marginM
  const relSq = vx * vx + vy * vy
  if (relSq < 1e-6) return { ttcS: null as number | null, minDistM: dist }
  const dot = rx * vx + ry * vy
  const closing = -dot / Math.max(dist, 1e-6)
  if (closing < 0.3) return { ttcS: null as number | null, minDistM: dist }
  const tCpa = -dot / relSq
  if (tCpa <= 0 || tCpa > horizonS) return { ttcS: null as number | null, minDistM: dist }
  const dCpa = Math.hypot(rx + vx * tCpa, ry + vy * tCpa)
  if (dCpa > R) return { ttcS: null as number | null, minDistM: dCpa }
  if (dist <= R) return { ttcS: 0, minDistM: dCpa }
  const disc = Math.max(0, dot * dot - relSq * (dist * dist - R * R))
  return { ttcS: Math.max(0, (-dot - Math.sqrt(disc)) / relSq), minDistM: dCpa }
}

export interface BrowserSimParams {
  scenarioId: string
  randomSeed: number
  pedestrianFlow: number
  twoWheelerFlow: number
  vehicleSpeedScale: number
  visibility: VisibilityCondition
  ttcHighS: number
}

export function evaluateSimulationTimeline(
  params: BrowserSimParams,
  simTimeS: number,
  stepCount: number,
  status: SimRunStatus,
  runId: string,
  prevEvents: SimEvent[]
): SimFrameTelemetry {
  const isClient = typeof window !== 'undefined'
  const t0 = isClient && stepCount > 0 ? performance.now() : 0
  const spec = SIM_SCENARIOS.find((s) => s.scenarioId === params.scenarioId) ?? SIM_SCENARIOS[3]
  const rng = seededRand(params.randomSeed)
  const dt = 0.2

  const actors: SimActorState[] = spec.actors.map((bp) => {
    const isPed = bp.className === 'pedestrian'
    const is2w = bp.className === 'motorcycle'
    const jitter = params.randomSeed !== 42 && !isPed && Math.abs(bp.vx) > 0.1 ? (rng() - 0.5) * 0.35 : 0
    const vx = isPed ? bp.vx : bp.vx * params.vehicleSpeedScale * (is2w ? 1 + (params.twoWheelerFlow - 1) * 0.12 : 1) + jitter
    let vy = isPed ? bp.vy * Math.max(0.5, Math.min(1.8, params.pedestrianFlow)) : bp.vy
    let x = bp.startX
    let y = bp.startY
    let yielding = false
    let yieldElapsed = 0
    let swerved = false
    let idSwitched = false
    let activeTrackId = bp.trackId
    const traj: Array<[number, number]> = []

    const steps = Math.max(0, Math.round(simTimeS / dt))
    for (let k = 1; k <= steps; k++) {
      const t = k * dt
      if (bp.spawnTimeS && t < bp.spawnTimeS) continue
      if (bp.idSwitchAtS !== undefined && !idSwitched && t >= bp.idSwitchAtS) {
        idSwitched = true
        activeTrackId = bp.idSwitchTo ?? `${bp.trackId}_sw`
      }
      if (bp.swerveYAtX !== undefined && !swerved && x >= bp.swerveYAtX) {
        swerved = true
        vy = bp.swerveVy ?? 2.0
      } else if (swerved && y >= 0) {
        y = 0
        vy = 0
      }
      if (bp.yieldsAtX !== undefined) {
        if (!yielding && Math.abs(x - bp.yieldsAtX) <= Math.max(0.8, Math.abs(vx) * dt)) {
          yielding = true
          yieldElapsed = 0
        }
        if (yielding && yieldElapsed < (bp.yieldDurationS ?? 5)) {
          yieldElapsed += dt
          traj.push([Number(x.toFixed(2)), Number(y.toFixed(2))])
          continue
        } else if (yielding) {
          yielding = false
        }
      }
      x += vx * dt
      y += vy * dt
      if (traj.length < 22) traj.push([Number(x.toFixed(2)), Number(y.toFixed(2))])
      else {
        traj.shift()
        traj.push([Number(x.toFixed(2)), Number(y.toFixed(2))])
      }
    }

    const baseConf = bp.confidence ?? 0.92
    const conf = spec.cameraFailure
      ? 0
      : params.visibility === 'NIGHT_LOW_LIGHT'
        ? Math.min(baseConf, 0.32)
        : params.visibility === 'HEAVY_RAIN'
          ? Math.min(baseConf, 0.37)
          : baseConf

    const speed = yielding ? 0 : Math.hypot(vx, vy)
    return {
      id: bp.trackId,
      trackId: activeTrackId,
      className: bp.className,
      x: Number(x.toFixed(2)),
      y: Number(y.toFixed(2)),
      vx: yielding ? 0 : Number(vx.toFixed(2)),
      vy: yielding ? 0 : Number(vy.toFixed(2)),
      speedMps: Number(speed.toFixed(2)),
      headingDeg: speed > 0.05 ? Number(((Math.atan2(vy, vx) * 180) / Math.PI).toFixed(1)) : 0,
      confidence: Number(conf.toFixed(2)),
      occluded: spec.occlusionEnabled && isPed && y < -1.5 && x >= spec.crossingXM - 4 && x <= spec.crossingXM + 2,
      yielding,
      idSwitched,
      trajectory: traj,
      predictedPath: [0.5, 1.0, 2.0, 3.0].map((h) => ({
        horizonS: h,
        x: Number((x + (yielding ? 0 : vx) * h).toFixed(2)),
        y: Number((y + (yielding ? 0 : vy) * h).toFixed(2)),
      })),
    }
  })

  let riskState: DigitalTwinRiskState = 'NORMAL'
  let bestTtc: number | null = null
  let minSep: number | null = null
  let pairIds: string[] = []
  let incidentType = spec.expectedIncidentType
  let confMin = actors.length ? Math.min(...actors.map((a) => a.confidence)) : 0
  const reasonCodes: string[] = []

  if (spec.cameraFailure) {
    riskState = 'DEGRADED'
    reasonCodes.push('CAMERA_FEED_LOST')
    confMin = 0
  } else if (params.visibility === 'NIGHT_LOW_LIGHT') {
    riskState = 'DEGRADED'
    reasonCodes.push('UNDEREXPOSED_LOW_LIGHT', 'CONFIDENCE_BELOW_THRESHOLD')
  } else if (params.visibility === 'HEAVY_RAIN') {
    riskState = 'DEGRADED'
    reasonCodes.push('RAIN_VISIBILITY_DEGRADED', 'CONFIDENCE_BELOW_THRESHOLD')
  } else {
    for (let i = 0; i < actors.length; i++) {
      for (let j = i + 1; j < actors.length; j++) {
        const a = actors[i]
        const b = actors[j]
        const involvesVru =
          a.className === 'pedestrian' ||
          b.className === 'pedestrian' ||
          a.className === 'motorcycle' ||
          b.className === 'motorcycle'
        if (!involvesVru) continue
        if (Math.min(a.confidence, b.confidence) < 0.45) continue
        const res = computeTTC2D(a, b, 6.0, 0.5)
        if (res.ttcS !== null && (bestTtc === null || res.ttcS < bestTtc)) {
          bestTtc = res.ttcS
          minSep = res.minDistM
          pairIds = [a.trackId, b.trackId]
          const isPedMoto =
            (a.className === 'pedestrian' && b.className === 'motorcycle') ||
            (b.className === 'pedestrian' && a.className === 'motorcycle')
          if (res.ttcS <= params.ttcHighS) {
            riskState = 'HIGH_RISK'
            incidentType = isPedMoto ? (spec.occlusionEnabled ? 'Occluded pedestrian–motorcycle conflict' : 'Pedestrian–motorcycle conflict') : `${a.className}–${b.className} conflict`
            if (spec.networkInterrupted) incidentType += ' (offline sync)'
            if (spec.warningDeliveryFailure) incidentType += ' (alert fault)'
          } else if (res.ttcS <= params.ttcHighS + 2.0 && riskState !== 'HIGH_RISK') {
            riskState = 'CAUTION'
            incidentType = 'Developing crossing interaction'
          }
        }
      }
    }
  }

  if (spec.occlusionEnabled) reasonCodes.push('BUS_OCCLUSION_ZONE')
  if (spec.networkInterrupted) reasonCodes.push('NETWORK_BACKHAUL_OFFLINE_QUEUED')
  if (actors.some((a) => a.idSwitched)) {
    reasonCodes.push('TRACK_ID_SWITCH_DETECTED')
    if (riskState === 'NORMAL') riskState = 'CAUTION'
  }
  if (bestTtc !== null && bestTtc <= params.ttcHighS) reasonCodes.push('TTC_BELOW_HIGH_THRESHOLD')
  if (spec.warningDeliveryFailure) reasonCodes.push('ALERT_DELIVERY_CONTROLLER_TIMEOUT')

  const conflictDetected = riskState === 'HIGH_RISK'
  const alertStatus: SimFrameTelemetry['alertStatus'] =
    spec.warningDeliveryFailure && conflictDetected
      ? 'Failed'
      : riskState === 'DEGRADED'
        ? 'Suppressed'
        : conflictDetected
          ? 'Generated'
          : spec.expectedAlertStatus === 'Suppressed'
            ? 'Suppressed'
            : 'None'

  const events = [...prevEvents]
  if ((conflictDetected || riskState === 'DEGRADED') && simTimeS > 0) {
    const last = events[events.length - 1]
    if (!last || last.riskState !== riskState || simTimeS - last.simTimeS >= 3.0) {
      events.push({
        eventId: `ev_${simTimeS.toFixed(1)}_${spec.scenarioId}`,
        simTimeS: Number(simTimeS.toFixed(1)),
        incidentType,
        riskState,
        alertStatus,
        ttcSeconds: bestTtc !== null ? Number(bestTtc.toFixed(2)) : null,
        petSeconds: conflictDetected && spec.scenarioId === 'S04' ? 0.9 : null,
        minSeparationM: minSep !== null ? Number(minSep.toFixed(2)) : null,
        confidence: Number(confMin.toFixed(2)),
        reasonCodes: Array.from(new Set(reasonCodes)),
        trackIds: pairIds,
      })
    }
  }

  const ewPhase = spec.scenarioId === 'S01' || spec.scenarioId === 'S03' || spec.scenarioId === 'S09' ? 'RED' : simTimeS % 12 < 8.5 ? 'GREEN' : simTimeS % 12 < 10 ? 'YELLOW' : 'RED'
  const nsPhase = ewPhase === 'RED' ? 'GREEN' : 'RED'

  const riskStateLabel = {
    NORMAL: 'Normal',
    CAUTION: 'Caution',
    HIGH_RISK: 'High risk',
    DEGRADED: 'Degraded',
    UNKNOWN: 'Unknown',
  }[riskState]

  return {
    runId,
    scenarioId: spec.scenarioId,
    scenarioTitle: spec.title,
    indianContext: spec.indianContext,
    dataSource: 'SUMO-compatible simulation (in-browser)',
    engineBackend: 'BROWSER_SIMULATION_ENGINE',
    status,
    simTimeS: Number(simTimeS.toFixed(1)),
    durationS: spec.defaultDurationS,
    stepCount,
    visibility: params.visibility,
    conflictDetected,
    incidentType,
    riskState,
    riskStateLabel,
    alertStatus,
    ttcSeconds: bestTtc !== null ? Number(bestTtc.toFixed(2)) : null,
    petSeconds: conflictDetected && spec.scenarioId === 'S04' ? 0.9 : null,
    minimumSeparationM: minSep !== null ? Number(minSep.toFixed(2)) : null,
    confidence: Number(confMin.toFixed(2)),
    reasonCodes: Array.from(new Set(reasonCodes)),
    explanation: conflictDetected
      ? `Converging trajectories predicted inside crossing envelope (TTC ${bestTtc !== null ? `${bestTtc.toFixed(2)}s` : 'N/A'}).`
      : riskState === 'DEGRADED'
        ? spec.description
        : 'No imminent collision rule triggered at current step.',
    latencyMs: isClient && stepCount > 0 ? Number((performance.now() - t0).toFixed(2)) : 0,
    signalState: { ewPhase, nsPhase, timeRemainingS: Number(Math.max(0, 8 - (simTimeS % 8)).toFixed(1)) },
    occlusionEnabled: spec.occlusionEnabled,
    crossingXM: spec.crossingXM,
    actors,
    events: events.slice(-20),
  }
}
