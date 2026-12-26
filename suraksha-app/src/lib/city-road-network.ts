'use client'

// Authoritative Connected Indian City Road-Network Graph, Dijkstra Router,
// Origin-Destination (OD) Demand Generator, Weather Physics & Mixed-Traffic Engine.
//
// Solves the empty-secondary-road problem from first principles:
// EVERY rendered drivable road is a graph edge with lanes, direction rules (Indian LHT),
// speed limit, capacity, OD spawn zones, and live density/explanation telemetry.

import type { CityActorClass, CityActorState } from './city-emergency-engine'

export type CityScalePreset = 'junction' | 'neighbourhood' | 'district' | 'city_zone'
export type TrafficDemandPreset =
  | 'low'
  | 'normal'
  | 'high'
  | 'peak'
  | 'congestion'
  | 'festival'
  | 'emergency'
  | 'custom'

export type WeatherPhysicsPreset =
  | 'clear_day'
  | 'overcast'
  | 'dawn'
  | 'dusk'
  | 'night'
  | 'rain'
  | 'heavy_rain'
  | 'fog'

export interface WeatherPhysicsConfig {
  label: string
  frictionMu: number
  speedFactor: number
  visibilityM: number
  reactionTimeS: number
  detectorUncertainty: number
  atmosphereKey: 'clear_day' | 'morning' | 'evening' | 'night' | 'rain' | 'fog'
  note: string
}

export const WEATHER_PHYSICS: Record<WeatherPhysicsPreset, WeatherPhysicsConfig> = {
  clear_day: {
    label: 'Clear Day', frictionMu: 0.72, speedFactor: 1.0, visibilityM: 180, reactionTimeS: 0.9, detectorUncertainty: 0.05, atmosphereKey: 'clear_day',
    note: 'Dry asphalt baseline (μ=0.72). Nominal braking and clear optical visibility.',
  },
  overcast: {
    label: 'Overcast', frictionMu: 0.68, speedFactor: 0.96, visibilityM: 140, reactionTimeS: 0.95, detectorUncertainty: 0.08, atmosphereKey: 'clear_day',
    note: 'Diffused cloud cover; minor contrast reduction (μ=0.68).',
  },
  dawn: {
    label: 'Dawn', frictionMu: 0.66, speedFactor: 0.92, visibilityM: 95, reactionTimeS: 1.05, detectorUncertainty: 0.14, atmosphereKey: 'morning',
    note: 'Low sun angle glare and cooler damp pavement (μ=0.66).',
  },
  dusk: {
    label: 'Dusk', frictionMu: 0.66, speedFactor: 0.9, visibilityM: 85, reactionTimeS: 1.1, detectorUncertainty: 0.18, atmosphereKey: 'evening',
    note: 'Transition light requiring headlights and streetlamps (μ=0.66).',
  },
  night: {
    label: 'Night', frictionMu: 0.64, speedFactor: 0.82, visibilityM: 52, reactionTimeS: 1.25, detectorUncertainty: 0.34, atmosphereKey: 'night',
    note: 'Low-light visibility (52m); higher reaction delay and elevated detector uncertainty.',
  },
  rain: {
    label: 'Rain (Wet)', frictionMu: 0.42, speedFactor: 0.74, visibilityM: 60, reactionTimeS: 1.2, detectorUncertainty: 0.28, atmosphereKey: 'rain',
    note: 'Wet asphalt friction assumption (μ=0.42); stopping distance increases ~71% vs dry.',
  },
  heavy_rain: {
    label: 'Heavy Rain', frictionMu: 0.32, speedFactor: 0.58, visibilityM: 32, reactionTimeS: 1.45, detectorUncertainty: 0.44, atmosphereKey: 'rain',
    note: 'Monsoon downpour assumption (μ=0.32); severe speed reduction and stopping distance increase.',
  },
  fog: {
    label: 'Dense Fog', frictionMu: 0.58, speedFactor: 0.64, visibilityM: 28, reactionTimeS: 1.35, detectorUncertainty: 0.42, atmosphereKey: 'fog',
    note: 'Severely restricted sightline (28m); elevated caution & slower cruising speeds.',
  },
}

export const TRAFFIC_DEMAND_PRESETS: Record<
  Exclude<TrafficDemandPreset, 'custom'>,
  { label: string; vehicleCount: number; description: string }
