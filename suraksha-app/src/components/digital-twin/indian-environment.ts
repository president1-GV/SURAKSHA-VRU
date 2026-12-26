'use client'

import * as THREE from 'three'
import type { PbrTextureBundle } from './pbr-textures'
import { batchStaticMeshesByMaterial } from './geometry-batch'

// Builds one exceptionally realistic Indian urban intersection environment
// with left-hand traffic cues, PBR materials, instanced kerbstones,
// modular Indian buildings (apartments, commercial shops, office, school/clinic),
// bus shelter, Indian traffic signs, streetlights, traffic signals & natural trees.

export interface BuiltEnvironment {
  group: THREE.Group
  signalCones: THREE.Mesh[]
  signalBulbs: Array<{ red: THREE.MeshBasicMaterial; yellow: THREE.MeshBasicMaterial; green: THREE.MeshBasicMaterial; isEW: boolean }>
  beaconMats: THREE.MeshBasicMaterial[]
  stopBarEW: THREE.Mesh
  stopBarNS: THREE.Mesh
  conflictZoneMesh: THREE.Mesh
  occlusionMesh: THREE.Mesh
  barriersGroup: THREE.Group
  incidentPerimeter: THREE.Mesh
  closureZoneMesh: THREE.Mesh
  congestionHeatMesh: THREE.Mesh
  roadMat: THREE.MeshStandardMaterial
  groundMat: THREE.MeshStandardMaterial
  buildingNightMats: THREE.MeshStandardMaterial[]
  lampGlowMats: THREE.MeshBasicMaterial[]
  streetPointLights: THREE.PointLight[]
  skyMat: THREE.ShaderMaterial
  rainLines: THREE.LineSegments
  rainPositions: Float32Array
  batchStats: { beforeMeshes: number; afterBatches: number }
  dispose: () => void
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = true,
  receiveShadow = true
) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  m.position.set(x, y, z)
  m.castShadow = castShadow
  m.receiveShadow = receiveShadow
  parent.add(m)
  return m
}

function buildIndianTree(
  x: number,
  z: number,
  scale: number,
  variant: number,
  barkMat: THREE.Material,
  leafMats: THREE.Material[]
): THREE.Group {
  const g = new THREE.Group()
  g.position.set(x, 0, z)
  g.scale.setScalar(scale)
  g.rotation.y = variant * 1.37

  // Slightly tapered organic trunk
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 2.55, 8), barkMat)
  trunk.position.y = 1.25
  trunk.rotation.z = (variant % 2 === 0 ? 1 : -1) * 0.04
  trunk.castShadow = true
  trunk.receiveShadow = true
  g.add(trunk)

  // Secondary diverging limbs
  for (let b = 0; b < 4; b++) {
    const angle = (b * Math.PI) / 2 + 0.35 * variant
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.13, 1.8, 6), barkMat)
    branch.position.set(Math.cos(angle) * 0.55, 2.75, Math.sin(angle) * 0.55)
    branch.rotation.z = -Math.cos(angle) * 0.58
    branch.rotation.x = Math.sin(angle) * 0.58
    branch.castShadow = true
    g.add(branch)
  }

  // Multi-cluster irregular neem/rain-tree canopy
  const offsets: Array<[number, number, number, number]> = [
    [0, 3.85, 0, 1.55],
    [1.15, 3.35, 0.6, 1.15],
    [-1.1, 3.45, -0.5, 1.2],
    [0.45, 3.5, -1.05, 1.08],
    [-0.5, 3.3, 1.05, 1.12],
    [0.3, 4.35, 0.35, 1.02],
    [-0.4, 4.2, -0.25, 0.96],
  ]
  offsets.forEach(([ox, oy, oz, r], idx) => {
    const geo = new THREE.DodecahedronGeometry(r, 1)
    // Gentle organic squash
    geo.scale(1.15, 0.72 + (idx % 3) * 0.08, 1.05)
    const mat = leafMats[(variant + idx) % leafMats.length]
    const cluster = new THREE.Mesh(geo, mat)
    cluster.position.set(ox, oy, oz)
    cluster.rotation.set(idx * 0.4, idx * 0.9, 0)
    cluster.castShadow = true
    cluster.receiveShadow = true
    g.add(cluster)
  })
  return g
}

interface SharedEnvMaterials {
  darkMetal: THREE.MeshStandardMaterial
  concreteMat: THREE.MeshStandardMaterial
  tankMat: THREE.MeshStandardMaterial
  trimCache: Map<number, THREE.MeshStandardMaterial>
  getTrim: (color: number) => THREE.MeshStandardMaterial
}

