'use client'

import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { VisibilityCondition } from '@/lib/digital-twin-engine'

export type CameraPreset =
  | 'iso_sumo'
  | 'street_crossing'
  | 'driver_hud'
  | 'top_down'
  | 'mumbai_cctv'
  | 'free_orbit'

export interface Twin3DActor {
  trackId: string
  className: string
  x: number
  y: number
  headingDeg: number
  speedMps: number
  trajectory: Array<[number, number]>
  predictedPath: Array<{ horizonS: number; x: number; y: number }>
  occluded: boolean
}

export interface DigitalTwin3DProps {
  actors: Twin3DActor[]
  crossingX: number
  ewPhase: 'GREEN' | 'YELLOW' | 'RED'
  conflictDetected: boolean
  riskState: string
  ttcSeconds: number | null
  petSeconds: number | null
  visibility: VisibilityCondition
  occlusionEnabled: boolean
  cameraFailure: boolean
  simTimeS: number
  cameraPreset: CameraPreset
  showTrajectories: boolean
  showPredictedPaths: boolean
  showSignalCones: boolean
  showRelationColors: boolean
  selectedTrackId?: string | null
  onSelectTrack?: (id: string) => void
}

// Convert simulation (x, y) metres (road along X, crossing along Y) to Three.js (X, Y-up, Z)
function toThree(x: number, y: number, crossingX: number): [number, number] {
  return [x - crossingX, -y]
}