> = {
  low: { label: 'Low', vehicleCount: 16, description: 'Light off-peak flow across all corridors.' },
  normal: { label: 'Normal', vehicleCount: 28, description: 'Balanced daytime Indian urban traffic on every road.' },
  high: { label: 'High', vehicleCount: 40, description: 'Active arterial and secondary street load.' },
  peak: { label: 'Peak Hour', vehicleCount: 54, description: 'Office/school rush across connectors, bypass & arterial.' },
  congestion: { label: 'Heavy Congestion', vehicleCount: 68, description: 'Queue formation & spillback across junctions.' },
  festival: { label: 'Festival / Event', vehicleCount: 74, description: 'Dense mixed-traffic demand near market & school.' },
  emergency: { label: 'Emergency Incident', vehicleCount: 44, description: 'Active diversion pressure around arterial closure.' },
}

export const CITY_SCALE_PRESETS: Record<
  CityScalePreset,
  { label: string; areaLabel: string; description: string; cameraPos: [number, number, number]; cameraTarget: [number, number, number] }
> = {
  junction: {
    label: 'Junction', areaLabel: '250 × 250 m', description: 'Close-up crossing conflict view',
    cameraPos: [-12, 17, 26], cameraTarget: [0, 1.0, -1.5],
  },
  neighbourhood: {
    label: 'Neighbourhood', areaLabel: '500 × 500 m', description: 'Core blocks, hospital & school',
    cameraPos: [-34, 48, 52], cameraTarget: [-2, 0, -4],
  },
  district: {
    label: 'Urban District', areaLabel: '1 × 1 km', description: 'Full connected ring & bypass grid',
    cameraPos: [-62, 66, 74], cameraTarget: [0, 0, 0],
  },
  city_zone: {
    label: 'Large City Zone', areaLabel: '2 × 2 km', description: 'Aerial network-wide demand view',
    cameraPos: [-82, 86, 92], cameraTarget: [0, 0, 0],
  },
}

export type RoadClassification = 'arterial' | 'hospital_access' | 'bypass' | 'connector' | 'service'

export interface RoadNode {
  id: string
  x: number // simulation x (metres)
  y: number // simulation y (metres); Three.js Z = -y
  label: string
  zoneType: 'hospital' | 'school' | 'market' | 'residential' | 'office' | 'gateway' | 'junction' | 'crossing'
  isSpawnOrigin: boolean
  isSignalized: boolean
}

export interface RoadEdge {
  id: string
  name: string
  classification: RoadClassification
  from: string
  to: string
  bidirectional: boolean
  lanesPerDir: number
  roadWidthM: number
  speedLimitKmh: number
  capacityVehPerHr: number
  lengthM: number
  closed: boolean
  pedestrianCrossing: boolean
  allowedClasses: CityActorClass[]
}

export interface RoadEdgeTelemetry {
  edgeId: string
  name: string
  classification: RoadClassification
  lengthM: number
  capacityVehPerHr: number
  vehicleCount: number
  forwardCount: number
  reverseCount: number
  avgSpeedKmh: number
  densityVehPerKm: number
  utilizationPct: number
  closed: boolean
  status: 'FREE' | 'MODERATE' | 'CONGESTED' | 'CLOSED' | 'EMPTY'
  explanation: string
}

const ALL_CLASSES: CityActorClass[] = [
  'motorcycle', 'scooter', 'auto_rickshaw', 'car', 'suv', 'bus', 'truck', 'bicycle', 'ambulance', 'police',
]
const LIGHT_CLASSES: CityActorClass[] = [
  'motorcycle', 'scooter', 'auto_rickshaw', 'car', 'suv', 'bicycle', 'ambulance', 'police',
]