function buildIndianBuilding(
  cfg: {
    x: number
    z: number
    w: number
    h: number
    d: number
    facing: 'south' | 'north' | 'east' | 'west'
    facade: THREE.CanvasTexture
    nightMask: THREE.CanvasTexture
    style: 'apartment' | 'commercial' | 'office' | 'school'
    trimColor: number
    awningColor?: number
    signTex?: THREE.CanvasTexture
    balconies?: boolean
  },
  nightMats: THREE.MeshStandardMaterial[],
  shared: SharedEnvMaterials
): THREE.Group {
  const g = new THREE.Group()
  g.position.set(cfg.x, 0, cfg.z)
  const rotY = cfg.facing === 'south' ? 0 : cfg.facing === 'north' ? Math.PI : cfg.facing === 'east' ? Math.PI / 2 : -Math.PI / 2
  g.rotation.y = rotY

  const trimMat = shared.getTrim(cfg.trimColor)
  const darkMetal = shared.darkMetal
  const concreteMat = shared.concreteMat
  const tankMat = shared.tankMat

  const facadeMat = new THREE.MeshStandardMaterial({
    map: cfg.facade,
    emissive: new THREE.Color(0xffdca3),
    emissiveMap: cfg.nightMask,
    emissiveIntensity: 0,
    roughness: cfg.style === 'office' ? 0.25 : 0.78,
    metalness: cfg.style === 'office' ? 0.55 : 0.04,
  })
  nightMats.push(facadeMat)

  // Raised plinth / foundation contact strip
  addBox(g, cfg.w + 0.45, 0.35, cfg.d + 0.45, 0, 0.175, 0, concreteMat)
  // Main building volume (kept dynamic because night emissive intensity updates per atmosphere)
  const mainBody = addBox(g, cfg.w, cfg.h, cfg.d, 0, cfg.h / 2 + 0.35, 0, facadeMat)
  mainBody.userData.dynamic = true

  // Roof parapet walls
  const roofY = cfg.h + 0.35
  addBox(g, cfg.w + 0.2, 0.85, 0.35, 0, roofY + 0.42, cfg.d / 2 - 0.1, trimMat)
  addBox(g, cfg.w + 0.2, 0.85, 0.35, 0, roofY + 0.42, -cfg.d / 2 + 0.1, trimMat)
  addBox(g, 0.35, 0.85, cfg.d, -cfg.w / 2 + 0.1, roofY + 0.42, 0, trimMat)
  addBox(g, 0.35, 0.85, cfg.d, cfg.w / 2 - 0.1, roofY + 0.42, 0, trimMat)

  // Stairwell mumty room + overhead Indian Syntex-style water tanks
  addBox(g, Math.min(3.4, cfg.w * 0.28), 2.3, Math.min(3.0, cfg.d * 0.3), -cfg.w * 0.22, roofY + 1.15, -cfg.d * 0.15, trimMat)
  for (const tx of [cfg.w * 0.2, cfg.w * 0.2 + 1.45]) {
    if (Math.abs(tx) < cfg.w * 0.42) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 1.35, 14), tankMat)
      tank.position.set(tx, roofY + 0.85, -cfg.d * 0.18)
      tank.castShadow = true
      g.add(tank)
    }
  }
  // Rooftop AC condenser units
  addBox(g, 1.4, 0.8, 0.9, cfg.w * 0.02, roofY + 0.4, cfg.d * 0.22, concreteMat)

  // Front projecting balconies on apartments (clean solid glass/metal balustrade panels for low draw calls!)
  if (cfg.balconies) {
    const levels = Math.max(1, Math.floor((cfg.h - 3.6) / 3.4))
    const railPanelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.5, transparent: true, opacity: 0.72 })
    for (let lv = 1; lv <= levels; lv++) {
      const by = 3.2 + lv * 3.1
      if (by > roofY - 1.2) break
      for (const bx of [-cfg.w * 0.27, cfg.w * 0.27]) {
        addBox(g, cfg.w * 0.32, 0.2, 1.15, bx, by, cfg.d / 2 + 0.52, trimMat, false, true)
        addBox(g, cfg.w * 0.32, 0.08, 0.08, bx, by + 0.92, cfg.d / 2 + 1.04, darkMetal, false, false)
        addBox(g, cfg.w * 0.31, 0.78, 0.05, bx, by + 0.48, cfg.d / 2 + 1.04, railPanelMat, false, false)
      }
    }
  }

  // Shopfront awning & Indian signage board facing the intersection
  if (cfg.awningColor) {
    const awnMat = new THREE.MeshStandardMaterial({ color: cfg.awningColor, roughness: 0.72 })
    const awning = addBox(g, cfg.w * 0.86, 0.12, 1.65, 0, 3.25, cfg.d / 2 + 0.78, awnMat)
    awning.rotation.x = 0.26
    for (const px of [-cfg.w * 0.4, 0, cfg.w * 0.4]) {
      addBox(g, 0.08, 3.05, 0.08, px, 1.52, cfg.d / 2 + 1.48, darkMetal)
    }
  }

  if (cfg.signTex) {
    const signMat = new THREE.MeshStandardMaterial({
      map: cfg.signTex,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: cfg.signTex,
      emissiveIntensity: 0.18,
      roughness: 0.4,
    })
    addBox(g, Math.min(cfg.w * 0.72, 7.6), 1.35, 0.16, 0, 4.15, cfg.d / 2 + 0.28, signMat, false, false)
  }

  return g
}