function buildVehicleMesh(cls: string, isEgo: boolean, isRelevant: boolean, useRelation: boolean, darkHud: boolean): THREE.Group {
  const g = new THREE.Group()

  const relColor = isEgo ? 0x22d3ee : isRelevant ? 0xfacc15 : 0x16a34a
  const bodyColor = useRelation
    ? relColor
    : cls === 'motorcycle'
      ? 0xef4444
      : cls === 'auto_rickshaw'
        ? 0x15803d
        : cls === 'bus'
          ? 0x16a34a
          : cls === 'bicycle'
            ? 0x22c55e
            : cls === 'car'
              ? 0x3b82f6
              : 0xf97316

  if (darkHud) {
    const h = cls === 'pedestrian' ? 1.75 : cls === 'bus' ? 3.0 : cls === 'car' ? 1.5 : 1.35
    const r = cls === 'pedestrian' ? 0.55 : cls === 'motorcycle' ? 1.1 : 2.1
    const wireCol = cls === 'pedestrian' ? 0xfbbf24 : isEgo ? 0x38bdf8 : 0x94a3b8
    if (cls === 'pedestrian') {
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, h, 14, 1, true),
        new THREE.MeshBasicMaterial({ color: wireCol, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
      )
      cyl.position.y = h / 2
      g.add(cyl)
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(r * 1.9, h, r * 1.9)),
        new THREE.LineBasicMaterial({ color: wireCol })
      )
      edges.position.y = h / 2
      g.add(edges)
    } else {
      const box = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(cls === 'bus' ? 10.2 : cls === 'car' ? 4.4 : 2.2, h, cls === 'bus' ? 2.4 : cls === 'car' ? 1.85 : 0.9)),
        new THREE.LineBasicMaterial({ color: wireCol })
      )
      box.position.y = h / 2
      g.add(box)
    }
    return g
  }

  if (cls === 'pedestrian') {
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.18, 0.85, 10),
      new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.65 })
    )
    torso.position.y = 0.95
    torso.castShadow = true
    g.add(torso)
    const legs = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.14, 0.55, 8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 })
    )
    legs.position.y = 0.28
    g.add(legs)
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.6 })
    )
    head.position.y = 1.56
    head.castShadow = true
    g.add(head)
    return g
  }

  if (cls === 'motorcycle' || cls === 'bicycle') {
    const len = cls === 'motorcycle' ? 2.1 : 1.8
    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.14, 12)
    wheelGeo.rotateX(Math.PI / 2)
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 })
    for (const wx of [-len * 0.34, len * 0.34]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat)
      w.position.set(wx, 0.32, 0)
      g.add(w)
    }
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(len * 0.78, 0.38, cls === 'motorcycle' ? 0.42 : 0.18),
      new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.4, metalness: 0.3 })
    )
    frame.position.y = 0.62
    frame.castShadow = true
    g.add(frame)
    // Rider (associated with same track ID — prevents double counting!)
    const rider = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.72, 0.46),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 })
    )
    rider.position.set(-0.08, 1.12, 0)
    rider.castShadow = true
    g.add(rider)
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 10),
      new THREE.MeshStandardMaterial({ color: cls === 'motorcycle' ? 0xf8fafc : 0x22c55e, roughness: 0.3 })
    )
    helmet.position.set(-0.05, 1.62, 0)
    g.add(helmet)
    // Headlamp & brake light
    const headLight = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfef9c3 }))
    headLight.position.set(len * 0.44, 0.72, 0)
    g.add(headLight)
    const tailLight = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2222 }))
    tailLight.position.set(-len * 0.44, 0.68, 0)
    g.add(tailLight)
    return g
  }

  if (cls === 'auto_rickshaw') {
    // Iconic Indian green-and-yellow auto-rickshaw (Image 9)
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.75, 1.32),
      new THREE.MeshStandardMaterial({ color: useRelation ? relColor : 0x15803d, roughness: 0.5 })
    )
    base.position.y = 0.62
    base.castShadow = true
    g.add(base)
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.85, 1.30),
      new THREE.MeshStandardMaterial({ color: useRelation ? relColor : 0xfacc15, roughness: 0.55 })
    )
    canopy.position.set(-0.18, 1.4, 0)
    canopy.castShadow = true
    g.add(canopy)
    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.65, 1.05),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.5 })
    )
    windshield.position.set(0.92, 1.25, 0)
    g.add(windshield)
    const wGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.14, 10)
    wGeo.rotateX(Math.PI / 2)
    const wMat = new THREE.MeshStandardMaterial({ color: 0x111827 })
    for (const [wx, wz] of [[0.95, 0], [-0.85, -0.58], [-0.85, 0.58]]) {
      const w = new THREE.Mesh(wGeo, wMat)
      w.position.set(wx, 0.24, wz)
      g.add(w)
    }
    return g
  }

  if (cls === 'bus') {
    // Iconic Indian green city bus (Image 9)
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(10.2, 2.55, 2.45),
      new THREE.MeshStandardMaterial({ color: useRelation ? relColor : 0x16a34a, roughness: 0.45 })
    )
    body.position.y = 1.65
    body.castShadow = true
    g.add(body)
    const winBand = new THREE.Mesh(
      new THREE.BoxGeometry(9.6, 0.9, 2.5),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.15, metalness: 0.6 })
    )
    winBand.position.y = 2.05
    g.add(winBand)
    const wGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.3, 12)
    wGeo.rotateX(Math.PI / 2)
    const wMat = new THREE.MeshStandardMaterial({ color: 0x111827 })
    for (const wx of [-3.3, 3.3]) {
      for (const wz of [-1.2, 1.2]) {
        const w = new THREE.Mesh(wGeo, wMat)
        w.position.set(wx, 0.45, wz)
        g.add(w)
      }
    }
    return g
  }

  // Car / Taxi
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(4.35, 0.72, 1.82),
    new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.35, metalness: 0.35 })
  )
  base.position.y = 0.62
  base.castShadow = true
  g.add(base)
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(2.35, 0.68, 1.66),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2, metalness: 0.5 })
  )
  cabin.position.set(-0.2, 1.32, 0)
  cabin.castShadow = true
  g.add(cabin)
  const wGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10)
  wGeo.rotateX(Math.PI / 2)
  const wMat = new THREE.MeshStandardMaterial({ color: 0x111827 })
  for (const wx of [-1.35, 1.35]) {
    for (const wz of [-0.9, 0.9]) {
      const w = new THREE.Mesh(wGeo, wMat)
      w.position.set(wx, 0.32, wz)
      g.add(w)
    }
  }
  // Brake / rear red lights (Image 1 & 4)
  for (const wz of [-0.62, 0.62]) {
    const tl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2b2b }))
    tl.position.set(-2.2, 0.66, wz)
    g.add(tl)
  }
  return g
}