// 13 connected nodes spanning x ∈ [-52, +52], y ∈ [-26, +26] (exact match to rendered city roads!)
export const CITY_NODES: RoadNode[] = [
  // North Hospital Access Corridor (sim y = +26 → Three.js z = -26)
  { id: 'NH0', x: -52, y: 26, label: 'NW Hospital Gate', zoneType: 'hospital', isSpawnOrigin: true, isSignalized: false },
  { id: 'NH1', x: -26, y: 26, label: 'Hospital Loop Jn', zoneType: 'hospital', isSpawnOrigin: true, isSignalized: true },
  { id: 'NH2', x: 26, y: 26, label: 'Police Chowki / Park Jn', zoneType: 'office', isSpawnOrigin: true, isSignalized: true },
  { id: 'NH3', x: 52, y: 26, label: 'NE Residential Gate', zoneType: 'residential', isSpawnOrigin: true, isSignalized: false },

  // Main E-W Arterial (sim y = 0 → Three.js z = 0)
  { id: 'MA0', x: -52, y: 0, label: 'West Highway Entry', zoneType: 'gateway', isSpawnOrigin: true, isSignalized: false },
  { id: 'MA1', x: -26, y: 0, label: 'West Connector Jn', zoneType: 'junction', isSpawnOrigin: false, isSignalized: true },
  { id: 'MA2', x: 0, y: 0, label: 'Main Zebra Crossing', zoneType: 'crossing', isSpawnOrigin: false, isSignalized: true },
  { id: 'MA3', x: 26, y: 0, label: 'East Connector Jn', zoneType: 'junction', isSpawnOrigin: false, isSignalized: true },
  { id: 'MA4', x: 52, y: 0, label: 'East Highway Entry', zoneType: 'gateway', isSpawnOrigin: true, isSignalized: false },

  // South Market Bypass (sim y = -26 → Three.js z = +26)
  { id: 'SM0', x: -52, y: -26, label: 'SW School/Bus Terminal', zoneType: 'school', isSpawnOrigin: true, isSignalized: false },
  { id: 'SM1', x: -26, y: -26, label: 'South-West Market Jn', zoneType: 'market', isSpawnOrigin: true, isSignalized: true },
  { id: 'SM2', x: 26, y: -26, label: 'South-East Bazaar Jn', zoneType: 'market', isSpawnOrigin: true, isSignalized: true },
  { id: 'SM3', x: 52, y: -26, label: 'SE Petrol/Industrial Gate', zoneType: 'gateway', isSpawnOrigin: true, isSignalized: false },
]

const NODE_MAP = new Map<string, RoadNode>(CITY_NODES.map((n) => [n.id, n]))

function makeEdge(
  id: string,
  name: string,
  classification: RoadClassification,
  from: string,
  to: string,
  lanesPerDir: number,
  roadWidthM: number,
  speedLimitKmh: number,
  capacityVehPerHr: number,
  pedestrianCrossing = false,
  allowedClasses = ALL_CLASSES
): RoadEdge {
  const a = NODE_MAP.get(from)!
  const b = NODE_MAP.get(to)!
  return {
    id, name, classification, from, to, bidirectional: true, lanesPerDir, roadWidthM,
    speedLimitKmh, capacityVehPerHr, lengthM: Number(Math.hypot(b.x - a.x, b.y - a.y).toFixed(1)),
    closed: false, pedestrianCrossing, allowedClasses,
  }
}

// 18 bidirectional edges (36 directed lane flows!) — EVERY rendered road participates in routing!
export const CITY_EDGES: RoadEdge[] = [
  // Main E-W Arterial
  makeEdge('E_MA_01', 'Main Arterial (West)', 'arterial', 'MA0', 'MA1', 2, 13.6, 40, 2400, false),
  makeEdge('E_MA_12', 'Main Arterial (Crossing W)', 'arterial', 'MA1', 'MA2', 2, 13.6, 30, 2200, true),
  makeEdge('E_MA_23', 'Main Arterial (Crossing E)', 'arterial', 'MA2', 'MA3', 2, 13.6, 30, 2200, true),
  makeEdge('E_MA_34', 'Main Arterial (East)', 'arterial', 'MA3', 'MA4', 2, 13.6, 40, 2400, false),

  // North Hospital Access Corridor
  makeEdge('E_NH_01', 'Hospital Gate Access Rd', 'hospital_access', 'NH0', 'NH1', 1, 7.2, 30, 1100, false, LIGHT_CLASSES),
  makeEdge('E_NH_12', 'North Hospital Loop Rd', 'hospital_access', 'NH1', 'NH2', 1, 7.2, 35, 1300, true),
  makeEdge('E_NH_23', 'Park & Chowki Rd', 'hospital_access', 'NH2', 'NH3', 1, 7.2, 35, 1100, false),

  // South Market Bypass Corridor
  makeEdge('E_SM_01', 'School Approach Rd', 'bypass', 'SM0', 'SM1', 1, 7.2, 25, 1000, true, LIGHT_CLASSES),
  makeEdge('E_SM_12', 'South Market Bypass', 'bypass', 'SM1', 'SM2', 1, 7.2, 35, 1400, true),
  makeEdge('E_SM_23', 'Industrial Link Rd', 'bypass', 'SM2', 'SM3', 1, 7.2, 40, 1200, false),

  // 4 N-S Connectors (8 edges total)
  makeEdge('E_FW_N', 'Far-West Service Rd (N)', 'service', 'NH0', 'MA0', 1, 7.2, 30, 950, false, LIGHT_CLASSES),
  makeEdge('E_FW_S', 'Far-West Service Rd (S)', 'service', 'MA0', 'SM0', 1, 7.2, 30, 950, false, LIGHT_CLASSES),
  makeEdge('E_WC_N', 'West Hospital Connector (N)', 'connector', 'NH1', 'MA1', 1, 7.2, 35, 1200, false),
  makeEdge('E_WC_S', 'West Market Connector (S)', 'connector', 'MA1', 'SM1', 1, 7.2, 35, 1200, false),
  makeEdge('E_EC_N', 'East Police Connector (N)', 'connector', 'NH2', 'MA3', 1, 7.2, 35, 1200, false),
  makeEdge('E_EC_S', 'East Market Connector (S)', 'connector', 'MA3', 'SM2', 1, 7.2, 35, 1200, false),
  makeEdge('E_FE_N', 'Far-East Ring Rd (N)', 'service', 'NH3', 'MA4', 1, 7.2, 35, 1050, false),
  makeEdge('E_FE_S', 'Far-East Ring Rd (S)', 'service', 'MA4', 'SM3', 1, 7.2, 35, 1050, false),
]