export function buildIndianEnvironment(tex: PbrTextureBundle): BuiltEnvironment {
  const group = new THREE.Group()
  const buildingNightMats: THREE.MeshStandardMaterial[] = []
  const lampGlowMats: THREE.MeshBasicMaterial[] = []
  const streetPointLights: THREE.PointLight[] = []
  const signalCones: THREE.Mesh[] = []
  const signalBulbs: BuiltEnvironment['signalBulbs'] = []
  const beaconMats: THREE.MeshBasicMaterial[] = []

  // Procedural sky dome with dynamic gradient shader
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(0x5288c4) },
      uHorizonColor: { value: new THREE.Color(0xcfe0f0) },
      uBottomColor: { value: new THREE.Color(0xa6b2a2) },
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uBottomColor;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition).y;
        vec3 col = h >= 0.0
          ? mix(uHorizonColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.55))
          : mix(uHorizonColor, uBottomColor, clamp(-h * 4.0, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(210, 28, 16), skyMat)
  skyDome.userData.dynamic = true
  group.add(skyDome)

  // Ground verge with textured grass/soil
  const groundMat = new THREE.MeshStandardMaterial({ map: tex.grassMap, roughness: 0.96, metalness: 0.0 })
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 180), groundMat)
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  ground.userData.dynamic = true
  group.add(ground)

  // Asphalt urban carriageway (E-W main corridor, 13.6m wide)
  const roadMat = new THREE.MeshStandardMaterial({
    map: tex.asphaltMap,
    bumpMap: tex.asphaltBump,
    bumpScale: 0.06,
    roughness: 0.86,
    metalness: 0.05,
  })
  const road = new THREE.Mesh(new THREE.PlaneGeometry(140, 13.6), roadMat)
  road.rotation.x = -Math.PI / 2
  road.position.y = 0.02
  road.receiveShadow = true
  road.userData.dynamic = true
  group.add(road)

  // Raised concrete paver footpaths on both sides (0.18m kerb height)
  const paverMat = new THREE.MeshStandardMaterial({
    map: tex.paverMap,
    bumpMap: tex.paverBump,
    bumpScale: 0.03,
    roughness: 0.88,
  })
  for (const side of [-1, 1]) {
    addBox(group, 140, 0.18, 4.6, 0, 0.09, side * 9.1, paverMat, false, true)
    // Tactile yellow warning strip at pedestrian crossing ramps
    const tactileMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.72 })
    addBox(group, 6.2, 0.02, 0.55, 0, 0.19, side * 7.25, tactileMat, false, true)
  }
  // N-S pedestrian connector footpaths split north/south of carriageway so zebra crossing stays 100% visible!
  addBox(group, 7.2, 0.16, 20.0, 0, 0.08, -16.9, paverMat, false, true)
  addBox(group, 7.2, 0.16, 20.0, 0, 0.08, 16.9, paverMat, false, true)

  // Instanced black & yellow Indian kerbstones along E-W road (1 draw call!)
  const kerbGeo = new THREE.BoxGeometry(1.95, 0.22, 0.36)
  const kerbMat = new THREE.MeshStandardMaterial({ map: tex.kerbMap, roughness: 0.8 })
  const kerbPositions: Array<[number, number]> = []
  for (let i = -32; i <= 32; i++) {
    if (Math.abs(i) < 2) continue // keep crosswalk curb ramp clear
    kerbPositions.push([i * 2.0, -6.95])
    kerbPositions.push([i * 2.0, 6.95])
  }
  const kerbInst = new THREE.InstancedMesh(kerbGeo, kerbMat, kerbPositions.length)
  kerbInst.receiveShadow = true
  kerbInst.castShadow = true
  const dummy = new THREE.Object3D()
  kerbPositions.forEach(([kx, kz], idx) => {
    dummy.position.set(kx, 0.11, kz)
    dummy.rotation.set(0, 0, 0)
    dummy.updateMatrix()
    kerbInst.setMatrixAt(idx, dummy.matrix)
  })
  group.add(kerbInst)

  // Storm-drain cast-iron grates inset along gutter
  const drainMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.65, metalness: 0.7 })
  for (const dx of [-18, -9, 9, 18]) {
    for (const dz of [-6.45, 6.45]) {
      addBox(group, 0.9, 0.02, 0.42, dx, 0.032, dz, drainMat, false, true)
    }
  }

  // Painted central median double-yellow lines + raised planted median islands outside crossing
  const yMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.7 })
  const wMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 })
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.9 })
  const shrubMat = new THREE.MeshStandardMaterial({ color: 0x3b6e3c, roughness: 0.85 })
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xd946ef, roughness: 0.75 })

  for (const segX of [-36, 36]) {
    const mLine = new THREE.Mesh(new THREE.PlaneGeometry(54, 0.14), yMat)
    mLine.rotation.x = -Math.PI / 2
    mLine.position.set(segX, 0.04, -0.35)
    group.add(mLine)
    const mLine2 = mLine.clone()
    mLine2.position.z = 0.35
    group.add(mLine2)

    // Raised concrete divider curb well away from crosswalk conflict zone
    addBox(group, 34, 0.22, 0.68, segX > 0 ? 31 : -31, 0.11, 0, concreteMat)
    // Low median shrubs
    for (let sx = 16; sx <= 44; sx += 4.5) {
      const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), shrubMat)
      shrub.scale.set(1.5, 0.65, 0.75)
      shrub.position.set(segX > 0 ? sx : -sx, 0.42, 0)
      shrub.castShadow = true
      group.add(shrub)
      if (sx % 9 === 1) {
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), flowerMat)
        fl.position.set(segX > 0 ? sx : -sx, 0.62, 0.12)
        group.add(fl)
      }
    }
  }

  // Dashed lane dividers + speed-breaker rumble strips ahead of crossing
  for (let x = -56; x <= 56; x += 6.5) {
    if (Math.abs(x) < 6) continue
    for (const z of [-3.4, 3.4]) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 0.15), wMat)
      dash.rotation.x = -Math.PI / 2
      dash.position.set(x, 0.042, z)
      group.add(dash)
    }
  }

  // Raised asphalt speed breaker & painted rumble stripes approaching crossing
  const sbMat = new THREE.MeshStandardMaterial({ color: 0x333942, roughness: 0.85 })
  for (const sbx of [-11.5, 11.5]) {
    const bump = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 13.0, 12, 1, false, 0, Math.PI), sbMat)
    bump.rotation.z = Math.PI / 2
    bump.rotation.x = Math.PI / 2
    bump.scale.set(0.22, 1.0, 1.2)
    bump.position.set(sbx, 0.01, 0)
    bump.receiveShadow = true
    group.add(bump)
    for (let z = -5.6; z <= 5.6; z += 1.6) {
      const chev = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.65), yMat)
      chev.rotation.x = -Math.PI / 2
      chev.position.set(sbx, 0.115, z)
      group.add(chev)
    }
  }

  // Painted "SLOW" road stencils
  const slowMat = new THREE.MeshBasicMaterial({ map: tex.slowStencil, transparent: true, opacity: 0.88 })
  for (const [sx, sz, rot] of [[-16.5, 3.2, 0], [16.5, -3.2, Math.PI]] as Array<[number, number, number]>) {
    const st = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), slowMat)
    st.rotation.x = -Math.PI / 2
    st.rotation.z = rot
    st.position.set(sx, 0.046, sz)
    group.add(st)
  }

  // Crisp Zebra Crosswalk Stripes (elevated cleanly above asphalt at y = 0.052)
  for (let z = -5.85; z <= 5.85; z += 1.3) {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.72), wMat)
    stripe.rotation.x = -Math.PI / 2
    stripe.position.set(0, 0.052, z)
    stripe.receiveShadow = true
    group.add(stripe)
  }

  // Signal stop bars (colored dynamically by phase)
  const stopBarEW = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 6.4), new THREE.MeshBasicMaterial({ color: 0x22c55e }))
  stopBarEW.rotation.x = -Math.PI / 2
  stopBarEW.position.set(-4.35, 0.056, 3.2)
  stopBarEW.userData.dynamic = true
  group.add(stopBarEW)

  const stopBarNS = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 6.4), new THREE.MeshBasicMaterial({ color: 0xef4444 }))
  stopBarNS.rotation.x = -Math.PI / 2
  stopBarNS.position.set(4.35, 0.056, -3.2)
  stopBarNS.userData.dynamic = true
  group.add(stopBarNS)

  // Conflict zone highlight plane & occlusion volume
  const conflictZoneMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 12.6),
    new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.12, side: THREE.DoubleSide })
  )
  conflictZoneMesh.rotation.x = -Math.PI / 2
  conflictZoneMesh.position.set(0, 0.052, 0)
  conflictZoneMesh.userData.dynamic = true
  group.add(conflictZoneMesh)

  const occlusionMesh = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 2.2, 3.8),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.22 })
  )
  occlusionMesh.position.set(-3.0, 1.1, 3.2)
  occlusionMesh.visible = false
  occlusionMesh.userData.dynamic = true
  group.add(occlusionMesh)

  // Pedestrian metal guardrails along footpaths (leaving crosswalk opening unobstructed; instanced posts for speed)
  const railMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.68 })
  const postPositions: Array<[number, number]> = []
  for (const side of [-1, 1]) {
    for (const segX of [-16, 16]) {
      const len = 18
      addBox(group, len, 0.06, 0.06, segX, 1.05, side * 7.12, railMat, false, false)
      addBox(group, len, 0.05, 0.05, segX, 0.62, side * 7.12, railMat, false, false)
      for (let px = segX - len / 2; px <= segX + len / 2; px += 3.0) {
        postPositions.push([px, side * 7.12])
      }
    }
  }
  const postGeo = new THREE.BoxGeometry(0.07, 0.96, 0.07)
  const postInst = new THREE.InstancedMesh(postGeo, railMat, postPositions.length)
  postPositions.forEach(([px, pz], idx) => {
    dummy.position.set(px, 0.66, pz)
    dummy.rotation.set(0, 0, 0)
    dummy.updateMatrix()
    postInst.setMatrixAt(idx, dummy.matrix)
  })
  group.add(postInst)

  // Indian Bus Stop Shelter (near north-west approach, completely clear of lanes!)
  const shelter = new THREE.Group()
  shelter.position.set(-14.5, 0.18, -9.2)
  const shelterSteel = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.4, metalness: 0.7 })
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.35, metalness: 0.45 })
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.72 })
  for (const bx of [-2.8, 0, 2.8]) {
    addBox(shelter, 0.12, 2.55, 0.12, bx, 1.28, -0.9, shelterSteel)
  }
  const sRoof = addBox(shelter, 6.4, 0.12, 2.35, 0, 2.6, 0, roofMat)
  sRoof.rotation.x = 0.08
  addBox(shelter, 5.6, 0.1, 0.5, 0, 0.48, -0.42, benchMat)
  addBox(shelter, 5.6, 1.5, 0.08, 0, 1.4, -0.92, new THREE.MeshStandardMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.42, roughness: 0.15 }))
  addBox(shelter, 3.8, 0.85, 0.14, 0, 2.98, 1.05, new THREE.MeshStandardMaterial({ map: tex.signBusStop, roughness: 0.35 }))
  group.add(shelter)

  // Overhead / Mast-Arm Indian Traffic Signals with glowing LED lenses + translucent cones
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.42 })
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 })
  for (const [px, pz, isEW, armDir] of [
    [-4.8, 7.6, true, -1],
    [4.8, -7.6, false, 1],
    [4.8, 7.6, true, -1],
    [-4.8, -7.6, false, 1],
  ] as Array<[number, number, boolean, number]>) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, 6.2, 10), poleMat)
    pole.position.set(px, 3.1, pz)
    pole.castShadow = true
    group.add(pole)
    // Mast arm cantilever toward road
    addBox(group, 0.12, 0.14, 2.6, px, 5.95, pz + armDir * 1.2, poleMat)
    const hx = px
    const hz = pz + armDir * 2.2
    addBox(group, 0.48, 1.38, 0.42, hx, 5.62, hz, housingMat)
    // LED Red / Yellow / Green bulbs
    const rMat = new THREE.MeshBasicMaterial({ color: 0x450a0a })
    const yMatB = new THREE.MeshBasicMaterial({ color: 0x422006 })
    const gMat = new THREE.MeshBasicMaterial({ color: 0x052e16 })
    for (const [ly, lmat] of [[6.04, rMat], [5.62, yMatB], [5.2, gMat]] as Array<[number, THREE.MeshBasicMaterial]>) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), lmat)
      b.position.set(hx + (isEW ? -0.22 : 0.22), ly, hz)
      b.userData.dynamic = true
      group.add(b)
    }
    signalBulbs.push({ red: rMat, yellow: yMatB, green: gMat, isEW })

    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(1.75, 4.4, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: isEW ? 0x22c55e : 0xef4444, transparent: true, opacity: 0.25, side: THREE.DoubleSide })
    )
    cone.position.set(hx, 3.2, hz)
    cone.userData = { isEW, dynamic: true }
    group.add(cone)
    signalCones.push(cone)
  }

  // Indian Roadside Traffic Signs (STOP, Zebra Crossing, School Zone, Speed 30)
  const addRoadSign = (sx: number, sz: number, rotY: number, map: THREE.CanvasTexture) => {
    const sg = new THREE.Group()
    sg.position.set(sx, 0.18, sz)
    sg.rotation.y = rotY
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 2.75, 8), poleMat)
    p.position.y = 1.38
    p.castShadow = true
    sg.add(p)
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.95),
      new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.1, side: THREE.DoubleSide, roughness: 0.35 })
    )
    face.position.set(0, 2.68, 0.06)
    sg.add(face)
    group.add(sg)
  }
  // Place crossing sign ahead of speed breaker so street-level camera sightline stays unobstructed
  addRoadSign(-12.2, 7.6, Math.PI / 2, tex.roadSignCrossing)
  addRoadSign(-18.5, 7.6, Math.PI / 2, tex.roadSignSpeed30)
  addRoadSign(8.2, -7.6, -Math.PI / 2, tex.roadSignSchool)
  addRoadSign(5.6, 7.9, 0, tex.roadSignStop)

  // V2X Roadside Edge Unit, multi-modal dome camera & solar-powered flashing crossing beacons (SIMULATED visual layer)
  const edgePole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 7.2, 10), poleMat)
  edgePole.position.set(-7.6, 3.6, 7.8)
  edgePole.castShadow = true
  group.add(edgePole)
  addBox(group, 0.72, 1.12, 0.44, -7.6, 1.85, 7.46, new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.4, roughness: 0.4 }))
  const edgeLed = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: 0x06b6d4 }))
  edgeLed.position.set(-7.6, 2.22, 7.22)
  group.add(edgeLed)
  addBox(group, 0.12, 0.12, 2.5, -7.6, 5.95, 6.55, poleMat)
  const camDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.3, roughness: 0.2 })
  )
  camDome.position.set(-7.6, 5.7, 5.38)
  group.add(camDome)
  const v2xAntenna = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.1, 8), housingMat)
  v2xAntenna.position.set(-7.6, 7.75, 7.8)
  group.add(v2xAntenna)

  for (const [sx, sz] of [[-8.6, 5.2], [5.8, -6.2]] as Array<[number, number]>) {
    const sPole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 3.4, 8), poleMat)
    sPole.position.set(sx, 1.7, sz)
    sPole.castShadow = true
    group.add(sPole)
    const panel = addBox(group, 0.92, 0.06, 0.54, sx, 3.48, sz, new THREE.MeshStandardMaterial({ color: 0x1e3a8a, metalness: 0.7, roughness: 0.25 }))
    panel.rotation.x = 0.45
    const sign = addBox(group, 0.72, 0.72, 0.08, sx, 2.56, sz, new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }))
    sign.rotation.z = Math.PI / 4
    const bMat = new THREE.MeshBasicMaterial({ color: 0x475569 })
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 12), bMat)
    beacon.position.set(sx, 1.96, sz)
    beacon.userData.dynamic = true
    group.add(beacon)
    beaconMats.push(bMat)
  }

  // Curved Indian LED Streetlights with emissive glow at evening/night
  for (const lx of [-24, -8, 8, 24]) {
    for (const side of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 7.8, 8), poleMat)
      pole.position.set(lx, 3.9, side * 10.6)
      pole.castShadow = true
      group.add(pole)
      addBox(group, 0.12, 0.1, 2.3, lx, 7.75, side * 9.5, poleMat)
      const glowMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
      lampGlowMats.push(glowMat)
      const lamp = addBox(group, 0.42, 0.14, 0.72, lx, 7.68, side * 8.45, glowMat, false, false)
      lamp.userData.dynamic = true
    }
  }
  // 2 subtle warm PointLights near crosswalk for night illumination (budgeted for high FPS!)
  for (const [px, pz] of [[-8, 8], [8, -8]] as Array<[number, number]>) {
    const pl = new THREE.PointLight(0xffd28a, 0, 34, 1.5)
    pl.position.set(px, 7.2, pz)
    group.add(pl)
    streetPointLights.push(pl)
  }

  // Shared building materials across all modular Indian buildings for aggressive draw-call batching
  const trimCache = new Map<number, THREE.MeshStandardMaterial>()
  const sharedEnvMats: SharedEnvMaterials = {
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.5, metalness: 0.65 }),
    concreteMat,
    tankMat: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.42 }),
    trimCache,
    getTrim: (color: number) => {
      let m = trimCache.get(color)
      if (!m) {
        m = new THREE.MeshStandardMaterial({ color, roughness: 0.78 })
        trimCache.set(color, m)
      }
      return m
    },
  }

  // Connected 4x3 city road grid (EXACT 1:1 match to city-road-network.ts — 13 nodes, 18 bidirectional edges!)
  // E-W: North Hospital Loop (z=-26), Main Arterial (z=0), South Market Bypass (z=+26) from x=-55.6 to +55.6
  // N-S: Far-West Service (x=-52), West Connector (x=-26), East Connector (x=+26), Far-East Ring (x=+52)
  const roadNetMat = new THREE.MeshStandardMaterial({
    map: tex.asphaltMap, bumpMap: tex.asphaltBump, bumpScale: 0.04, roughness: 0.88,
  })
  for (const rz of [-26, 26]) {
    const loop = new THREE.Mesh(new THREE.PlaneGeometry(111.2, 7.2), roadNetMat)
    loop.rotation.x = -Math.PI / 2
    loop.position.set(0, 0.018, rz)
    loop.receiveShadow = true
    group.add(loop)
    // Dashed centre line across entire corridor (skipping junction boxes)
    for (let lx = -48; lx <= 48; lx += 6) {
      if (Math.abs(Math.abs(lx) - 26) < 4 || Math.abs(lx) > 49) continue
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.14), wMat)
      dash.rotation.x = -Math.PI / 2
      dash.position.set(lx, 0.032, rz)
      group.add(dash)
    }
  }
  for (const cx of [-52, -26, 26, 52]) {
    const conn = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 59.2), roadNetMat)
    conn.rotation.x = -Math.PI / 2
    conn.position.set(cx, 0.019, 0)
    conn.receiveShadow = true
    group.add(conn)
    for (let lz = -22; lz <= 22; lz += 6) {
      if (Math.abs(lz) < 8) continue
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 2.6), wMat)
      dash.rotation.x = -Math.PI / 2
      dash.position.set(cx, 0.034, lz)
      group.add(dash)
    }
  }
  // Indian Petrol Station Canopy at SE Corner (x=40, z=36.5) — clear of all roads!
  const petrol = new THREE.Group()
  petrol.position.set(40, 0.06, 36.5)
  addBox(petrol, 11.5, 0.25, 7.5, 0, 0.125, 0, concreteMat, false, true)
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.38, metalness: 0.35 })
  const fasciaMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42 })
  addBox(petrol, 10.6, 0.65, 6.6, 0, 4.4, 0, canopyMat)
  addBox(petrol, 10.8, 0.22, 6.8, 0, 4.08, 0, fasciaMat, false, false)
  for (const px of [-3.8, 3.8]) {
    for (const pz of [-2.0, 2.0]) {
      addBox(petrol, 0.34, 4.1, 0.34, px, 2.05, pz, sharedEnvMats.darkMetal)
    }
  }
  for (const dx of [-2.0, 2.0]) {
    addBox(petrol, 0.65, 1.55, 0.52, dx, 0.9, 0, new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }))
  }
  group.add(petrol)

  // Dynamic Emergency & Incident Props (strictly toggled by city simulation stage!)
  const barriersGroup = new THREE.Group()
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 })
  const whiteBarMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
  for (const [bx, bz, rot] of [
    [-4.6, 1.4, Math.PI / 2],
    [-4.6, 3.6, Math.PI / 2],
    [4.4, 1.4, Math.PI / 2],
    [4.4, 3.6, Math.PI / 2],
  ] as Array<[number, number, number]>) {
    const bar = new THREE.Group()
    bar.position.set(bx, 0, bz)
    bar.rotation.y = rot
    addBox(bar, 1.5, 0.28, 0.16, 0, 0.72, 0, orangeMat)
    addBox(bar, 1.5, 0.18, 0.18, 0, 0.42, 0, whiteBarMat)
    for (const lx of [-0.62, 0.62]) addBox(bar, 0.12, 0.85, 0.18, lx, 0.42, 0, sharedEnvMats.darkMetal)
    barriersGroup.add(bar)
  }
  for (const [cx, cz] of [[-5.6, 0.4], [-5.6, 2.6], [-5.6, 4.8], [5.4, 0.4], [5.4, 2.6]] as Array<[number, number]>) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.68, 10), orangeMat)
    cone.position.set(cx, 0.34, cz)
    barriersGroup.add(cone)
  }
  barriersGroup.visible = false
  group.add(barriersGroup)

  const incidentPerimeter = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 3.15, 32),
    new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  )
  incidentPerimeter.rotation.x = -Math.PI / 2
  incidentPerimeter.position.set(0, 0.08, 1.6)
  incidentPerimeter.visible = false
  group.add(incidentPerimeter)

  const closureZoneMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(10.5, 4.2),
    new THREE.MeshBasicMaterial({ color: 0xdc2626, transparent: true, opacity: 0.24, side: THREE.DoubleSide })
  )
  closureZoneMesh.rotation.x = -Math.PI / 2
  closureZoneMesh.position.set(-1.0, 0.06, 2.0)
  closureZoneMesh.visible = false
  group.add(closureZoneMesh)

  const congestionHeatMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 3.6),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.22, side: THREE.DoubleSide })
  )
  congestionHeatMesh.rotation.x = -Math.PI / 2
  congestionHeatMesh.position.set(-22, 0.055, 1.8)
  congestionHeatMesh.visible = false
  group.add(congestionHeatMesh)

  // TRAFFIC POLICE CHOWKI kiosk beside junction
  const chowki = new THREE.Group()
  chowki.position.set(11.4, 0.18, -10.8)
  addBox(chowki, 2.8, 2.5, 2.6, 0, 1.25, 0, new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 }))
  addBox(chowki, 3.2, 0.35, 3.0, 0, 2.65, 0, new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.4 }))
  addBox(chowki, 2.6, 0.6, 0.12, 0, 3.05, 1.45, new THREE.MeshStandardMaterial({ map: tex.signPolice, roughness: 0.35 }), false, false)
  group.add(chowki)

  // CITY HOSPITAL & TRAUMA CENTRE (North-West Block facing Hospital Access Loop z = -26)
  const hospital = buildIndianBuilding({
    x: -39, z: -39.5, w: 20, h: 15.5, d: 12.0, facing: 'south',
    facade: tex.facadeSchool, nightMask: tex.facadeNightMask, style: 'school',
    trimColor: 0xf8fafc, awningColor: 0xdc2626, signTex: tex.signHospital,
  }, buildingNightMats, sharedEnvMats)
  // Rooftop Helipad circle "H"
  const helipad = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 6.8),
    new THREE.MeshBasicMaterial({ map: tex.helipadMap })
  )
  helipad.rotation.x = -Math.PI / 2
  helipad.position.set(3.5, 15.9, 1.5)
  hospital.add(helipad)
  // Red Cross emblem on roof parapet front
  const rcMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 })
  addBox(hospital, 1.8, 0.55, 0.14, 0, 11.8, 6.18, rcMat, false, false)
  addBox(hospital, 0.55, 1.8, 0.14, 0, 11.8, 6.18, rcMat, false, false)
  group.add(hospital)

  // North-Center Block (safely inside x ∈ [-21, +21], z ∈ [-21, -12])
  group.add(buildIndianBuilding({
    x: -15.5, z: -17.4, w: 10.0, h: 13.8, d: 8.0, facing: 'south',
    facade: tex.facadeApartment, nightMask: tex.facadeNightMask, style: 'apartment',
    trimColor: 0xe7decb, balconies: true, awningColor: 0x0f766e, signTex: tex.signMedical,
  }, buildingNightMats, sharedEnvMats))

  group.add(buildIndianBuilding({
    x: -2.8, z: -17.6, w: 9.8, h: 10.6, d: 7.8, facing: 'south',
    facade: tex.facadeCommercial, nightMask: tex.facadeNightMask, style: 'commercial',
    trimColor: 0xead7c3, awningColor: 0xb45309, signTex: tex.signChai,
  }, buildingNightMats, sharedEnvMats))

  group.add(buildIndianBuilding({
    x: 11.8, z: -17.6, w: 12.6, h: 17.8, d: 8.0, facing: 'south',
    facade: tex.facadeOffice, nightMask: tex.facadeNightMask, style: 'office',
    trimColor: 0xcbd5e1, balconies: false,
  }, buildingNightMats, sharedEnvMats))

  // East Block (clear of x = +26 connector)
  group.add(buildIndianBuilding({
    x: 38.5, z: -18.5, w: 11.5, h: 9.8, d: 8.6, facing: 'south',
    facade: tex.facadeBrickShop, nightMask: tex.facadeNightMask, style: 'commercial',
    trimColor: 0xdfd3c3, awningColor: 0x1e3a8a, signTex: tex.signAutoCare,
  }, buildingNightMats, sharedEnvMats))

  // South-West Block (inside x ∈ [-21, -10], z ∈ [12, 21])
  group.add(buildIndianBuilding({
    x: -15.8, z: 17.4, w: 10.6, h: 10.2, d: 7.8, facing: 'north',
    facade: tex.facadeSchool, nightMask: tex.facadeNightMask, style: 'school',
    trimColor: 0xe2e8f0, signTex: tex.signSchool,
  }, buildingNightMats, sharedEnvMats))

  // South-East Block (inside x ∈ [10, 21], z ∈ [12, 21])
  group.add(buildIndianBuilding({
    x: 15.6, z: 17.5, w: 10.5, h: 13.2, d: 7.8, facing: 'north',
    facade: tex.facadeApartment, nightMask: tex.facadeNightMask, style: 'apartment',
    trimColor: 0xede6d6, balconies: true, awningColor: 0x7f1d1d, signTex: tex.signBakery,
  }, buildingNightMats, sharedEnvMats))

  // Outer City District Blocks framing the Hospital Loop & Market Bypass
  group.add(buildIndianBuilding({
    x: 0, z: 38.0, w: 15.0, h: 9.6, d: 9.5, facing: 'north',
    facade: tex.facadeCommercial, nightMask: tex.facadeNightMask, style: 'commercial',
    trimColor: 0xe5d5c5, awningColor: 0x065f46, signTex: tex.signSuperMarket,
  }, buildingNightMats, sharedEnvMats))

  group.add(buildIndianBuilding({
    x: -24, z: 38.5, w: 13.0, h: 16.0, d: 9.5, facing: 'north',
    facade: tex.facadeApartment, nightMask: tex.facadeNightMask, style: 'apartment',
    trimColor: 0xe7decb, balconies: true,
  }, buildingNightMats, sharedEnvMats))

  group.add(buildIndianBuilding({
    x: 24, z: 38.5, w: 13.0, h: 14.5, d: 9.5, facing: 'north',
    facade: tex.facadeOffice, nightMask: tex.facadeNightMask, style: 'office',
    trimColor: 0xd1d5db,
  }, buildingNightMats, sharedEnvMats))

  group.add(buildIndianBuilding({
    x: 38.5, z: 18.0, w: 11.5, h: 12.2, d: 8.8, facing: 'north',
    facade: tex.facadeCommercial, nightMask: tex.facadeNightMask, style: 'commercial',
    trimColor: 0xe5d5c5, balconies: true,
  }, buildingNightMats, sharedEnvMats))

  group.add(buildIndianBuilding({
    x: -40.0, z: 18.0, w: 12.5, h: 15.2, d: 9.2, facing: 'north',
    facade: tex.facadeOffice, nightMask: tex.facadeNightMask, style: 'office',
    trimColor: 0xd1d5db,
  }, buildingNightMats, sharedEnvMats))

  group.add(buildIndianBuilding({
    x: -4.0, z: -38.5, w: 16.0, h: 19.5, d: 10.5, facing: 'south',
    facade: tex.facadeApartment, nightMask: tex.facadeNightMask, style: 'apartment',
    trimColor: 0xe7decb, balconies: true,
  }, buildingNightMats, sharedEnvMats))

  // Landscaped City Park Plaza (north-east corner, z ∈ [-44, -32], x ∈ [16, 44])
  addBox(group, 26, 0.08, 12, 28, 0.04, -38, new THREE.MeshStandardMaterial({ color: 0x4d7c49, roughness: 0.94 }), false, true)
  addBox(group, 22, 0.1, 2.2, 28, 0.05, -38, paverMat, false, true)

  // Low painted compound wall around Vidya Public School (south-west corner)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 })
  const wallCap = new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.6 })
  addBox(group, 10.8, 1.25, 0.28, -15.8, 0.62, 12.4, wallMat)
  addBox(group, 11.0, 0.14, 0.36, -15.8, 1.3, 12.4, wallCap)

  // Realistic Indian roadside trees (Neem / Rain-tree multi-branch canopy)
  const barkMat = new THREE.MeshStandardMaterial({
    map: tex.barkMap, bumpMap: tex.barkBump, bumpScale: 0.08, roughness: 0.94,
  })
  const leafMats = [
    new THREE.MeshStandardMaterial({ color: 0x2f6835, roughness: 0.86 }),
    new THREE.MeshStandardMaterial({ color: 0x3e7e3c, roughness: 0.84 }),
    new THREE.MeshStandardMaterial({ color: 0x528f42, roughness: 0.88 }),
  ]
  const treeCoords: Array<[number, number, number]> = [
    [-9.2, -12.4, 1.02],
    [6.8, -12.2, 0.94],
    [32.5, -12.4, 1.08],
    [-33.5, -12.8, 1.02],
    [-9.2, 12.4, 0.96],
    [9.2, 12.5, 1.08],
    [32.8, 12.6, 0.92],
    [-33.2, 12.4, 1.12],
    // City park canopy trees (north-east block)
    [19.5, -35.5, 1.15],
    [26.5, -34.8, 1.05],
    [33.5, -35.6, 1.12],
    [23.0, -41.2, 0.98],
    [31.5, -41.0, 1.18],
  ]
  treeCoords.forEach(([tx, tz, sc], idx) => {
    group.add(buildIndianTree(tx, tz, sc, idx, barkMat, leafMats))
  })

  // Slanted realistic rain streak LineSegments (much cleaner than dots!)
  const rainCount = 650
  const rainPositions = new Float32Array(rainCount * 6)
  for (let i = 0; i < rainCount; i++) {
    const rx = (Math.random() - 0.5) * 95
    const ry = Math.random() * 28
    const rz = (Math.random() - 0.5) * 65
    rainPositions[i * 6] = rx
    rainPositions[i * 6 + 1] = ry
    rainPositions[i * 6 + 2] = rz
    rainPositions[i * 6 + 3] = rx - 0.28
    rainPositions[i * 6 + 4] = ry - 1.35
    rainPositions[i * 6 + 5] = rz + 0.08
  }
  const rainGeo = new THREE.BufferGeometry()
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3))
  const rainLines = new THREE.LineSegments(
    rainGeo,
    new THREE.LineBasicMaterial({ color: 0xdbeafe, transparent: true, opacity: 0.48 })
  )
  rainLines.visible = false
  rainLines.userData.dynamic = true
  group.add(rainLines)

  // Consolidate static geometry sharing the same Material into single world-space batches
  const batchStats = batchStaticMeshesByMaterial(group)

  const dispose = () => {
    const disposedMats = new Set<THREE.Material>()
    group.traverse((obj) => {
      const m = obj as THREE.Mesh
      if (m.geometry) m.geometry.dispose()
      if (m.material) {
        const list = Array.isArray(m.material) ? m.material : [m.material]
        for (const mm of list) {
          if (!disposedMats.has(mm)) {
            disposedMats.add(mm)
            mm.dispose()
          }
        }
      }
    })
  }

  return {
    group,
    signalCones,
    signalBulbs,
    beaconMats,
    stopBarEW,
    stopBarNS,
    conflictZoneMesh,
    occlusionMesh,
    barriersGroup,
    incidentPerimeter,
    closureZoneMesh,
    congestionHeatMesh,
    roadMat,
    groundMat,
    buildingNightMats,
    lampGlowMats,
    streetPointLights,
    skyMat,
    rainLines,
    rainPositions,
    batchStats,
    dispose,
  }
}
