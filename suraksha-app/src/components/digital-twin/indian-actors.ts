'use client'

import * as THREE from 'three'
import type { PbrTextureBundle } from './pbr-textures'

// Articulated, animated, pooled 3D Indian road-user rigs.
// Every actor faces local +X so rotation.y = (headingDeg * Math.PI) / 180 matches
// simulation velocity vectors exactly without changing TTC/PET math.

export interface ActorRigState {
  x: number
  y: number
  headingDeg: number
  speedMps: number
  occluded: boolean
  yielding?: boolean
  incidentAffected?: boolean
  emergencyLightsOn?: boolean
}

export interface ActorRig {
  root: THREE.Group
  className: string
  rigKey: string
  wheels: THREE.Object3D[]
  wheelRadius: number
  leftLeg?: THREE.Object3D
  rightLeg?: THREE.Object3D
  leftArm?: THREE.Object3D
  rightArm?: THREE.Object3D
  torso?: THREE.Object3D
  headLightCone?: THREE.Mesh
  brakeLightMats: THREE.MeshBasicMaterial[]
  headLightMats: THREE.MeshBasicMaterial[]
  emergencyRedMat?: THREE.MeshBasicMaterial
  emergencyBlueMat?: THREE.MeshBasicMaterial
  incidentHalo?: THREE.Mesh
  opacityMats: THREE.Material[]
  labelSprite?: THREE.Sprite
  wheelAngle: number
  gaitPhase: number
  flashPhase: number
  update: (state: ActorRigState, dt: number, isLowLight: boolean, isDarkHud: boolean, showLabels: boolean) => void
  dispose: () => void
}

function hashId(id: string): number {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return Math.abs(h)
}

function createTrackLabelSprite(text: string, colorHex: string): THREE.Sprite {
  const c = document.createElement('canvas')
  c.width = 192
  c.height = 52
  const ctx = c.getContext('2d')!
  ctx.fillStyle = 'rgba(15, 23, 42, 0.84)'
  ctx.beginPath()
  ctx.roundRect(6, 6, 180, 40, 12)
  ctx.fill()
  ctx.strokeStyle = colorHex
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.fillStyle = '#f8fafc'
  ctx.font = 'bold 22px monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 96, 27)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }))
  sp.scale.set(1.75, 0.47, 1)
  return sp
}

function buildWheel(radius: number, width: number, tireMat: THREE.Material, rimMat: THREE.Material): THREE.Group {
  const g = new THREE.Group()
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 16)
  tireGeo.rotateX(Math.PI / 2)
  const tire = new THREE.Mesh(tireGeo, tireMat)
  tire.castShadow = true
  g.add(tire)

  const rimGeo = new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.015, 10)
  rimGeo.rotateX(Math.PI / 2)
  const rim = new THREE.Mesh(rimGeo, rimMat)
  g.add(rim)

  // Visible spoke bar so wheel rotation is obvious in motion!
  const spoke = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.15, 0.045, width + 0.03), rimMat)
  g.add(spoke)
  const spoke2 = new THREE.Mesh(new THREE.BoxGeometry(0.045, radius * 1.15, width + 0.03), rimMat)
  g.add(spoke2)
  return g
}

function buildHeadlightCone(length: number, radius: number, offsetX: number, offsetY: number): THREE.Mesh {
  const geo = new THREE.ConeGeometry(radius, length, 16, 1, true)
  geo.rotateZ(Math.PI / 2)
  geo.translate(length / 2, 0, 0)
  const mat = new THREE.MeshBasicMaterial({
    color: 0xfef3c7,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  const cone = new THREE.Mesh(geo, mat)
  cone.position.set(offsetX, offsetY, 0)
  cone.visible = false
  return cone
}

const PED_SHIRTS = [0xea580c, 0x0284c7, 0x7c3aed, 0x059669, 0xbe123c, 0xd97706]
const PED_PANTS = [0x1e293b, 0x334155, 0x3f3f46, 0x1e3a8a, 0x4b5563]
const MOTO_COLORS = [0xdc2626, 0x2563eb, 0x18181b, 0x475569, 0x0d9488]
const CAR_COLORS = [0xf1f5f9, 0x2563eb, 0x64748b, 0xb91c1c, 0x334155, 0x0f766e]

export interface SharedActorMaterials {
  tireMat: THREE.MeshStandardMaterial
  rimMat: THREE.MeshStandardMaterial
  darkMetal: THREE.MeshStandardMaterial
  glassMat: THREE.MeshStandardMaterial
  dispose: () => void
}

export function createSharedActorMaterials(): SharedActorMaterials {
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.92 })
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.35, metalness: 0.78 })
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.45, metalness: 0.65 })
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x172b3d, roughness: 0.12, metalness: 0.72 })
  return {
    tireMat,
    rimMat,
    darkMetal,
    glassMat,
    dispose: () => {
      tireMat.dispose()
      rimMat.dispose()
      darkMetal.dispose()
      glassMat.dispose()
    },
  }
}