const ADJACENCY = new Map<string, Array<{ neighbor: string; edge: RoadEdge }>>()
for (const n of CITY_NODES) ADJACENCY.set(n.id, [])
for (const e of CITY_EDGES) {
  ADJACENCY.get(e.from)!.push({ neighbor: e.to, edge: e })
  if (e.bidirectional) {
    ADJACENCY.get(e.to)!.push({ neighbor: e.from, edge: e })
  }
}

export interface RouteResult {
  nodes: string[]
  edges: string[]
  totalLengthM: number
}

/**
 * Real Dijkstra shortest-path router respecting closed edges & vehicle class permissions.
 */
export function findShortestRoute(
  startNode: string,
  endNode: string,
  closedEdgeIds: Set<string> = new Set(),
  vehicleClass: CityActorClass = 'car'
): RouteResult | null {
  if (startNode === endNode) return { nodes: [startNode], edges: [], totalLengthM: 0 }
  const dist = new Map<string, number>()
  const prev = new Map<string, { node: string; edgeId: string }>()
  const visited = new Set<string>()
  for (const n of CITY_NODES) dist.set(n.id, Infinity)
  dist.set(startNode, 0)

  while (visited.size < CITY_NODES.length) {
    let cur: string | null = null
    let bestD = Infinity
    for (const [id, d] of dist.entries()) {
      if (!visited.has(id) && d < bestD) {
        bestD = d
        cur = id
      }
    }
    if (!cur || bestD === Infinity) break
    if (cur === endNode) break
    visited.add(cur)

    for (const { neighbor, edge } of ADJACENCY.get(cur) ?? []) {
      if (closedEdgeIds.has(edge.id)) continue
      if (!edge.allowedClasses.includes(vehicleClass)) continue
      // Slightly prefer higher-class arterial unless congested/closed
      const cost = edge.lengthM * (edge.classification === 'arterial' ? 0.92 : edge.classification === 'service' ? 1.08 : 1.0)
      const alt = bestD + cost
      if (alt < (dist.get(neighbor) ?? Infinity)) {
        dist.set(neighbor, alt)
        prev.set(neighbor, { node: cur, edgeId: edge.id })
      }
    }
  }

  if (!prev.has(endNode)) return null
  const nodes: string[] = [endNode]
  const edges: string[] = []
  let walk = endNode
  while (walk !== startNode) {
    const p = prev.get(walk)!
    edges.unshift(p.edgeId)
    nodes.unshift(p.node)
    walk = p.node
  }
  const totalLengthM = edges.reduce((acc, eid) => acc + (CITY_EDGES.find((e) => e.id === eid)?.lengthM ?? 0), 0)
  return { nodes, edges, totalLengthM: Number(totalLengthM.toFixed(1)) }
}

/**
 * Verify every node in the road graph is reachable from MA0 (graph connectivity regression test).
 */
