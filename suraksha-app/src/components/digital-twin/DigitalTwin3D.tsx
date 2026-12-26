'use client'

import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { VisibilityCondition } from '@/lib/digital-twin-engine'
import { createEnvironmentMap, createPbrTextureBundle, type PbrTextureBundle } from './pbr-textures'
import { buildIndianEnvironment, type BuiltEnvironment } from './indian-environment'
import { createActorRig, type ActorRig } from './indian-actors'

export type CameraPreset =
  | 'city_overview'
  | 'iso_sumo'
  | 'street_crossing'
  | 'pedestrian_pov'
  | 'driver_hud'
  | 'mumbai_cctv'
  | 'accident_scene'
  | 'ambulance_follow'
  | 'congestion_view'
  | 'hospital_view'
  | 'top_down'
  | 'free_orbit'

export type AtmospherePreset = 'auto' | 'clear_day' | 'morning' | 'evening' | 'night' | 'rain' | 'fog'
export type RenderQuality = 'low' | 'medium' | 'high'

export interface PerfStats {
  fps: number
  frameTimeMs: number
  drawCalls: number
  triangles: number
  geometries: number
  textures: number
  pooledActors: number
  quality: RenderQuality
}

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
  yielding?: boolean
  incidentAffected?: boolean
  emergencyLightsOn?: boolean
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
  atmosphere?: AtmospherePreset
  quality?: RenderQuality
  occlusionEnabled: boolean
  cameraFailure: boolean
  simTimeS: number
  cameraPreset: CameraPreset
  showTrajectories: boolean
  showPredictedPaths: boolean
  showSignalCones: boolean
  showRelationColors: boolean
  showDistanceLine?: boolean
  showTrackLabels?: boolean
  ambulanceRoute?: Array<[number, number]>
  showAmbulanceRoute?: boolean
  diversionRoute?: Array<[number, number]>
  showDiversionRoute?: boolean
  barriersDeployed?: boolean
  incidentPoint?: { x: number; y: number } | null
  closureActive?: boolean
  congestionActive?: boolean
  showCongestionHeatmap?: boolean
  selectedTrackId?: string | null
  onSelectTrack?: (id: string) => void
  onPerfStats?: (stats: PerfStats) => void
}

function toThree(x: number, y: number, crossingX: number): [number, number] {
  return [x - crossingX, -y]
}

interface AtmosphereConfig {
  skyTop: number
  skyHorizon: number
  fogColor: number
  fogNear: number
  fogFar: number
  ambientColor: number
  ambientIntensity: number
  hemiSky: number
  hemiGround: number
  hemiIntensity: number
  sunColor: number
  sunIntensity: number
  sunPos: [number, number, number]
  roadRoughness: number
  roadColorTint: number
  windowEmissive: number
  streetLightPower: number
  isLowLight: boolean
  isRain: boolean
}