export function createActorRig(
  trackId: string,
  className: string,
  isEgo: boolean,
  isRelevant: boolean,
  useRelation: boolean,
  darkHud: boolean,
  tex: PbrTextureBundle,
  shared?: SharedActorMaterials
): ActorRig {
  const seed = hashId(trackId)
  const root = new THREE.Group()
  root.userData.trackId = trackId
  const wheels: THREE.Object3D[] = []
  const brakeLightMats: THREE.MeshBasicMaterial[] = []
  const headLightMats: THREE.MeshBasicMaterial[] = []
  let emergencyRedMat: THREE.MeshBasicMaterial | undefined
  let emergencyBlueMat: THREE.MeshBasicMaterial | undefined
  let incidentHalo: THREE.Mesh | undefined
  const opacityMats: THREE.Material[] = []
  let wheelRadius = 0.32
  let leftLeg: THREE.Object3D | undefined
  let rightLeg: THREE.Object3D | undefined
  let leftArm: THREE.Object3D | undefined
  let rightArm: THREE.Object3D | undefined
  let torso: THREE.Object3D | undefined
  let headLightCone: THREE.Mesh | undefined

  const relColor = isEgo ? 0x22d3ee : isRelevant ? 0xfacc15 : 0x16a34a
  const sharedSet = new Set<THREE.Material>()
  const tireMat = shared?.tireMat ?? new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.92 })
  const rimMat = shared?.rimMat ?? new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.35, metalness: 0.78 })
  const darkMetal = shared?.darkMetal ?? new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.45, metalness: 0.65 })
  const glassMat = shared?.glassMat ?? new THREE.MeshStandardMaterial({ color: 0x172b3d, roughness: 0.12, metalness: 0.72 })
  if (shared) sharedSet.add(tireMat).add(rimMat).add(darkMetal).add(glassMat)
  const skinMat = new THREE.MeshStandardMaterial({ color: seed % 2 === 0 ? 0xc68652 : 0xb07244, roughness: 0.68 })

  const labelColor =
    className === 'pedestrian' ? '#f97316' : className === 'motorcycle' ? '#ef4444' : className === 'auto_rickshaw' ? '#facc15' : '#38bdf8'
  const labelSprite = createTrackLabelSprite(trackId, labelColor)
  labelSprite.position.y = className === 'bus' ? 3.85 : className === 'truck' ? 3.6 : className === 'pedestrian' ? 2.25 : 2.35
  root.add(labelSprite)

  // Applied Intuition-style dark wireframe HUD representation
  if (darkHud) {
    const h = className === 'pedestrian' ? 1.75 : className === 'bus' ? 3.05 : className === 'truck' ? 3.0 : className === 'car' ? 1.5 : 1.4
    const wireCol = className === 'pedestrian' ? 0xfbbf24 : isEgo ? 0x38bdf8 : className === 'motorcycle' ? 0xf87171 : 0x94a3b8
    if (className === 'pedestrian') {
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.48, 0.48, h, 14, 1, true),
        new THREE.MeshBasicMaterial({ color: wireCol, transparent: true, opacity: 0.32, side: THREE.DoubleSide })
      )
      cyl.position.y = h / 2
      root.add(cyl)
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(0.95, h, 0.95)),
        new THREE.LineBasicMaterial({ color: wireCol })
      )
      edges.position.y = h / 2
      root.add(edges)
    } else {
      const bw = className === 'bus' ? 10.4 : className === 'truck' ? 7.2 : className === 'car' ? 4.35 : className === 'auto_rickshaw' ? 2.75 : 2.1
      const bd = className === 'bus' ? 2.45 : className === 'truck' ? 2.3 : className === 'car' ? 1.85 : className === 'auto_rickshaw' ? 1.32 : 0.85
      const box = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(bw, h, bd)),
        new THREE.LineBasicMaterial({ color: wireCol })
      )
      box.position.y = h / 2
      root.add(box)
      const fill = new THREE.Mesh(
        new THREE.BoxGeometry(bw, h, bd),
        new THREE.MeshBasicMaterial({ color: wireCol, transparent: true, opacity: 0.08 })
      )
      fill.position.y = h / 2
      root.add(fill)
    }
  } else if (className === 'pedestrian') {
    // Articulated human silhouette (neutral height/attire/bag variations; zero demographic inference)
    const variant = seed % 3
    const scale = variant === 1 ? 0.92 : variant === 2 ? 0.97 : 1.02
    const bodyGrp = new THREE.Group()
    bodyGrp.scale.setScalar(scale)
    root.add(bodyGrp)

    const shirtColor = useRelation ? relColor : PED_SHIRTS[seed % PED_SHIRTS.length]
    const pantColor = PED_PANTS[(seed >> 2) % PED_PANTS.length]
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.72 })
    const pantMat = new THREE.MeshStandardMaterial({ color: pantColor, roughness: 0.84 })
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88 })
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x1c1614, roughness: 0.78 })
    opacityMats.push(shirtMat, pantMat, shoeMat, skinMat, hairMat)

    // Hip-pivoted left/right legs with shoes
    const makeLeg = (zOff: number) => {
      const pivot = new THREE.Group()
      pivot.position.set(0, 0.82, zOff)
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.068, 0.72, 8), pantMat)
      thigh.position.y = -0.36
      thigh.castShadow = true
      pivot.add(thigh)
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.13), shoeMat)
      shoe.position.set(0.05, -0.76, 0)
      shoe.castShadow = true
      pivot.add(shoe)
      return pivot
    }
    leftLeg = makeLeg(-0.1)
    rightLeg = makeLeg(0.1)
    bodyGrp.add(leftLeg, rightLeg)

    // Torso group (subtle breathing/sway)
    torso = new THREE.Group()
    torso.position.y = 0.84
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.56, 0.38), shirtMat)
    chest.position.y = 0.28
    chest.castShadow = true
    torso.add(chest)
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.34), pantMat)
    pelvis.position.y = 0.04
    torso.add(pelvis)

    // Optional backpack silhouette variant (non-demographic visual variety)
    if (variant === 1) {
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.36, 0.28),
        new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.7 })
      )
      pack.position.set(-0.18, 0.3, 0)
      pack.castShadow = true
      torso.add(pack)
    }

    // Neck + sculpted head + hair cap
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 8), skinMat)
    neck.position.y = 0.59
    torso.add(neck)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 12), skinMat)
    head.position.y = 0.74
    head.castShadow = true
    torso.add(head)
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat)
    hair.position.set(-0.015, 0.755, 0)
    torso.add(hair)

    // Shoulder-pivoted swinging arms
    const makeArm = (zOff: number) => {
      const pivot = new THREE.Group()
      pivot.position.set(0, 0.5, zOff)
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.26, 8), shirtMat)
      sleeve.position.y = -0.13
      sleeve.castShadow = true
      pivot.add(sleeve)
      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.044, 0.27, 8), skinMat)
      forearm.position.y = -0.37
      forearm.castShadow = true
      pivot.add(forearm)
      return pivot
    }
    leftArm = makeArm(-0.24)
    rightArm = makeArm(0.24)
    torso.add(leftArm, rightArm)
    bodyGrp.add(torso)

    // Non-graphic safety halo ring displayed only during incident state (no blood / no graphic imagery)
    incidentHalo = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 1.05, 24),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    )
    incidentHalo.rotation.x = -Math.PI / 2
    incidentHalo.position.y = 0.1
    incidentHalo.visible = false
    root.add(incidentHalo)
  } else if (className === 'ambulance') {
    // Recognizable Indian 108 Emergency Ambulance with flashing Red/Blue roof beacons
    wheelRadius = 0.36
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.22 })
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.36 })
    const sideDecal = new THREE.MeshStandardMaterial({ map: tex.ambulanceSide, roughness: 0.32 })

    const box = new THREE.Mesh(new THREE.BoxGeometry(4.9, 1.82, 2.02), whiteMat)
    box.position.set(-0.35, 1.32, 0)
    box.castShadow = true
    box.receiveShadow = true
    root.add(box)
    // Red reflective waist stripe
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.94, 0.2, 2.06), redMat)
    stripe.position.set(-0.35, 0.96, 0)
    root.add(stripe)
    // Side decals
    for (const side of [-1, 1]) {
      const decal = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.72), sideDecal)
      decal.position.set(-0.45, 1.56, side * 1.02)
      decal.rotation.y = side > 0 ? 0 : Math.PI
      root.add(decal)
    }
    // Forward cab & windshield
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.05, 1.92), whiteMat)
    cab.position.set(2.35, 0.92, 0)
    cab.castShadow = true
    root.add(cab)
    const ws = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.68, 1.72), glassMat)
    ws.position.set(2.12, 1.56, 0)
    ws.rotation.z = 0.22
    root.add(ws)
    // Alternating Red/Blue Lightbar on roof
    emergencyRedMat = new THREE.MeshBasicMaterial({ color: 0xff2222 })
    emergencyBlueMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 })
    const lbR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.56), emergencyRedMat)
    lbR.position.set(1.35, 2.34, -0.36)
    const lbB = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.56), emergencyBlueMat)
    lbB.position.set(1.35, 2.34, 0.36)
    root.add(lbR, lbB)
    // 4 spinning wheels
    for (const wx of [-1.72, 1.78]) {
      for (const wz of [-0.98, 0.98]) {
        const w = buildWheel(wheelRadius, 0.24, tireMat, rimMat)
        w.position.set(wx, wheelRadius, wz)
        wheels.push(w)
        root.add(w)
      }
    }
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xffffff })
    headLightMats.push(hlMat)
    const blMat = new THREE.MeshBasicMaterial({ color: 0x991b1b })
    brakeLightMats.push(blMat)
    for (const lz of [-0.66, 0.66]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.3), hlMat)
      hl.position.set(2.94, 0.72, lz)
      root.add(hl)
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.28), blMat)
      bl.position.set(-2.82, 0.78, lz)
      root.add(bl)
    }
    headLightCone = buildHeadlightCone(12.5, 3.0, 2.96, 0.75)
    root.add(headLightCone)
  } else if (className === 'police') {
    // Indian Traffic Police Patrol SUV with flashing beacon bar
    wheelRadius = 0.34
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.35 })
    const navyMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.38 })
    const sideDecal = new THREE.MeshStandardMaterial({ map: tex.policeSide, roughness: 0.35 })

    const base = new THREE.Mesh(new THREE.BoxGeometry(4.45, 0.78, 1.88), whiteMat)
    base.position.set(0, 0.68, 0)
    base.castShadow = true
    root.add(base)
    const belt = new THREE.Mesh(new THREE.BoxGeometry(4.48, 0.2, 1.9), navyMat)
    belt.position.set(0, 0.82, 0)
    root.add(belt)
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.72, 1.72), whiteMat)
    cabin.position.set(-0.32, 1.38, 0)
    cabin.castShadow = true
    root.add(cabin)
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.5, 1.76), glassMat)
    win.position.set(-0.32, 1.36, 0)
    root.add(win)
    for (const side of [-1, 1]) {
      const d = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.44), sideDecal)
      d.position.set(-0.2, 0.78, side * 0.96)
      d.rotation.y = side > 0 ? 0 : Math.PI
      root.add(d)
    }
    emergencyRedMat = new THREE.MeshBasicMaterial({ color: 0xff2222 })
    emergencyBlueMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 })
    const lbR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.5), emergencyRedMat)
    lbR.position.set(-0.08, 1.84, -0.3)
    const lbB = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.5), emergencyBlueMat)
    lbB.position.set(-0.08, 1.84, 0.3)
    root.add(lbR, lbB)
    for (const wx of [-1.42, 1.38]) {
      for (const wz of [-0.92, 0.92]) {
        const w = buildWheel(wheelRadius, 0.24, tireMat, rimMat)
        w.position.set(wx, wheelRadius, wz)
        wheels.push(w)
        root.add(w)
      }
    }
    const blMat = new THREE.MeshBasicMaterial({ color: 0x991b1b })
    brakeLightMats.push(blMat)
    for (const lz of [-0.65, 0.65]) {
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.28), blMat)
      bl.position.set(-2.24, 0.74, lz)
      root.add(bl)
    }
    headLightCone = buildHeadlightCone(11.0, 2.7, 2.26, 0.7)
    root.add(headLightCone)
  } else if (className === 'suv') {
    wheelRadius = 0.36
    const cColor = useRelation ? relColor : 0x334155
    const bodyMat = new THREE.MeshStandardMaterial({ color: cColor, roughness: 0.28, metalness: 0.52 })
    const base = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.78, 1.92), bodyMat)
    base.position.set(0, 0.7, 0)
    base.castShadow = true
    base.receiveShadow = true
    root.add(base)
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.74, 1.76), bodyMat)
    cabin.position.set(-0.36, 1.4, 0)
    cabin.castShadow = true
    root.add(cabin)
    const glassWrap = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.5, 1.8), glassMat)
    glassWrap.position.set(-0.36, 1.38, 0)
    root.add(glassWrap)
    for (const wx of [-1.46, 1.44]) {
      for (const wz of [-0.95, 0.95]) {
        const w = buildWheel(wheelRadius, 0.25, tireMat, rimMat)
        w.position.set(wx, wheelRadius, wz)
        wheels.push(w)
        root.add(w)
      }
    }
    const blMat = new THREE.MeshBasicMaterial({ color: 0x991b1b })
    brakeLightMats.push(blMat)
    for (const lz of [-0.68, 0.68]) {
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.3), blMat)
      bl.position.set(-2.34, 0.78, lz)
      root.add(bl)
    }
    headLightCone = buildHeadlightCone(11.5, 2.8, 2.34, 0.72)
    root.add(headLightCone)
  } else if (className === 'motorcycle' || className === 'scooter' || className === 'bicycle') {
    const isMoto = className === 'motorcycle'
    const isScooter = className === 'scooter'
    wheelRadius = isScooter ? 0.25 : isMoto ? 0.31 : 0.33
    const baseColor = useRelation ? relColor : isMoto || isScooter ? MOTO_COLORS[seed % MOTO_COLORS.length] : 0x16a34a
    const bodyMat = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.32, metalness: 0.55 })

    // Front & rear spoked rotating wheels
    const wX = isMoto ? 0.72 : isScooter ? 0.64 : 0.62
    const fw = buildWheel(wheelRadius, isMoto ? 0.13 : isScooter ? 0.11 : 0.06, tireMat, rimMat)
    fw.position.set(wX, wheelRadius, 0)
    const rw = buildWheel(wheelRadius, isMoto ? 0.15 : isScooter ? 0.12 : 0.06, tireMat, rimMat)
    rw.position.set(-wX, wheelRadius, 0)
    wheels.push(fw, rw)
    root.add(fw, rw)

    if (isScooter) {
      // Step-through Indian commuter scooter (flat floorboard + front apron + under-seat storage body)
      const floor = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.44), darkMetal)
      floor.position.set(0.08, 0.34, 0)
      floor.castShadow = true
      root.add(floor)
      const apron = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.74, 0.52), bodyMat)
      apron.position.set(0.46, 0.68, 0)
      apron.rotation.z = 0.22
      apron.castShadow = true
      root.add(apron)
      const rearBody = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.38, 0.48), bodyMat)
      rearBody.position.set(-0.42, 0.6, 0)
      rearBody.castShadow = true
      root.add(rearBody)
      const seat = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.12, 0.36),
        new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.78 })
      )
      seat.position.set(-0.36, 0.82, 0)
      root.add(seat)
      const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.7, 8), darkMetal)
      handlebar.rotation.x = Math.PI / 2
      handlebar.position.set(0.4, 1.04, 0)
      root.add(handlebar)
      for (const mz of [-0.34, 0.34]) {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.18, 6), darkMetal)
        stem.position.set(0.4, 1.14, mz)
        root.add(stem)
        const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.11), darkMetal)
        mirror.position.set(0.39, 1.24, mz * 1.1)
        root.add(mirror)
      }
      const hlMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 })
      headLightMats.push(hlMat)
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), hlMat)
      hl.position.set(0.58, 0.9, 0)
      root.add(hl)
      headLightCone = buildHeadlightCone(8.5, 2.0, 0.6, 0.84)
      root.add(headLightCone)
      const blMat = new THREE.MeshBasicMaterial({ color: 0x991b1b })
      brakeLightMats.push(blMat)
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.2), blMat)
      bl.position.set(-0.82, 0.66, 0)
      root.add(bl)
    } else if (isMoto) {
      // Engine + chassis block
      const engine = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.34), darkMetal)
      engine.position.set(-0.02, 0.44, 0)
      engine.castShadow = true
      root.add(engine)
      // Sculpted fuel tank
      const tank = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.26, 0.36), bodyMat)
      tank.position.set(0.24, 0.79, 0)
      tank.rotation.z = -0.14
      tank.castShadow = true
      root.add(tank)
      // Seat
      const seat = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.12, 0.3),
        new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.78 })
      )
      seat.position.set(-0.34, 0.74, 0)
      seat.castShadow = true
      root.add(seat)
      // Rear fender & exhaust pipe
      const fender = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.2), bodyMat)
      fender.position.set(-0.78, 0.66, 0)
      fender.rotation.z = 0.38
      root.add(fender)
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.78, 8), rimMat)
      exhaust.rotation.z = Math.PI / 2 - 0.12
      exhaust.position.set(-0.48, 0.38, 0.22)
      root.add(exhaust)
      // Front angled telescopic fork + headlamp cowl + handlebars + mirrors
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.7, 8), rimMat)
      fork.position.set(0.6, 0.64, -0.1)
      fork.rotation.z = 0.32
      root.add(fork)
      const fork2 = fork.clone()
      fork2.position.z = 0.1
      root.add(fork2)
      const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.76, 8), darkMetal)
      handlebar.rotation.x = Math.PI / 2
      handlebar.position.set(0.46, 0.96, 0)
      root.add(handlebar)
      // Side rear-view mirrors
      for (const mz of [-0.36, 0.36]) {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.18, 6), darkMetal)
        stem.position.set(0.47, 1.06, mz)
        root.add(stem)
        const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.075, 0.11), darkMetal)
        mirror.position.set(0.46, 1.16, mz * 1.12)
        root.add(mirror)
      }
      const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.24), bodyMat)
      cowl.position.set(0.58, 0.9, 0)
      root.add(cowl)
      // Headlight & brake light
      const hlMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 })
      headLightMats.push(hlMat)
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), hlMat)
      hl.position.set(0.7, 0.9, 0)
      root.add(hl)
      headLightCone = buildHeadlightCone(9.5, 2.2, 0.72, 0.85)
      root.add(headLightCone)

      const blMat = new THREE.MeshBasicMaterial({ color: 0x991b1b })
      brakeLightMats.push(blMat)
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.18), blMat)
      bl.position.set(-0.9, 0.72, 0)
      root.add(bl)
    } else {
      // Bicycle diamond frame
      const bar1 = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.72, 6), bodyMat)
      bar1.rotation.z = Math.PI / 2
      bar1.position.set(0.02, 0.7, 0)
      root.add(bar1)
      const bar2 = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.65, 6), bodyMat)
      bar2.position.set(0.48, 0.66, 0)
      bar2.rotation.z = 0.28
      root.add(bar2)
      const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.56, 6), darkMetal)
      hb.rotation.x = Math.PI / 2
      hb.position.set(0.4, 0.96, 0)
      root.add(hb)
    }

    // Rider associated with SAME track ID (prevents double counting!)
    const jacketMat = new THREE.MeshStandardMaterial({ color: isMoto ? 0x1e293b : 0x0f766e, roughness: 0.68 })
    const jeansMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.84 })
    const helmetMat = new THREE.MeshStandardMaterial({
      color: isMoto ? (seed % 2 === 0 ? 0xf8fafc : 0xef4444) : 0x22c55e,
      roughness: 0.18,
      metalness: 0.35,
    })
    const riderTorso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.56, 0.38), jacketMat)
    riderTorso.position.set(-0.18, 1.12, 0)
    riderTorso.rotation.z = isMoto ? -0.32 : -0.22
    riderTorso.castShadow = true
    root.add(riderTorso)
    // Arms reaching forward to handlebars
    for (const az of [-0.22, 0.22]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.54, 6), jacketMat)
      arm.position.set(0.14, 1.1, az)
      arm.rotation.z = 1.12
      root.add(arm)
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.055, 0.56, 6), jeansMat)
      leg.position.set(-0.16, 0.66, az * 0.95)
      leg.rotation.z = -0.35
      root.add(leg)
    }
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.165, 12, 12), helmetMat)
    helmet.position.set(-0.02, 1.52, 0)
    helmet.castShadow = true
    root.add(helmet)
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.22), glassMat)
    visor.position.set(0.1, 1.5, 0)
    root.add(visor)
  } else if (className === 'auto_rickshaw') {
    // Recognizable Indian Green-and-Yellow Auto-Rickshaw
    wheelRadius = 0.24
    const greenMat = new THREE.MeshStandardMaterial({ color: useRelation ? relColor : 0x15803d, roughness: 0.42, metalness: 0.22 })
    const yellowMat = new THREE.MeshStandardMaterial({ color: useRelation ? relColor : 0xfacc15, roughness: 0.52 })

    // Lower body chassis
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.68, 1.32), greenMat)
    body.position.set(-0.08, 0.56, 0)
    body.castShadow = true
    body.receiveShadow = true
    root.add(body)
    // Sloped front nose apron
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.85, 0.86), yellowMat)
    nose.position.set(1.08, 0.78, 0)
    nose.rotation.z = 0.18
    nose.castShadow = true
    root.add(nose)
    // Black rubber front bumper
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 1.15), darkMetal)
    bumper.position.set(1.36, 0.36, 0)
    root.add(bumper)
    // Rear enclosed yellow upper hood + roof canopy
    const rearHood = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.86, 1.28), yellowMat)
    rearHood.position.set(-0.68, 1.32, 0)
    rearHood.castShadow = true
    root.add(rearHood)
    const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.14, 1.3), yellowMat)
    canopyRoof.position.set(-0.18, 1.78, 0)
    canopyRoof.castShadow = true
    root.add(canopyRoof)
    // Side pillar bars
    for (const pz of [-0.58, 0.58]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.92, 6), darkMetal)
      p.position.set(0.84, 1.32, pz)
      p.rotation.z = 0.16
      root.add(p)
    }
    // Windshield glass
    const ws = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 1.05), glassMat)
    ws.position.set(0.95, 1.38, 0)
    ws.rotation.z = 0.18
    root.add(ws)
    // Driver silhouette
    const drv = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.48, 0.34), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 }))
    drv.position.set(0.26, 1.12, 0)
    root.add(drv)
    const drvHead = new THREE.Mesh(new THREE.SphereGeometry(0.125, 8, 8), skinMat)
    drvHead.position.set(0.28, 1.46, 0)
    root.add(drvHead)
    // 1 front + 2 rear spinning wheels
    for (const [wx, wz] of [[1.05, 0], [-0.92, -0.58], [-0.92, 0.58]]) {
      const w = buildWheel(wheelRadius, 0.14, tireMat, rimMat)
      w.position.set(wx, wheelRadius, wz)
      wheels.push(w)
      root.add(w)
    }
    // Headlight + tail lights
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 })
    headLightMats.push(hlMat)
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), hlMat)
    hl.position.set(1.36, 0.84, 0)
    root.add(hl)
    headLightCone = buildHeadlightCone(8.5, 2.3, 1.36, 0.8)
    root.add(headLightCone)

    const blMat = new THREE.MeshBasicMaterial({ color: 0x991b1b })
    brakeLightMats.push(blMat)
    for (const bz of [-0.46, 0.46]) {
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.16), blMat)
      bl.position.set(-1.36, 0.62, bz)
      root.add(bl)
    }
  } else if (className === 'bus') {
    // Detailed Indian Urban Transit Bus (BEST/BMTC-inspired)
    wheelRadius = 0.48
    const busMain = new THREE.MeshStandardMaterial({ color: useRelation ? relColor : 0x15803d, roughness: 0.42, metalness: 0.15 })
    const busStripe = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 })
    const roofWhite = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.55 })

    const body = new THREE.Mesh(new THREE.BoxGeometry(10.3, 2.48, 2.46), busMain)
    body.position.y = 1.66
    body.castShadow = true
    body.receiveShadow = true
    root.add(body)
    // Yellow safety waist stripe
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(10.34, 0.24, 2.5), busStripe)
    stripe.position.y = 1.24
    root.add(stripe)
    // Panoramic window band
    const win = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.92, 2.52), glassMat)
    win.position.set(0.18, 2.08, 0)
    root.add(win)
    // Window mullions along sides
    for (let mx = -3.8; mx <= 3.8; mx += 1.52) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.96, 2.55), busMain)
      pillar.position.set(mx, 2.08, 0)
      root.add(pillar)
    }
    // Roof panel + AC / vent pods
    const roof = new THREE.Mesh(new THREE.BoxGeometry(10.1, 0.18, 2.38), roofWhite)
    roof.position.y = 2.98
    roof.castShadow = true
    root.add(roof)
    for (const ax of [-2.2, 2.0]) {
      const ac = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.28, 1.3), roofWhite)
      ac.position.set(ax, 3.16, 0)
      root.add(ac)
    }
    // Amber LED route board
    const led = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 0.36),
      new THREE.MeshBasicMaterial({ map: tex.busLedBoard })
    )
    led.position.set(5.17, 2.62, 0)
    led.rotation.y = Math.PI / 2
    root.add(led)
    // 4 spinning wheels
    for (const wx of [-3.3, 3.2]) {
      for (const wz of [-1.22, 1.22]) {
        const w = buildWheel(wheelRadius, 0.28, tireMat, rimMat)
        w.position.set(wx, wheelRadius, wz)
        wheels.push(w)
        root.add(w)
      }
    }
    // Headlights & brake lights
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 })
    headLightMats.push(hlMat)
    const blMat = new THREE.MeshBasicMaterial({ color: 0x991b1b })
    brakeLightMats.push(blMat)
    for (const lz of [-0.88, 0.88]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.3), hlMat)
      hl.position.set(5.16, 0.82, lz)
      root.add(hl)
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.28), blMat)
      bl.position.set(-5.16, 0.9, lz)
      root.add(bl)
    }
    headLightCone = buildHeadlightCone(14.0, 3.2, 5.18, 0.85)
    root.add(headLightCone)
  } else if (className === 'truck') {
    wheelRadius = 0.46
    const cabMat = new THREE.MeshStandardMaterial({ color: useRelation ? relColor : 0x0284c7, roughness: 0.42, metalness: 0.25 })
    const bedMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 })
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.25, 2.2), cabMat)
    cab.position.set(2.35, 1.55, 0)
    cab.castShadow = true
    root.add(cab)
    const ws = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.82, 1.92), glassMat)
    ws.position.set(3.4, 2.02, 0)
    root.add(ws)
    const bed = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.35, 2.3), bedMat)
    bed.position.set(-1.15, 1.72, 0)
    bed.castShadow = true
    root.add(bed)
    for (const wx of [-2.2, 2.25]) {
      for (const wz of [-1.1, 1.1]) {
        const w = buildWheel(wheelRadius, 0.28, tireMat, rimMat)
        w.position.set(wx, wheelRadius, wz)
        wheels.push(w)
        root.add(w)
      }
    }
  } else {
    // Sculpted Hatchback / Sedan Car
    wheelRadius = 0.32
    const cColor = useRelation ? relColor : CAR_COLORS[seed % CAR_COLORS.length]
    const bodyMat = new THREE.MeshStandardMaterial({ color: cColor, roughness: 0.26, metalness: 0.58 })

    // Lower body
    const base = new THREE.Mesh(new THREE.BoxGeometry(4.32, 0.62, 1.82), bodyMat)
    base.position.set(0, 0.56, 0)
    base.castShadow = true
    base.receiveShadow = true
    root.add(base)
    // Upper tapered cabin
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.62, 1.62), bodyMat)
    cabin.position.set(-0.22, 1.16, 0)
    cabin.castShadow = true
    root.add(cabin)
    // Tinted glass wrap
    const glassWrap = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.46, 1.66), glassMat)
    glassWrap.position.set(-0.22, 1.14, 0)
    root.add(glassWrap)
    // Side wing mirrors
    for (const mz of [-0.96, 0.96]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.18), bodyMat)
      m.position.set(0.68, 0.94, mz)
      root.add(m)
    }
    // Front grille
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 1.0), darkMetal)
    grille.position.set(2.16, 0.52, 0)
    root.add(grille)
    // 4 spinning alloy wheels
    for (const wx of [-1.34, 1.32]) {
      for (const wz of [-0.9, 0.9]) {
        const w = buildWheel(wheelRadius, 0.22, tireMat, rimMat)
        w.position.set(wx, wheelRadius, wz)
        wheels.push(w)
        root.add(w)
      }
    }
    // Headlights & brake lights
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 })
    headLightMats.push(hlMat)
    const blMat = new THREE.MeshBasicMaterial({ color: 0x991b1b })
    brakeLightMats.push(blMat)
    for (const lz of [-0.64, 0.64]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.28), hlMat)
      hl.position.set(2.16, 0.62, lz)
      root.add(hl)
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.3), blMat)
      bl.position.set(-2.16, 0.66, lz)
      root.add(bl)
    }
    headLightCone = buildHeadlightCone(11.5, 2.8, 2.18, 0.64)
    root.add(headLightCone)
  }

  let wheelAngle = 0
  let gaitPhase = (seed % 100) * 0.0628
  let flashPhase = 0

  const update = (state: ActorRigState, dt: number, isLowLight: boolean, isDarkHud: boolean, showLabels: boolean) => {
    root.rotation.y = (state.headingDeg * Math.PI) / 180
    labelSprite.visible = showLabels && !isDarkHud

    // Alternating Red/Blue emergency strobe for ambulance & police patrol
    if (emergencyRedMat && emergencyBlueMat) {
      if (state.emergencyLightsOn) {
        flashPhase += dt * 9.0
        const redOn = Math.sin(flashPhase) >= 0
        emergencyRedMat.color.setHex(redOn ? 0xff1e1e : 0x450a0a)
        emergencyBlueMat.color.setHex(redOn ? 0x172554 : 0x38bdf8)
      } else {
        emergencyRedMat.color.setHex(0x7f1d1d)
        emergencyBlueMat.color.setHex(0x1e3a8a)
      }
    }

    // Non-graphic pedestrian incident pose (seated / protective halo; zero blood or graphic injury)
    if (incidentHalo) {
      incidentHalo.visible = Boolean(state.incidentAffected)
      if (state.incidentAffected) {
        flashPhase += dt * 4.5
        const pulse = 0.92 + Math.sin(flashPhase) * 0.14
        incidentHalo.scale.set(pulse, pulse, 1)
      }
    }
    if (torso && leftLeg && rightLeg && state.incidentAffected) {
      torso.position.y = 0.42
      torso.rotation.z = 0.35
      leftLeg.rotation.z = 1.2
      rightLeg.rotation.z = 1.05
      if (leftArm && rightArm) {
        leftArm.rotation.z = 0.3
        rightArm.rotation.z = -0.3
      }
    }

    // Spin wheels proportionally to real physical speed (v / r)
    if (wheels.length > 0 && state.speedMps > 0.05) {
      wheelAngle += (state.speedMps * dt) / wheelRadius
      for (const w of wheels) w.rotation.z = -wheelAngle
    }

    // Pedestrian smooth skeletal-style gait animation
    if (leftLeg && rightLeg && leftArm && rightArm && torso) {
      if (state.speedMps > 0.08) {
        gaitPhase += dt * (4.8 + state.speedMps * 2.2)
        const amp = Math.min(0.62, 0.22 + state.speedMps * 0.18)
        leftLeg.rotation.z = Math.sin(gaitPhase) * amp
        rightLeg.rotation.z = -Math.sin(gaitPhase) * amp
        leftArm.rotation.z = -Math.sin(gaitPhase) * amp * 0.75
        rightArm.rotation.z = Math.sin(gaitPhase) * amp * 0.75
        torso.position.y = 0.84 + Math.abs(Math.sin(gaitPhase)) * 0.032
        torso.rotation.z = -Math.min(0.12, state.speedMps * 0.03)
      } else {
        // Calm idle breathing & grounded waiting stance
        gaitPhase += dt * 1.6
        leftLeg.rotation.z *= 0.82
        rightLeg.rotation.z *= 0.82
        leftArm.rotation.z *= 0.82
        rightArm.rotation.z *= 0.82
        torso.position.y = 0.84 + Math.sin(gaitPhase) * 0.012
        torso.rotation.z *= 0.82
      }
    }

    // Occlusion translucency for pedestrians hidden behind bus
    if (opacityMats.length > 0) {
      const targetOpacity = state.occluded ? 0.48 : 1.0
      for (const m of opacityMats) {
        m.transparent = state.occluded
        m.opacity = targetOpacity
      }
    }

    // Subtle braking nose-dive cue for wheeled vehicles when yielding or near-stop
    if (wheels.length > 0 && className !== 'bus' && className !== 'truck') {
      const targetPitch = state.yielding ? -0.045 : 0
      root.rotation.z += (targetPitch - root.rotation.z) * Math.min(1, dt * 8)
    }

    // Dynamic headlight beam cones at dusk/night/rain/fog
    if (headLightCone) {
      headLightCone.visible = isLowLight && !isDarkHud
    }
    const brakeColor = state.yielding || state.speedMps < 0.35 ? 0xff2222 : 0x991b1b
    for (const bm of brakeLightMats) bm.color.setHex(brakeColor)
    const hlColor = isLowLight ? 0xffffff : 0xfef3c7
    for (const hm of headLightMats) hm.color.setHex(hlColor)
  }

  const dispose = () => {
    const disposedMats = new Set<THREE.Material>()
    root.traverse((obj) => {
      const m = obj as THREE.Mesh
      if (m.geometry) m.geometry.dispose()
      if (m.material) {
        const list = Array.isArray(m.material) ? m.material : [m.material]
        for (const mm of list) {
          if (sharedSet.has(mm) || disposedMats.has(mm)) continue
          disposedMats.add(mm)
          const sp = obj as THREE.Sprite
          if (sp.isSprite && (mm as THREE.SpriteMaterial).map) {
            ;(mm as THREE.SpriteMaterial).map?.dispose()
          }
          mm.dispose()
        }
      }
    })
  }

  return {
    root,
    className,
    rigKey: `${className}|${isEgo}|${isRelevant}|${useRelation}|${darkHud}`,
    wheels,
    wheelRadius,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    torso,
    headLightCone,
    brakeLightMats,
    headLightMats,
    emergencyRedMat,
    emergencyBlueMat,
    incidentHalo,
    opacityMats,
    labelSprite,
    wheelAngle,
    gaitPhase,
    flashPhase,
    update,
    dispose,
  }
}