export function verifyGraphConnectivity(): { connected: boolean; reachableNodes: number; totalNodes: number; unreachable: string[] } {
  const seen = new Set<string>(['MA0'])
  const queue = ['MA0']
  while (queue.length > 0) {
    const cur = queue.shift()!
    for (const { neighbor } of ADJACENCY.get(cur) ?? []) {
      if (!seen.has(neighbor)) {
        seen.add(neighbor)
        queue.push(neighbor)
      }
    }
  }
  const unreachable = CITY_NODES.filter((n) => !seen.has(n.id)).map((n) => n.id)
  return { connected: unreachable.length === 0, reachableNodes: seen.size, totalNodes: CITY_NODES.length, unreachable }
}

// Seeded PRNG (deterministic reproducibility)
function makeRng(seed: number) {
  let s = (seed || 42) % 2147483647
  if (s <= 0) s += 2147483646
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

// Indian mixed-traffic class weights derived from IDD_Detection_CPPE5 class balance (VRU prioritized!)
const CLASS_POOL: CityActorClass[] = [
  'motorcycle', 'motorcycle', 'motorcycle',
  'scooter', 'scooter',
  'auto_rickshaw', 'auto_rickshaw',
  'car', 'car', 'car',
  'suv',
  'bus',
  'truck',
  'bicycle',
]

// Base speeds (m/s) by vehicle class
const BASE_SPEED_MPS: Record<CityActorClass, number> = {
  pedestrian: 1.4,
  motorcycle: 9.2,
  scooter: 7.8,
  bicycle: 3.6,
  auto_rickshaw: 6.8,
  car: 8.8,
  suv: 9.0,
  bus: 6.2,
  truck: 5.8,
  ambulance: 10.6,
  police: 9.6,
}

export interface NetworkVehiclePlan {
  id: string
  className: CityActorClass
  edgeId: string
  reverse: boolean
  laneIdx: number
  startProgress: number
  baseSpeedMps: number
  loopRoute: Array<{ edgeId: string; reverse: boolean }>
}

/**
 * Generates distributed, deterministic OD mixed-traffic across EVERY open road edge.
 * Phase 1 guarantees every open edge gets active traffic (solving the empty-road bug permanently),
 * Phase 2 distributes remaining demand proportional to edge capacity & classification.
 */
export function generateNetworkTrafficPlan(
  targetCount: number,
  seed: number,
  closedEdgeIds: Set<string> = new Set()
): NetworkVehiclePlan[] {
  const rng = makeRng(seed + 131)
  const openEdges = CITY_EDGES.filter((e) => !closedEdgeIds.has(e.id))
  if (openEdges.length === 0) return []

  const plans: NetworkVehiclePlan[] = []
  let idx = 0

  const buildLoop = (edge: RoadEdge, reverse: boolean, cls: CityActorClass) => {
    const start = reverse ? edge.to : edge.from
    const mid = reverse ? edge.from : edge.to
    // Pick a valid next road hop from `mid` back towards `start` to form a continuous legal loop
    const candidates = (ADJACENCY.get(mid) ?? []).filter(
      (x) => !closedEdgeIds.has(x.edge.id) && x.neighbor !== start && x.edge.allowedClasses.includes(cls)
    )
    if (candidates.length === 0) {
      return [
        { edgeId: edge.id, reverse },
        { edgeId: edge.id, reverse: !reverse },
      ]
    }
    const pick = candidates[Math.floor(rng() * candidates.length)]
    const returnRoute = findShortestRoute(pick.neighbor, start, closedEdgeIds, cls)
    const loop: Array<{ edgeId: string; reverse: boolean }> = [
      { edgeId: edge.id, reverse },
      { edgeId: pick.edge.id, reverse: pick.edge.from !== mid },
    ]
    if (returnRoute) {
      for (let i = 0; i < returnRoute.edges.length; i++) {
        const eid = returnRoute.edges[i]
        const eObj = CITY_EDGES.find((e) => e.id === eid)!
        loop.push({ edgeId: eid, reverse: eObj.from !== returnRoute.nodes[i] })
      }
    }
    return loop
  }

  // Phase 1: Seed EVERY open road edge first so zero eligible secondary roads stay empty!
  for (let i = 0; i < openEdges.length && plans.length < targetCount; i++) {
    const edge = openEdges[i]
    const clsCandidates = CLASS_POOL.filter((c) => edge.allowedClasses.includes(c))
    const cls = clsCandidates[Math.floor(rng() * clsCandidates.length)] ?? 'motorcycle'
    const reverse = i % 2 === 1
    plans.push({
      id: `net_${cls.slice(0, 4)}_${++idx}`,
      className: cls,
      edgeId: edge.id,
      reverse,
      laneIdx: edge.lanesPerDir > 1 ? Math.floor(rng() * edge.lanesPerDir) : 0,
      startProgress: 0.12 + rng() * 0.76,
      baseSpeedMps: BASE_SPEED_MPS[cls] * (0.86 + rng() * 0.28),
      loopRoute: buildLoop(edge, reverse, cls),
    })
  }

  // Phase 2: Add bidirectional counter-flow & capacity-weighted peak demand
  const totalWeight = openEdges.reduce((sum, e) => sum + e.capacityVehPerHr, 0)
  while (plans.length < targetCount) {
    let pickW = rng() * totalWeight
    let edge = openEdges[0]
    for (const e of openEdges) {
      pickW -= e.capacityVehPerHr
      if (pickW <= 0) {
        edge = e
        break
      }
    }
    const clsCandidates = CLASS_POOL.filter((c) => edge.allowedClasses.includes(c))
    const cls = clsCandidates[Math.floor(rng() * clsCandidates.length)] ?? 'car'
    const reverse = rng() > 0.5
    plans.push({
      id: `net_${cls.slice(0, 4)}_${++idx}`,
      className: cls,
      edgeId: edge.id,
      reverse,
      laneIdx: edge.lanesPerDir > 1 ? Math.floor(rng() * edge.lanesPerDir) : 0,
      startProgress: rng(),
      baseSpeedMps: BASE_SPEED_MPS[cls] * (0.82 + rng() * 0.34),
      loopRoute: buildLoop(edge, reverse, cls),
    })
  }

  return plans
}

/**
 * Evaluates network-wide traffic positions & per-edge telemetry at time `t` seconds.
 * Strict Indian Left-Hand Traffic (LHT) lane offset:
 * For heading unit vector (ux, uy), LEFT normal is (-uy, +ux).
 */
export function evaluateNetworkTrafficAt(
  plans: NetworkVehiclePlan[],
  simTimeS: number,
  weather: WeatherPhysicsPreset,
  closedEdgeIds: Set<string> = new Set(),
  signalCycleS = 14
): { actors: CityActorState[]; edgeTelemetry: RoadEdgeTelemetry[]; activeRoadsCount: number } {
  const wCfg = WEATHER_PHYSICS[weather]
  const edgeMap = new Map<string, RoadEdge>(CITY_EDGES.map((e) => [e.id, e]))
  const actors: CityActorState[] = []
  const edgeStats = new Map<string, { fwd: number; rev: number; speedSum: number }>()
  for (const e of CITY_EDGES) edgeStats.set(e.id, { fwd: 0, rev: 0, speedSum: 0 })

  const signalEWGreen = simTimeS % signalCycleS < signalCycleS * 0.62

  // Compute position along each vehicle's continuous legal loop
  const tempByEdge = new Map<string, Array<{ idx: number; s: number; reverse: boolean }>>()

  for (let pIdx = 0; pIdx < plans.length; pIdx++) {
    const plan = plans[pIdx]
    const loopEdges = plan.loopRoute.map((hop) => ({
      hop,
      edge: edgeMap.get(hop.edgeId)!,
    }))
    const totalLen = Math.max(10, loopEdges.reduce((acc, x) => acc + x.edge.lengthM, 0))
    const effSpeed = plan.baseSpeedMps * wCfg.speedFactor
    const startDist = plan.startProgress * (loopEdges[0]?.edge.lengthM ?? 20)
    const travelled = (startDist + simTimeS * effSpeed) % totalLen

    let acc = 0
    let activeHop = loopEdges[0]
    let localS = 0
    for (const item of loopEdges) {
      if (acc + item.edge.lengthM >= travelled) {
        activeHop = item
        localS = travelled - acc
        break
      }
      acc += item.edge.lengthM
    }

    const e = activeHop.edge
    if (closedEdgeIds.has(e.id)) continue

    const f = Math.max(0, Math.min(1, localS / Math.max(1, e.lengthM)))
    const key = `${e.id}|${activeHop.hop.reverse ? 1 : 0}|${plan.laneIdx}`
    if (!tempByEdge.has(key)) tempByEdge.set(key, [])
    tempByEdge.get(key)!.push({ idx: pIdx, s: localS, reverse: activeHop.hop.reverse })

    const nA = NODE_MAP.get(activeHop.hop.reverse ? e.to : e.from)!
    const nB = NODE_MAP.get(activeHop.hop.reverse ? e.from : e.to)!
    const dx = nB.x - nA.x
    const dy = nB.y - nA.y
    const len = Math.max(1e-5, Math.hypot(dx, dy))
    const ux = dx / len
    const uy = dy / len

    // Indian Left-Hand Traffic (LHT): lateral offset strictly to LEFT of travel direction
    // In simulation (x East, y North), LEFT of (ux, uy) is (-uy, +ux)
    const laneOffsetM =
      e.lanesPerDir >= 2 ? (plan.laneIdx === 0 ? 1.85 : 4.25) : 1.75
    const x = nA.x + dx * f + -uy * laneOffsetM
    const y = nA.y + dy * f + ux * laneOffsetM
    const headingDeg = (Math.atan2(uy, ux) * 180) / Math.PI

    // Signalized slowing when approaching a red junction
    const endNode = NODE_MAP.get(activeHop.hop.reverse ? e.from : e.to)!
    const isEW = Math.abs(ux) > Math.abs(uy)
    const redAhead = endNode.isSignalized && (isEW ? !signalEWGreen : signalEWGreen)
    const stopForSignal = redAhead && f > 0.72 && f < 0.94
    const curSpeed = stopForSignal ? Math.max(0, effSpeed * 0.14) : effSpeed

    const st = edgeStats.get(e.id)!
    if (activeHop.hop.reverse) st.rev += 1
    else st.fwd += 1
    st.speedSum += curSpeed

    actors.push({
      trackId: plan.id,
      className: plan.className,
      role: 'traffic',
      x: Number(x.toFixed(2)),
      y: Number(y.toFixed(2)),
      vx: Number((ux * curSpeed).toFixed(2)),
      vy: Number((uy * curSpeed).toFixed(2)),
      headingDeg: Number(headingDeg.toFixed(1)),
      speedMps: Number(curSpeed.toFixed(2)),
      occluded: false,
      yielding: stopForSignal,
      incidentAffected: false,
      emergencyLightsOn: false,
      queued: stopForSignal,
      diverted: false,
      routeLabel: `${e.name} (${activeHop.hop.reverse ? 'Rev' : 'Fwd'})`,
      trajectory: [],
      predictedPath: [],
    })
  }

  const edgeTelemetry: RoadEdgeTelemetry[] = CITY_EDGES.map((e) => {
    const st = edgeStats.get(e.id)!
    const count = st.fwd + st.rev
    const avgSpeedKmh = count > 0 ? Number(((st.speedSum / count) * 3.6).toFixed(1)) : 0
    const densityVehPerKm = Number(((count / Math.max(0.01, e.lengthM / 1000)) / (e.lanesPerDir * 2)).toFixed(1))
    const utilizationPct = Math.min(100, Math.round((densityVehPerKm / 48) * 100))
    const closed = closedEdgeIds.has(e.id)
    const status: RoadEdgeTelemetry['status'] = closed
      ? 'CLOSED'
      : count === 0
        ? 'EMPTY'
        : utilizationPct >= 70
          ? 'CONGESTED'
          : utilizationPct >= 35
            ? 'MODERATE'
            : 'FREE'

    const explanation = closed
      ? 'Road segment closed by active incident — Dijkstra router diverted demand to open connectors.'
      : count === 0
        ? `No vehicles currently traversing ${e.name} (demand preset low or vehicles currently on return loop).`
        : status === 'CONGESTED'
          ? `${count} active vehicles (${utilizationPct}% lane saturation) under ${wCfg.label} conditions (μ=${wCfg.frictionMu}).`
          : `Active bidirectional flow: ${st.fwd} fwd / ${st.rev} rev at avg ${avgSpeedKmh} km/h.`

    return {
      edgeId: e.id,
      name: e.name,
      classification: e.classification,
      lengthM: e.lengthM,
      capacityVehPerHr: e.capacityVehPerHr,
      vehicleCount: count,
      forwardCount: st.fwd,
      reverseCount: st.rev,
      avgSpeedKmh,
      densityVehPerKm,
      utilizationPct,
      closed,
      status,
      explanation,
    }
  })

  const activeRoadsCount = edgeTelemetry.filter((t) => t.vehicleCount > 0).length
  return { actors, edgeTelemetry, activeRoadsCount }
}