const ATMOSPHERES: Record<Exclude<AtmospherePreset, 'auto'>, AtmosphereConfig> = {
  clear_day: {
    skyTop: 0x3b78b8, skyHorizon: 0xd4e4f2, fogColor: 0xd4e4f2, fogNear: 68, fogFar: 195,
    ambientColor: 0xffffff, ambientIntensity: 0.42, hemiSky: 0xdbeafe, hemiGround: 0x7c846f, hemiIntensity: 0.72,
    sunColor: 0xfff5e0, sunIntensity: 1.85, sunPos: [32, 46, 26],
    roadRoughness: 0.86, roadColorTint: 0xffffff, windowEmissive: 0, streetLightPower: 0, isLowLight: false, isRain: false,
  },
  morning: {
    skyTop: 0x5c8ab5, skyHorizon: 0xfde2c4, fogColor: 0xf6dcc4, fogNear: 52, fogFar: 165,
    ambientColor: 0xfff0dc, ambientIntensity: 0.4, hemiSky: 0xfde8d0, hemiGround: 0x6f7363, hemiIntensity: 0.65,
    sunColor: 0xffd199, sunIntensity: 1.65, sunPos: [48, 19, -22],
    roadRoughness: 0.84, roadColorTint: 0xfbf2e8, windowEmissive: 0.12, streetLightPower: 0.35, isLowLight: false, isRain: false,
  },
  evening: {
    skyTop: 0x313866, skyHorizon: 0xf29f6d, fogColor: 0xc28a74, fogNear: 42, fogFar: 140,
    ambientColor: 0xffd6b3, ambientIntensity: 0.32, hemiSky: 0xf3a67b, hemiGround: 0x453b42, hemiIntensity: 0.55,
    sunColor: 0xff9b54, sunIntensity: 1.4, sunPos: [-48, 14, 24],
    roadRoughness: 0.78, roadColorTint: 0xe6d4cc, windowEmissive: 0.68, streetLightPower: 1.6, isLowLight: true, isRain: false,
  },
  night: {
    skyTop: 0x050914, skyHorizon: 0x162238, fogColor: 0x0e1726, fogNear: 28, fogFar: 98,
    ambientColor: 0x94b8e6, ambientIntensity: 0.24, hemiSky: 0x1e3a5f, hemiGround: 0x12151a, hemiIntensity: 0.32,
    sunColor: 0xbad6f7, sunIntensity: 0.45, sunPos: [-20, 32, -28],
    roadRoughness: 0.72, roadColorTint: 0x93a4bd, windowEmissive: 1.15, streetLightPower: 2.8, isLowLight: true, isRain: false,
  },
  rain: {
    skyTop: 0x4b5b6b, skyHorizon: 0x899aa8, fogColor: 0x7e8f9e, fogNear: 26, fogFar: 92,
    ambientColor: 0xcbd5e1, ambientIntensity: 0.45, hemiSky: 0x94a3b8, hemiGround: 0x475569, hemiIntensity: 0.58,
    sunColor: 0xe2e8f0, sunIntensity: 0.72, sunPos: [20, 42, 18],
    roadRoughness: 0.22, roadColorTint: 0x9aa5b1, windowEmissive: 0.42, streetLightPower: 1.35, isLowLight: true, isRain: true,
  },
  fog: {
    skyTop: 0xaab4be, skyHorizon: 0xd4dbe0, fogColor: 0xcbd2d9, fogNear: 14, fogFar: 56,
    ambientColor: 0xe2e8f0, ambientIntensity: 0.55, hemiSky: 0xe2e8f0, hemiGround: 0x94a3b8, hemiIntensity: 0.68,
    sunColor: 0xf1f5f9, sunIntensity: 0.65, sunPos: [18, 36, 20],
    roadRoughness: 0.68, roadColorTint: 0xd1d5db, windowEmissive: 0.22, streetLightPower: 0.9, isLowLight: true, isRain: false,
  },
}