export function DigitalTwin3D({
  actors,
  crossingX,
  ewPhase,
  conflictDetected,
  riskState,
  ttcSeconds,
  petSeconds,
  visibility,
  occlusionEnabled,
  cameraFailure,
  simTimeS,
  cameraPreset,
  showTrajectories,
  showPredictedPaths,
  showSignalCones,
  showRelationColors,
  selectedTrackId,
}: DigitalTwin3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [webglError, setWebglError] = useState<string | null>(null)

  const sceneRef = useRef<{
    renderer: THREE.WebGLRenderer
    scene: THREE.Scene
    camera: THREE.PerspectiveCamera
    controls: OrbitControls
    actorsGroup: THREE.Group
    overlayGroup: THREE.Group
    signalCones: THREE.Mesh[]
    beaconMats: THREE.MeshBasicMaterial[]
    stopBarEW: THREE.Mesh
    stopBarNS: THREE.Mesh
    conflictZoneMesh: THREE.Mesh
    occlusionMesh: THREE.Mesh
    skyColor: THREE.Color
    ambientLight: THREE.AmbientLight
    dirLight: THREE.DirectionalLight
    rainPoints: THREE.Points
    buildingsGroup: THREE.Group
    roadMat: THREE.MeshStandardMaterial
    groundMat: THREE.MeshStandardMaterial
  } | null>(null)

  // Initialize Three.js WebGL scene once
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const width = el.clientWidth || 920
    const height = el.clientHeight || 430

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    } catch {
      const t = window.setTimeout(() => setWebglError('WebGL unavailable in this browser; switch to 2.5D schematic view.'), 0)
      return () => window.clearTimeout(t)
    }
    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    el.innerHTML = ''
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const skyColor = new THREE.Color(0xcbd5e1)
    scene.background = skyColor
    scene.fog = new THREE.Fog(0xcbd5e1, 55, 165)

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.2, 260)
    camera.position.set(-28, 22, 34)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.maxPolarAngle = Math.PI / 2 - 0.04
    controls.minDistance = 6
    controls.maxDistance = 120
    controls.target.set(0, 0.8, 0)

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.78)
    scene.add(ambientLight)
    const dirLight = new THREE.DirectionalLight(0xfff7ed, 1.05)
    dirLight.position.set(24, 38, 22)
    dirLight.castShadow = true
    dirLight.shadow.mapSize.set(1024, 1024)
    dirLight.shadow.camera.left = -45
    dirLight.shadow.camera.right = 45
    dirLight.shadow.camera.top = 35
    dirLight.shadow.camera.bottom = -35
    scene.add(dirLight)

    // Ground plane
    const groundMat = new THREE.MeshStandardMaterial({ color: 0xb7c2b0, roughness: 0.95 })
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 140), groundMat)
    ground.rotation.x = -Math.PI / 2
    ground.receiveShadow = true
    scene.add(ground)

    // Main E-W Indian urban asphalt carriageway (13.6m wide)
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.88 })
    const road = new THREE.Mesh(new THREE.PlaneGeometry(120, 13.6), roadMat)
    road.rotation.x = -Math.PI / 2
    road.position.y = 0.02
    road.receiveShadow = true
    scene.add(road)

    // N-S pedestrian footpath & crosswalk corridor
    const footpathMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.9 })
    const nsWalk = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 48), footpathMat)
    nsWalk.rotation.x = -Math.PI / 2
    nsWalk.position.y = 0.015
    nsWalk.receiveShadow = true
    scene.add(nsWalk)

    // Black & yellow Indian kerbstones along E-W road (Image 9)
    for (let i = -24; i <= 24; i++) {
      if (Math.abs(i) < 2) continue
      const kCol = Math.abs(i) % 2 === 0 ? 0xfacc15 : 0x1e293b
      const kMat = new THREE.MeshStandardMaterial({ color: kCol, roughness: 0.8 })
      for (const kz of [-7.0, 7.0]) {
        const k = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, 0.42), kMat)
        k.position.set(i * 2.0, 0.11, kz)
        scene.add(k)
      }
    }

    // Center median double yellow line & dashed lane lines
    const yMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    const wMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc })
    for (const segX of [-30, 30]) {
      const mLine = new THREE.Mesh(new THREE.PlaneGeometry(52, 0.22), yMat)
      mLine.rotation.x = -Math.PI / 2
      mLine.position.set(segX, 0.04, 0)
      scene.add(mLine)
    }
    for (let x = -52; x <= 52; x += 7) {
      if (Math.abs(x) < 5) continue
      for (const z of [-3.4, 3.4]) {
        const dLine = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.16), wMat)
        dLine.rotation.x = -Math.PI / 2
        dLine.position.set(x, 0.04, z)
        scene.add(dLine)
      }
    }

    // Zebra Crosswalk Stripes (Images 2, 4, 7, 9)
    for (let z = -5.8; z <= 5.8; z += 1.35) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.68), wMat)
      stripe.rotation.x = -Math.PI / 2
      stripe.position.set(0, 0.045, z)
      scene.add(stripe)
    }

    // Stop bars (green/red SUMO style — Images 4 & 7)
    const stopBarEW = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 6.6), new THREE.MeshBasicMaterial({ color: 0x22c55e }))
    stopBarEW.rotation.x = -Math.PI / 2
    stopBarEW.position.set(-4.2, 0.055, 3.3)
    scene.add(stopBarEW)

    const stopBarNS = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 6.6), new THREE.MeshBasicMaterial({ color: 0xef4444 }))
    stopBarNS.rotation.x = -Math.PI / 2
    stopBarNS.position.set(4.2, 0.055, -3.3)
    scene.add(stopBarNS)

    // Conflict zone highlight plane
    const conflictZoneMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(6.4, 12.2),
      new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.14, side: THREE.DoubleSide })
    )
    conflictZoneMesh.rotation.x = -Math.PI / 2
    conflictZoneMesh.position.set(0, 0.05, 0)
    scene.add(conflictZoneMesh)

    // Bus occlusion zone cube (S05 / S08)
    const occlusionMesh = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 2.2, 3.8),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.22, wireframe: false })
    )
    occlusionMesh.position.set(-3.0, 1.1, 3.2)
    occlusionMesh.visible = false
    scene.add(occlusionMesh)

    // Gantry traffic signal poles + glowing 3D signal light cones (Image 1!)
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.5 })
    const signalCones: THREE.Mesh[] = []
    for (const [px, pz, isEW] of [[-4.8, 7.6, true], [4.8, -7.6, false], [4.8, 7.6, true], [-4.8, -7.6, false]] as Array<[number, number, boolean]>) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 6.2, 10), poleMat)
      pole.position.set(px, 3.1, pz)
      pole.castShadow = true
      scene.add(pole)
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.4, 0.45), new THREE.MeshStandardMaterial({ color: 0x0f172a }))
      head.position.set(px, 5.6, pz)
      scene.add(head)
      // Translucent SUMO openMobility signal cone (Image 1!)
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(1.75, 4.2, 16, 1, true),
        new THREE.MeshBasicMaterial({ color: isEW ? 0x22c55e : 0xef4444, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
      )
      cone.position.set(px, 3.4, pz)
      cone.userData = { isEW }
      scene.add(cone)
      signalCones.push(cone)
    }

    // V2X Roadside Edge Unit, Multi-Modal Camera & Solar Flashing Pedestrian Signs (concept visual layer — SIMULATED)
    const beaconMats: THREE.MeshBasicMaterial[] = []
    const edgePole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 7.2, 10), poleMat)
    edgePole.position.set(-7.6, 3.6, 7.8)
    edgePole.castShadow = true
    scene.add(edgePole)
    const edgeCabinet = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 1.15, 0.45),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.4, roughness: 0.4 })
    )
    edgeCabinet.position.set(-7.6, 1.8, 7.45)
    scene.add(edgeCabinet)
    const edgeLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x06b6d4 })
    )
    edgeLed.position.set(-7.6, 2.2, 7.2)
    scene.add(edgeLed)
    // Camera mast arm & multi-modal dome
    const camArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 2.6), poleMat)
    camArm.position.set(-7.6, 5.9, 6.5)
    scene.add(camArm)
    const camDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.3, roughness: 0.2 })
    )
    camDome.position.set(-7.6, 5.65, 5.3)
    scene.add(camDome)
    // V2X antenna mast
    const v2xAntenna = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.06, 1.1, 8),
      new THREE.MeshStandardMaterial({ color: 0x0f172a })
    )
    v2xAntenna.position.set(-7.6, 7.7, 7.8)
    scene.add(v2xAntenna)
    // Solar-powered flashing pedestrian crossing signs (left & right approach)
    for (const [sx, sz] of [[-8.6, 5.2], [5.8, -6.2]] as Array<[number, number]>) {
      const sPole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 3.4, 8), poleMat)
      sPole.position.set(sx, 1.7, sz)
      scene.add(sPole)
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.06, 0.55),
        new THREE.MeshStandardMaterial({ color: 0x1e3a8a, metalness: 0.7, roughness: 0.25 })
      )
      panel.position.set(sx, 3.5, sz)
      panel.rotation.x = 0.45
      scene.add(panel)
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 0.75, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
      )
      sign.position.set(sx, 2.55, sz)
      sign.rotation.z = Math.PI / 4
      scene.add(sign)
      const bMat = new THREE.MeshBasicMaterial({ color: 0x475569 })
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), bMat)
      beacon.position.set(sx, 1.95, sz)
      scene.add(beacon)
      beaconMats.push(bMat)
    }

    // Urban buildings & trees around intersection (Image 1 & 2)
    const buildingsGroup = new THREE.Group()
    const bConfigs: Array<[number, number, number, number, number, number]> = [
      [-22, -20, 14, 15, 10, 0xc8bfa8],
      [-6, -24, 10, 21, 9, 0x9faab7],
      [18, -22, 16, 17, 11, 0xd6cfc2],
      [-24, 21, 15, 11, 10, 0xb8c0cc],
      [20, 22, 14, 13, 10, 0xc9c2b2],
    ]
    for (const [bx, bz, bw, bh, bd, bCol] of bConfigs) {
      const bm = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, bd),
        new THREE.MeshStandardMaterial({ color: bCol, roughness: 0.82 })
      )
      bm.position.set(bx, bh / 2, bz)
      bm.castShadow = true
      bm.receiveShadow = true
      buildingsGroup.add(bm)
    }
    // Trees
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 })
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f7d42, roughness: 0.8 })
    for (const [tx, tz] of [[-12, -10.5], [12, -10.5], [-13, 10.5], [13, 10.5], [26, 11], [-26, -11]]) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 2.2, 8), trunkMat)
      trunk.position.set(tx, 1.1, tz)
      buildingsGroup.add(trunk)
      const crown = new THREE.Mesh(new THREE.SphereGeometry(1.75, 10, 10), leafMat)
      crown.position.set(tx, 3.3, tz)
      crown.castShadow = true
      buildingsGroup.add(crown)
    }
    scene.add(buildingsGroup)

    // Rain particle system (S08 / S12)
    const rainGeo = new THREE.BufferGeometry()
    const rainCount = 480
    const rPos = new Float32Array(rainCount * 3)
    for (let i = 0; i < rainCount; i++) {
      rPos[i * 3] = (Math.random() - 0.5) * 90
      rPos[i * 3 + 1] = Math.random() * 26
      rPos[i * 3 + 2] = (Math.random() - 0.5) * 60
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3))
    const rainPoints = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({ color: 0xe2e8f0, size: 0.22, transparent: true, opacity: 0.65 })
    )
    rainPoints.visible = false
    scene.add(rainPoints)

    const actorsGroup = new THREE.Group()
    const overlayGroup = new THREE.Group()
    scene.add(actorsGroup)
    scene.add(overlayGroup)

    sceneRef.current = {
      renderer,
      scene,
      camera,
      controls,
      actorsGroup,
      overlayGroup,
      signalCones,
      beaconMats,
      stopBarEW,
      stopBarNS,
      conflictZoneMesh,
      occlusionMesh,
      skyColor,
      ambientLight,
      dirLight,
      rainPoints,
      buildingsGroup,
      roadMat,
      groundMat,
    }

    let rafId = 0
    const animate = () => {
      rafId = requestAnimationFrame(animate)
      controls.update()
      if (rainPoints.visible) {
        const attr = rainGeo.getAttribute('position') as THREE.BufferAttribute
        for (let i = 0; i < rainCount; i++) {
          let ry = attr.getY(i) - 0.55
          if (ry < 0) ry = 25
          attr.setY(i, ry)
        }
        attr.needsUpdate = true
      }
      renderer.render(scene, camera)
    }
    animate()

    const ro = new ResizeObserver(() => {
      const w = el.clientWidth || 920
      const h = el.clientHeight || 430
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    })
    ro.observe(el)

    return () => {
      cancelAnimationFrame(rafId)
      ro.disconnect()
      controls.dispose()
      renderer.dispose()
      sceneRef.current = null
    }
  }, [])

  // Update camera preset cleanly (matches all uploaded reference views!)
  useEffect(() => {
    const s = sceneRef.current
    if (!s) return
    const { camera, controls } = s
    switch (cameraPreset) {
      case 'iso_sumo': // Image 1
        camera.position.set(-28, 22, 32)
        controls.target.set(0, 1.0, 0)
        break
      case 'street_crossing': // Image 2 & 9
        camera.position.set(-16, 4.6, 15.5)
        controls.target.set(2, 1.4, -2)
        break
      case 'driver_hud': // Image 3 (Applied Intuition)
        camera.position.set(-18, 2.2, 0.2)
        controls.target.set(4, 1.1, 0)
        break
      case 'top_down': // Image 4 & 7 (co4e SUMO)
        camera.position.set(0.01, 42, 0.01)
        controls.target.set(0, 0, 0)
        break
      case 'mumbai_cctv': // Image 12 (WRI Mumbai)
        camera.position.set(24, 16, 22)
        controls.target.set(0, 0.8, 0)
        break
      case 'free_orbit':
        break
    }
    controls.update()
  }, [cameraPreset])

  // Update actors, overlays, signals, lighting, and weather every frame
  useEffect(() => {
    const s = sceneRef.current
    if (!s) return
    const darkHud = cameraPreset === 'driver_hud'
    const isNight = visibility === 'NIGHT_LOW_LIGHT' || darkHud
    const isRain = visibility === 'HEAVY_RAIN'

    // Atmosphere & visibility
    if (darkHud) {
      s.scene.background = new THREE.Color(0x0a0d12)
      s.scene.fog = new THREE.Fog(0x0a0d12, 30, 90)
      s.roadMat.color.setHex(0x111827)
      s.groundMat.color.setHex(0x0b0f17)
      s.ambientLight.intensity = 0.5
      s.dirLight.intensity = 0.4
      s.buildingsGroup.visible = false
    } else if (isNight) {
      s.scene.background = new THREE.Color(0x0f172a)
      s.scene.fog = new THREE.Fog(0x0f172a, 28, 85)
      s.roadMat.color.setHex(0x27303f)
      s.groundMat.color.setHex(0x1e293b)
      s.ambientLight.intensity = 0.34
      s.dirLight.intensity = 0.45
      s.buildingsGroup.visible = true
    } else if (isRain) {
      s.scene.background = new THREE.Color(0x7c8e9e)
      s.scene.fog = new THREE.Fog(0x7c8e9e, 24, 80)
      s.roadMat.color.setHex(0x374151)
      s.groundMat.color.setHex(0x6e7d71)
      s.ambientLight.intensity = 0.62
      s.dirLight.intensity = 0.55
      s.buildingsGroup.visible = true
    } else {
      s.scene.background = new THREE.Color(0xcbd5e1)
      s.scene.fog = new THREE.Fog(0xcbd5e1, 55, 165)
      s.roadMat.color.setHex(0x4b5563)
      s.groundMat.color.setHex(0xb7c2b0)
      s.ambientLight.intensity = 0.78
      s.dirLight.intensity = 1.05
      s.buildingsGroup.visible = true
    }
    s.rainPoints.visible = isRain && !darkHud

    // Traffic signal colors & translucent glowing cones (Image 1)
    const ewCol = ewPhase === 'GREEN' ? 0x22c55e : ewPhase === 'YELLOW' ? 0xeab308 : 0xef4444
    const nsCol = ewPhase === 'RED' ? 0x22c55e : 0xef4444
    ;(s.stopBarEW.material as THREE.MeshBasicMaterial).color.setHex(ewCol)
    ;(s.stopBarNS.material as THREE.MeshBasicMaterial).color.setHex(nsCol)
    s.signalCones.forEach((cone) => {
      const mat = cone.material as THREE.MeshBasicMaterial
      mat.color.setHex(cone.userData.isEW ? ewCol : nsCol)
      mat.opacity = showSignalCones && !darkHud ? 0.28 : 0.0
    })

    // Conflict zone & bus occlusion zone
    const czMat = s.conflictZoneMesh.material as THREE.MeshBasicMaterial
    czMat.color.setHex(conflictDetected ? 0xef4444 : riskState === 'CAUTION' ? 0xf59e0b : 0x0ea5e9)
    czMat.opacity = conflictDetected ? 0.28 : 0.12
    s.occlusionMesh.visible = occlusionEnabled

    // Solar-powered flashing pedestrian crossing beacons (concept V2X hardware layer — SIMULATED)
    s.beaconMats.forEach((bMat) => {
      if (conflictDetected) {
        bMat.color.setHex(0xfef08a)
      } else if (riskState === 'CAUTION') {
        bMat.color.setHex(0xf59e0b)
      } else {
        bMat.color.setHex(0x475569)
      }
    })

    // Rebuild dynamic actor meshes & trajectory lines cleanly
    const disposeGroup = (grp: THREE.Group) => {
      while (grp.children.length > 0) {
        const obj = grp.children[0]
        grp.remove(obj)
        obj.traverse((child) => {
          const m = child as THREE.Mesh
          if (m.geometry) m.geometry.dispose()
          if (m.material) {
            if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose())
            else m.material.dispose()
          }
        })
      }
    }
    disposeGroup(s.actorsGroup)
    disposeGroup(s.overlayGroup)

    const egoActor = actors.find((a) => a.className === 'motorcycle') ?? actors[0]
    for (const a of actors) {
      const isEgo = Boolean(egoActor && a.trackId === egoActor.trackId)
      const isRel = a.className === 'pedestrian' || (selectedTrackId === a.trackId)
      const mesh = buildVehicleMesh(a.className, isEgo, isRel, showRelationColors, darkHud)
      const [tx, tz] = toThree(a.x, a.y, crossingX)
      mesh.position.set(tx, 0, tz)
      mesh.rotation.y = (a.headingDeg * Math.PI) / 180
      s.actorsGroup.add(mesh)

      // Past trajectory line
      if (showTrajectories && a.trajectory.length >= 2) {
        const pts = a.trajectory.map(([px, py]) => {
          const [lx, lz] = toThree(px, py, crossingX)
          return new THREE.Vector3(lx, 0.12, lz)
        })
        const lGeo = new THREE.BufferGeometry().setFromPoints(pts)
        const lCol = a.className === 'motorcycle' ? 0xef4444 : a.className === 'pedestrian' ? 0xf97316 : 0x38bdf8
        s.overlayGroup.add(new THREE.Line(lGeo, new THREE.LineBasicMaterial({ color: lCol })))
      }

      // Predicted trajectory dashed line
      if (showPredictedPaths && a.predictedPath.length >= 1) {
        const pts = [new THREE.Vector3(tx, 0.16, tz), ...a.predictedPath.map((p) => {
          const [lx, lz] = toThree(p.x, p.y, crossingX)
          return new THREE.Vector3(lx, 0.16, lz)
        })]
        const pGeo = new THREE.BufferGeometry().setFromPoints(pts)
        const pCol = conflictDetected && (a.className === 'motorcycle' || a.className === 'pedestrian') ? 0xef4444 : 0xfacc15
        s.overlayGroup.add(new THREE.Line(pGeo, new THREE.LineBasicMaterial({ color: pCol })))
      }
    }

    // Predicted Impact Crosshair Ring (Image 3: Applied Intuition!)
    if (conflictDetected) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.1, 1.55, 24),
        new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
      )
      ring.rotation.x = -Math.PI / 2
      ring.position.set(0, 0.18, 0)
      s.overlayGroup.add(ring)
    }

    // Move Driver HUD camera dynamically behind approaching motorcycle (Image 3!)
    if (darkHud && egoActor) {
      const [ex, ez] = toThree(egoActor.x, egoActor.y, crossingX)
      s.camera.position.set(Math.min(-6, ex - 4.5), 2.1, ez + 0.1)
      s.controls.target.set(Math.max(2, ex + 14), 1.0, ez)
      s.controls.update()
    }
  }, [actors, crossingX, ewPhase, conflictDetected, riskState, visibility, occlusionEnabled, cameraPreset, showTrajectories, showPredictedPaths, showSignalCones, showRelationColors, selectedTrackId])

  if (webglError) {
    return (
      <div className="flex h-[400px] items-center justify-center bg-slate-900 p-6 text-center text-sm text-amber-300">
        {webglError}
      </div>
    )
  }

  return (
    <div className="relative h-[430px] w-full overflow-hidden bg-slate-900">
      <div ref={containerRef} className="h-full w-full" />

      {/* Driver / Ego HUD Overlay + Simulated V2X Advisory ("PEDESTRIAN AHEAD") */}
      {(cameraPreset === 'driver_hud' || (cameraPreset === 'street_crossing' && conflictDetected)) && (
        <div className="pointer-events-none absolute inset-0 p-4">
          {cameraPreset === 'driver_hud' && (
            <div className="inline-block rounded-lg border border-red-500/80 bg-red-950/75 px-4 py-2 backdrop-blur">
              <div className="text-[11px] font-medium text-red-200">Time to Collision</div>
              <div className="font-mono text-2xl font-extrabold text-red-400">
                {ttcSeconds !== null ? `${ttcSeconds.toFixed(1)}s` : 'SAFE'}
              </div>
            </div>
          )}
          {conflictDetected && (
            <div className="mt-3 ml-1 w-fit rounded-lg border border-amber-400 bg-amber-950/85 px-3.5 py-2 text-xs text-amber-100 shadow-lg backdrop-blur">
              <div className="flex items-center gap-2 font-extrabold tracking-wide text-amber-300">
                <span>⚠ PEDESTRIAN AHEAD</span>
                <span className="rounded bg-amber-500/25 px-1.5 py-0.5 font-mono text-[9px] text-amber-200">
                  SIMULATED V2X
                </span>
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-amber-200">
                {petSeconds !== null ? `PET ${petSeconds.toFixed(2)}s · ` : ''}Solar beacon active (simulation) · Predicted conflict zone highlighted
              </div>
            </div>
          )}
        </div>
      )}

      {/* Glass Corridor Telemetry Overlay (matching Image 14!) */}
      <div className="pointer-events-none absolute top-3 right-3 rounded-xl border border-white/15 bg-slate-950/70 px-3 py-2 font-mono text-[10px] text-slate-200 backdrop-blur">
        <div>t = <strong className="text-sky-300">{simTimeS.toFixed(1)}s</strong> · {visibility.replace(/_/g, ' ')}</div>
        <div>Agents: <strong>{actors.length}</strong> · View: <strong className="uppercase">{cameraPreset.replace('_', ' ')}</strong></div>
        {cameraPreset === 'top_down' && (
          <div className="mt-1 flex items-center gap-1.5">
            <span className="inline-block h-1 w-10 bg-white" /> <span>≈10m</span>
          </div>
        )}
      </div>

      {/* Camera Failure Overlay (S11 / S14 / S22) */}
      {cameraFailure && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 p-6 text-center backdrop-blur-sm">
          <div className="font-mono text-2xl font-extrabold text-red-400">CAMERA / SENSOR DEGRADED</div>
          <p className="mt-2 max-w-md text-xs text-slate-300">Automated TTC collision warnings suppressed until calibration / feed health is restored.</p>
        </div>
      )}
    </div>
  )
}