function makeDistanceBadge(text: string, colorHex: string): THREE.Sprite {
  const c = document.createElement('canvas')
  c.width = 220
  c.height = 56
  const ctx = c.getContext('2d')!
  ctx.fillStyle = 'rgba(15,23,42,0.9)'
  ctx.beginPath()
  ctx.roundRect(4, 4, 212, 48, 12)
  ctx.fill()
  ctx.strokeStyle = colorHex
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 24px monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 110, 29)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }))
  sp.scale.set(2.3, 0.58, 1)
  return sp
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
  atmosphere = 'auto',
  quality = 'high',
  occlusionEnabled,
  cameraFailure,
  simTimeS,
  cameraPreset,
  showTrajectories,
  showPredictedPaths,
  showSignalCones,
  showRelationColors,
  showDistanceLine = true,
  showTrackLabels = true,
  ambulanceRoute,
  showAmbulanceRoute = true,
  diversionRoute,
  showDiversionRoute = true,
  barriersDeployed = false,
  incidentPoint = null,
  closureActive = false,
  congestionActive = false,
  showCongestionHeatmap = true,
  selectedTrackId,
  onSelectTrack,
  onPerfStats,
}: DigitalTwin3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [webglError, setWebglError] = useState<string | null>(null)

  const latestPropsRef = useRef({
    actors, crossingX, cameraPreset, isLowLight: false, showTrackLabels, quality, onPerfStats,
  })

  const sceneRef = useRef<{
    renderer: THREE.WebGLRenderer
    scene: THREE.Scene
    camera: THREE.PerspectiveCamera
    controls: OrbitControls
    env: BuiltEnvironment
    textures: PbrTextureBundle
    envMap: THREE.Texture | null
    actorsGroup: THREE.Group
    overlayGroup: THREE.Group
    rigPool: Map<string, ActorRig>
    ambientLight: THREE.AmbientLight
    hemiLight: THREE.HemisphereLight
    dirLight: THREE.DirectionalLight
    currentAtmoKey: string
  } | null>(null)

  // Initialize Three.js WebGL scene once with PBR pipeline
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const width = el.clientWidth || 920
    const height = el.clientHeight || 480

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      })
    } catch {
      const t = window.setTimeout(() => setWebglError('WebGL unavailable in this browser; switch to 2.5D schematic view.'), 0)
      return () => window.clearTimeout(t)
    }

    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.04
    renderer.outputColorSpace = THREE.SRGBColorSpace
    el.innerHTML = ''
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0xd4e4f2)
    scene.fog = new THREE.Fog(0xd4e4f2, 68, 195)

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.25, 290)
    camera.position.set(-7, 16.5, 25.5)

    // Raycaster for interactive click-to-select vehicles/pedestrians/ambulances
    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()
    const onCanvasClick = (ev: MouseEvent) => {
      const sNow = sceneRef.current
      if (!sNow) return
      const rect = renderer.domElement.getBoundingClientRect()
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(pointer, camera)
      const hits = raycaster.intersectObjects(sNow.actorsGroup.children, true)
      for (const h of hits) {
        let obj: THREE.Object3D | null = h.object
        while (obj) {
          if (obj.userData?.trackId) {
            onSelectTrack?.(String(obj.userData.trackId))
            return
          }
          obj = obj.parent
        }
      }
    }
    renderer.domElement.addEventListener('click', onCanvasClick)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.maxPolarAngle = Math.PI / 2 - 0.03
    controls.minDistance = 5
    controls.maxDistance = 125
    controls.target.set(0, 1.2, -2.5)

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.42)
    scene.add(ambientLight)
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x7c846f, 0.72)
    scene.add(hemiLight)

    const dirLight = new THREE.DirectionalLight(0xfff5e0, 1.85)
    dirLight.position.set(32, 46, 26)
    dirLight.castShadow = true
    dirLight.shadow.mapSize.set(2048, 2048)
    dirLight.shadow.bias = -0.0005
    dirLight.shadow.camera.left = -46
    dirLight.shadow.camera.right = 46
    dirLight.shadow.camera.top = 34
    dirLight.shadow.camera.bottom = -34
    dirLight.shadow.camera.near = 5
    dirLight.shadow.camera.far = 140
    scene.add(dirLight)

    const textures = createPbrTextureBundle()
    let envMap: THREE.Texture | null = null
    try {
      envMap = createEnvironmentMap(renderer, 0x3b78b8, 0xd4e4f2, 0x7a8072)
      scene.environment = envMap
    } catch {
      envMap = null
    }
    const env = buildIndianEnvironment(textures)
    scene.add(env.group)

    const actorsGroup = new THREE.Group()
    const overlayGroup = new THREE.Group()
    scene.add(actorsGroup)
    scene.add(overlayGroup)

    const rigPool = new Map<string, ActorRig>()

    sceneRef.current = {
      renderer, scene, camera, controls, env, textures, envMap,
      actorsGroup, overlayGroup, rigPool, ambientLight, hemiLight, dirLight,
      currentAtmoKey: '',
    }

    let rafId = 0
    let lastTime = performance.now()
    let fpsFrames = 0
    let fpsAccum = 0
    let lastReport = lastTime

    const animate = () => {
      rafId = requestAnimationFrame(animate)
      const now = performance.now()
      const dt = Math.min(0.08, (now - lastTime) / 1000)
      lastTime = now
      fpsFrames += 1
      fpsAccum += dt

      controls.update()

      // Smoothly animate rain streak segments
      if (env.rainLines.visible) {
        const attr = env.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute
        const arr = env.rainPositions
        const fall = dt * 30
        for (let i = 0; i < arr.length; i += 6) {
          arr[i + 1] -= fall
          arr[i + 4] -= fall
          if (arr[i + 4] < 0) {
            const dy = 28 + Math.random() * 4
            arr[i + 1] = dy
            arr[i + 4] = dy - 1.35
          }
        }
        attr.needsUpdate = true
      }

      // Smoothly animate actor rigs (wheel spin + pedestrian gait + smooth lerp)
      const lp = latestPropsRef.current
      const darkHud = lp.cameraPreset === 'driver_hud'
      for (const a of lp.actors) {
        const rig = rigPool.get(a.trackId)
        if (!rig) continue
        const [tx, tz] = toThree(a.x, a.y, lp.crossingX)
        rig.root.position.x += (tx - rig.root.position.x) * Math.min(1, dt * 16)
        rig.root.position.z += (tz - rig.root.position.z) * Math.min(1, dt * 16)
        rig.update(a, dt, lp.isLowLight, darkHud, lp.showTrackLabels)
      }

      renderer.render(scene, camera)

      // Emit genuinely measured Three.js performance telemetry every 500ms
      if (now - lastReport >= 500 && lp.onPerfStats) {
        const avgFrameMs = fpsFrames > 0 ? (fpsAccum / fpsFrames) * 1000 : 16.7
        const fps = avgFrameMs > 0 ? Math.min(120, 1000 / avgFrameMs) : 0
        lp.onPerfStats({
          fps: Number(fps.toFixed(1)),
          frameTimeMs: Number(avgFrameMs.toFixed(1)),
          drawCalls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          geometries: renderer.info.memory.geometries,
          textures: renderer.info.memory.textures,
          pooledActors: rigPool.size,
          quality: lp.quality,
        })
        fpsFrames = 0
        fpsAccum = 0
        lastReport = now
      }
    }
    animate()

    const ro = new ResizeObserver(() => {
      const w = el.clientWidth || 920
      const h = el.clientHeight || 480
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    })
    ro.observe(el)

    return () => {
      cancelAnimationFrame(rafId)
      ro.disconnect()
      renderer.domElement.removeEventListener('click', onCanvasClick)
      rigPool.forEach((rig) => rig.dispose())
      rigPool.clear()
      env.dispose()
      textures.dispose()
      envMap?.dispose()
      controls.dispose()
      renderer.dispose()
      sceneRef.current = null
    }
  }, [])

  // Apply adaptive quality tier dynamically
  useEffect(() => {
    const s = sceneRef.current
    if (!s) return
    const dpr = window.devicePixelRatio || 1
    if (quality === 'low') {
      s.renderer.setPixelRatio(1)
      s.renderer.shadowMap.enabled = false
    } else if (quality === 'medium') {
      s.renderer.setPixelRatio(Math.min(dpr, 1.5))
      s.renderer.shadowMap.enabled = true
      s.dirLight.shadow.mapSize.set(1024, 1024)
      s.dirLight.shadow.map?.dispose()
      s.dirLight.shadow.map = null
    } else {
      s.renderer.setPixelRatio(Math.min(dpr, 2))
      s.renderer.shadowMap.enabled = true
      s.dirLight.shadow.mapSize.set(2048, 2048)
      s.dirLight.shadow.map?.dispose()
      s.dirLight.shadow.map = null
    }
  }, [quality])

  // Camera presets matching all 6 3D modes
  useEffect(() => {
    const s = sceneRef.current
    if (!s) return
    const { camera, controls } = s
    switch (cameraPreset) {
      case 'city_overview':
        // Aerial miniature Indian city district showing Hospital, Park, Main Arterial & Bypass
        camera.position.set(-34, 48, 52)
        controls.target.set(-2, 0, -4)
        break
      case 'iso_sumo':
        camera.position.set(-7, 16.5, 25.5)
        controls.target.set(0, 1.2, -2.5)
        break
      case 'street_crossing':
        camera.position.set(-7.6, 2.3, 8.8)
        controls.target.set(1.2, 1.25, -1.2)
        break
      case 'pedestrian_pov':
        // Grounded pedestrian eye-level perspective looking east down main carriageway
        camera.position.set(1.2, 1.65, 6.2)
        controls.target.set(-14, 1.25, 0.5)
        break
      case 'driver_hud':
        camera.position.set(-18, 2.2, 0.2)
        controls.target.set(4, 1.1, 0)
        break
      case 'top_down':
        camera.position.set(0, 48, 0.08)
        controls.target.set(0, 0, 0)
        break
      case 'mumbai_cctv':
        camera.position.set(17.5, 11.8, 12.2)
        controls.target.set(-1.5, 1.0, -1.0)
        break
      case 'accident_scene':
        camera.position.set(-9.5, 8.2, 12.5)
        controls.target.set(0, 1.0, 1.2)
        break
      case 'ambulance_follow':
        camera.position.set(-46, 12.5, -12)
        controls.target.set(-30, 1.0, -24)
        break
      case 'congestion_view':
        camera.position.set(-42, 14.5, 18)
        controls.target.set(-12, 0.8, 1.5)
        break
      case 'hospital_view':
        camera.position.set(-22, 16, -12)
        controls.target.set(-39, 5.0, -34)
        break
      case 'free_orbit':
        break
    }
    controls.update()
  }, [cameraPreset])

  // Sync atmosphere, signals, pooled actor rigs, and overlays
  useEffect(() => {
    const s = sceneRef.current
    if (!s) return

    const darkHud = cameraPreset === 'driver_hud'
    const resolvedAtmo: Exclude<AtmospherePreset, 'auto'> =
      atmosphere !== 'auto'
        ? atmosphere
        : visibility === 'NIGHT_LOW_LIGHT'
          ? 'night'
          : visibility === 'HEAVY_RAIN'
            ? 'rain'
            : 'clear_day'
    const cfg = ATMOSPHERES[resolvedAtmo]

    latestPropsRef.current = {
      actors,
      crossingX,
      cameraPreset,
      isLowLight: cfg.isLowLight,
      showTrackLabels,
      quality,
      onPerfStats,
    }

    // Apply lighting, sky gradient, wet road roughness, lit windows & streetlights
    const atmoKey = `${resolvedAtmo}|${darkHud}`
    if (s.currentAtmoKey !== atmoKey) {
      s.currentAtmoKey = atmoKey
      if (darkHud) {
        s.scene.background = new THREE.Color(0x090d14)
        s.scene.fog = new THREE.Fog(0x090d14, 28, 92)
        s.env.group.visible = true
        s.env.roadMat.color.setHex(0x1f2937)
        s.env.roadMat.roughness = 0.85
        s.env.groundMat.color.setHex(0x111827)
        s.ambientLight.intensity = 0.25
        s.hemiLight.intensity = 0.18
        s.dirLight.intensity = 0.32
        s.env.rainLines.visible = false
        s.env.buildingNightMats.forEach((m) => (m.emissiveIntensity = 0.9))
        s.env.streetPointLights.forEach((pl) => (pl.intensity = 1.4))
      } else {
        s.env.group.visible = true
        s.scene.background = new THREE.Color(cfg.skyHorizon)
        s.scene.fog = new THREE.Fog(cfg.fogColor, cfg.fogNear, cfg.fogFar)
        s.env.skyMat.uniforms.uTopColor.value.setHex(cfg.skyTop)
        s.env.skyMat.uniforms.uHorizonColor.value.setHex(cfg.skyHorizon)
        s.env.roadMat.color.setHex(cfg.roadColorTint)
        s.env.roadMat.roughness = cfg.roadRoughness
        s.env.groundMat.color.setHex(resolvedAtmo === 'night' ? 0x3b4958 : 0xffffff)
        s.ambientLight.color.setHex(cfg.ambientColor)
        s.ambientLight.intensity = cfg.ambientIntensity
        s.hemiLight.color.setHex(cfg.hemiSky)
        s.hemiLight.groundColor.setHex(cfg.hemiGround)
        s.hemiLight.intensity = cfg.hemiIntensity
        s.dirLight.color.setHex(cfg.sunColor)
        s.dirLight.intensity = cfg.sunIntensity
        s.dirLight.position.set(...cfg.sunPos)
        s.env.rainLines.visible = cfg.isRain
        s.env.buildingNightMats.forEach((m) => (m.emissiveIntensity = cfg.windowEmissive))
        s.env.lampGlowMats.forEach((m) => m.color.setHex(cfg.streetLightPower > 0 ? 0xffe4a1 : 0x9ca3af))
        s.env.streetPointLights.forEach((pl) => (pl.intensity = cfg.streetLightPower))
      }
    }

    // Traffic signal colors, LED lenses & translucent cones
    const ewCol = ewPhase === 'GREEN' ? 0x22c55e : ewPhase === 'YELLOW' ? 0xeab308 : 0xef4444
    const nsCol = ewPhase === 'RED' ? 0x22c55e : 0xef4444
    ;(s.env.stopBarEW.material as THREE.MeshBasicMaterial).color.setHex(ewCol)
    ;(s.env.stopBarNS.material as THREE.MeshBasicMaterial).color.setHex(nsCol)
    s.env.signalCones.forEach((cone) => {
      const mat = cone.material as THREE.MeshBasicMaterial
      mat.color.setHex(cone.userData.isEW ? ewCol : nsCol)
      mat.opacity = showSignalCones && !darkHud ? 0.24 : 0.0
    })
    s.env.signalBulbs.forEach((sb) => {
      const activePhase = sb.isEW ? ewPhase : ewPhase === 'RED' ? 'GREEN' : 'RED'
      sb.red.color.setHex(activePhase === 'RED' ? 0xff2b2b : 0x3b0a0a)
      sb.yellow.color.setHex(activePhase === 'YELLOW' ? 0xfacc15 : 0x3a2604)
      sb.green.color.setHex(activePhase === 'GREEN' ? 0x22c55e : 0x052e16)
    })

    // Conflict zone & bus occlusion zone
    const czMat = s.env.conflictZoneMesh.material as THREE.MeshBasicMaterial
    czMat.color.setHex(conflictDetected ? 0xef4444 : riskState === 'CAUTION' ? 0xf59e0b : 0x0ea5e9)
    czMat.opacity = conflictDetected ? 0.28 : 0.11
    s.env.occlusionMesh.visible = occlusionEnabled

    // Solar-powered flashing pedestrian crossing beacons (SIMULATED V2X visual layer)
    s.env.beaconMats.forEach((bMat) => {
      if (conflictDetected) bMat.color.setHex(0xfef08a)
      else if (riskState === 'CAUTION') bMat.color.setHex(0xf59e0b)
      else bMat.color.setHex(0x475569)
    })

    // Pooled actor rig updates (ZERO per-frame mesh recreation!)
    const activeIds = new Set<string>()
    const egoActor = actors.find((a) => a.className === 'motorcycle') ?? actors[0]

    for (const a of actors) {
      activeIds.add(a.trackId)
      const isEgo = Boolean(egoActor && a.trackId === egoActor.trackId)
      const isRel = a.className === 'pedestrian' || selectedTrackId === a.trackId
      const desiredKey = `${a.className}|${isEgo}|${isRel}|${showRelationColors}|${darkHud}`
      let rig = s.rigPool.get(a.trackId)
      if (!rig || rig.rigKey !== desiredKey) {
        if (rig) {
          s.actorsGroup.remove(rig.root)
          rig.dispose()
        }
        rig = createActorRig(a.trackId, a.className, isEgo, isRel, showRelationColors, darkHud, s.textures)
        const [ix, iz] = toThree(a.x, a.y, crossingX)
        rig.root.position.set(ix, 0, iz)
        s.rigPool.set(a.trackId, rig)
        s.actorsGroup.add(rig.root)
      }
    }
    // Remove rigs for departed tracks
    for (const [id, rig] of s.rigPool.entries()) {
      if (!activeIds.has(id)) {
        s.actorsGroup.remove(rig.root)
        rig.dispose()
        s.rigPool.delete(id)
      }
    }

    // Rebuild lightweight line overlays cleanly
    while (s.overlayGroup.children.length > 0) {
      const obj = s.overlayGroup.children[0]
      s.overlayGroup.remove(obj)
      obj.traverse((child) => {
        const m = child as THREE.Mesh
        if (m.geometry) m.geometry.dispose()
        if (m.material) {
          if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose())
          else {
            const sp = child as THREE.Sprite
            if (sp.isSprite && (m.material as THREE.SpriteMaterial).map) {
              ;(m.material as THREE.SpriteMaterial).map?.dispose()
            }
            m.material.dispose()
          }
        }
      })
    }

    for (const a of actors) {
      const [tx, tz] = toThree(a.x, a.y, crossingX)
      if (showTrajectories && a.trajectory.length >= 2) {
        const pts = a.trajectory.map(([px, py]) => {
          const [lx, lz] = toThree(px, py, crossingX)
          return new THREE.Vector3(lx, 0.12, lz)
        })
        const lCol = a.className === 'motorcycle' ? 0xef4444 : a.className === 'pedestrian' ? 0xf97316 : 0x38bdf8
        s.overlayGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: lCol })))
      }
      if (showPredictedPaths && a.predictedPath.length >= 1) {
        const pts = [new THREE.Vector3(tx, 0.16, tz), ...a.predictedPath.map((p) => {
          const [lx, lz] = toThree(p.x, p.y, crossingX)
          return new THREE.Vector3(lx, 0.16, lz)
        })]
        const pCol = conflictDetected && (a.className === 'motorcycle' || a.className === 'pedestrian') ? 0xef4444 : 0xfacc15
        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(pts),
          new THREE.LineDashedMaterial({ color: pCol, dashSize: 0.6, gapSize: 0.35 })
        )
        line.computeLineDistances()
        s.overlayGroup.add(line)
      }
    }

    // Distance line indicator between closest motorcycle & pedestrian (hidden close-up badge in driver HUD)
    if (showDistanceLine) {
      const motos = actors.filter((a) => a.className === 'motorcycle')
      const peds = actors.filter((a) => a.className === 'pedestrian')
      let bestPair: [Twin3DActor, Twin3DActor, number] | null = null
      for (const m of motos) {
        for (const p of peds) {
          const d = Math.hypot(m.x - p.x, m.y - p.y)
          if (!bestPair || d < bestPair[2]) bestPair = [m, p, d]
        }
      }
      if (bestPair && bestPair[2] <= 26) {
        const [m, p, d] = bestPair
        const [mx, mz] = toThree(m.x, m.y, crossingX)
        const [px, pz] = toThree(p.x, p.y, crossingX)
        const colHex = d < 8 || conflictDetected ? '#ef4444' : d < 14 ? '#f59e0b' : '#22c55e'
        const distLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(mx, 0.9, mz), new THREE.Vector3(px, 0.9, pz)]),
          new THREE.LineDashedMaterial({ color: colHex, dashSize: 0.5, gapSize: 0.3 })
        )
        distLine.computeLineDistances()
        s.overlayGroup.add(distLine)
        if (!darkHud) {
          const badge = makeDistanceBadge(`d = ${d.toFixed(1)}m`, colHex)
          badge.position.set((mx + px) / 2, 1.55, (mz + pz) / 2)
          s.overlayGroup.add(badge)
        }
      }
    }

    // Predicted impact crosshair ring when conflict detected
    if (conflictDetected) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.15, 1.65, 28),
        new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
      )
      ring.rotation.x = -Math.PI / 2
      ring.position.set(0, 0.14, 0)
      s.overlayGroup.add(ring)
    }

    // Toggle dynamic emergency response & congestion props
    s.env.barriersGroup.visible = barriersDeployed
    s.env.incidentPerimeter.visible = Boolean(incidentPoint)
    if (incidentPoint) {
      const [ipx, ipz] = toThree(incidentPoint.x, incidentPoint.y, crossingX)
      s.env.incidentPerimeter.position.set(ipx, 0.09, ipz)
    }
    s.env.closureZoneMesh.visible = closureActive
    s.env.congestionHeatMesh.visible = congestionActive && showCongestionHeatmap

    // Ambulance route polyline (connected hospital loop!)
    if (showAmbulanceRoute && ambulanceRoute && ambulanceRoute.length >= 2) {
      const rPts = ambulanceRoute.map(([rx, ry]) => {
        const [lx, lz] = toThree(rx, ry, crossingX)
        return new THREE.Vector3(lx, 0.22, lz)
      })
      const rLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(rPts),
        new THREE.LineDashedMaterial({ color: 0x06b6d4, dashSize: 1.2, gapSize: 0.65 })
      )
      rLine.computeLineDistances()
      s.overlayGroup.add(rLine)
    }

    // Bypass diversion polyline (active during FULL_ROAD_CLOSURE)
    if (showDiversionRoute && diversionRoute && diversionRoute.length >= 2) {
      const dPts = diversionRoute.map(([dx, dy]) => {
        const [lx, lz] = toThree(dx, dy, crossingX)
        return new THREE.Vector3(lx, 0.22, lz)
      })
      const dLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(dPts),
        new THREE.LineDashedMaterial({ color: 0xf59e0b, dashSize: 1.2, gapSize: 0.65 })
      )
      dLine.computeLineDistances()
      s.overlayGroup.add(dLine)
    }

    // Dynamic actor tracking for Ambulance Follow & Accident Scene cameras
    if (cameraPreset === 'ambulance_follow') {
      const amb = actors.find((a) => a.className === 'ambulance')
      if (amb) {
        const [ax, az] = toThree(amb.x, amb.y, crossingX)
        s.camera.position.set(ax - 11, 10.5, az + 12)
        s.controls.target.set(ax, 1.2, az)
        s.controls.update()
      }
    } else if (cameraPreset === 'accident_scene' && incidentPoint) {
      const [ix, iz] = toThree(incidentPoint.x, incidentPoint.y, crossingX)
      s.camera.position.set(ix - 9.5, 8.2, iz + 11.5)
      s.controls.target.set(ix, 1.0, iz)
      s.controls.update()
    }

    // Follow approaching motorcycle in Driver / Ego HUD view
    if (darkHud && egoActor) {
      const [ex, ez] = toThree(egoActor.x, egoActor.y, crossingX)
      s.camera.position.set(Math.min(-6, ex - 4.8), 2.1, ez + 0.15)
      s.controls.target.set(Math.max(2, ex + 14), 1.0, ez)
      s.controls.update()
    }
  }, [actors, crossingX, ewPhase, conflictDetected, riskState, visibility, atmosphere, quality, occlusionEnabled, cameraPreset, showTrajectories, showPredictedPaths, showSignalCones, showRelationColors, showDistanceLine, showTrackLabels, ambulanceRoute, showAmbulanceRoute, diversionRoute, showDiversionRoute, barriersDeployed, incidentPoint, closureActive, congestionActive, showCongestionHeatmap, selectedTrackId, onSelectTrack, onPerfStats])

  if (webglError) {
    return (
      <div className="flex h-[480px] items-center justify-center bg-slate-900 p-6 text-center text-sm text-amber-300">
        {webglError}
      </div>
    )
  }

  return (
    <div className="relative h-[480px] w-full overflow-hidden bg-slate-900">
      <div ref={containerRef} className="h-full w-full" />

      {/* Driver / Ego HUD Overlay + Simulated V2X Advisory */}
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

      {/* Telemetry Overlay */}
      <div className="pointer-events-none absolute top-3 right-3 rounded-xl border border-white/15 bg-slate-950/70 px-3 py-2 font-mono text-[10px] text-slate-200 backdrop-blur">
        <div>t = <strong className="text-sky-300">{simTimeS.toFixed(1)}s</strong> · {(atmosphere === 'auto' ? visibility : atmosphere).replace(/_/g, ' ').toUpperCase()}</div>
        <div>Agents: <strong>{actors.length}</strong> · View: <strong className="uppercase">{cameraPreset.replace('_', ' ')}</strong> · Q: <strong className="uppercase">{quality}</strong></div>
        {cameraPreset === 'top_down' && (
          <div className="mt-1 flex items-center gap-1.5">
            <span className="inline-block h-1 w-10 bg-white" /> <span>≈10m</span>
          </div>
        )}
      </div>

      {/* Camera Failure Overlay */}
      {cameraFailure && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 p-6 text-center backdrop-blur-sm">
          <div className="font-mono text-2xl font-extrabold text-red-400">CAMERA / SENSOR DEGRADED</div>
          <p className="mt-2 max-w-md text-xs text-slate-300">Automated TTC collision warnings suppressed until calibration / feed health is restored.</p>
        </div>
      )}
    </div>
  )
}
