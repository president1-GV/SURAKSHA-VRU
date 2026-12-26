'use client'

import * as THREE from 'three'
import type { Twin3DActor } from './DigitalTwin3D'

/**
 * Dedicated RiskOverlayRenderer for trajectories, predicted paths,
 * closest-pair separation indicator, and predicted conflict ring.
 * Keeps disposal isolated from persistent ActorRig pools.
 */

function toThreeXZ(x: number, y: number, crossingX: number): [number, number] {
  return [x - crossingX, -y]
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
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
  )
  sp.scale.set(2.3, 0.58, 1)
  return sp
}

export function clearOverlayGroup(group: THREE.Group): void {
  while (group.children.length > 0) {
    const obj = group.children[0]
    group.remove(obj)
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
}

export function renderRiskOverlays(
  group: THREE.Group,
  actors: Twin3DActor[],
  crossingX: number,
  conflictDetected: boolean,
  showTrajectories: boolean,
  showPredictedPaths: boolean,
  showDistanceLine: boolean,
  showDistanceBadge = true
): void {
  clearOverlayGroup(group)

  for (const a of actors) {
    const [tx, tz] = toThreeXZ(a.x, a.y, crossingX)
    if (showTrajectories && a.trajectory.length >= 2) {
      const pts = a.trajectory.map(([px, py]) => {
        const [lx, lz] = toThreeXZ(px, py, crossingX)
        return new THREE.Vector3(lx, 0.12, lz)
      })
      const lCol =
        a.className === 'motorcycle' || a.className === 'scooter'
          ? 0xef4444
          : a.className === 'pedestrian'
            ? 0xf97316
            : 0x38bdf8
      group.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(pts),
          new THREE.LineBasicMaterial({ color: lCol })
        )
      )
    }

    if (showPredictedPaths && a.predictedPath.length >= 1) {
      const pts = [
        new THREE.Vector3(tx, 0.16, tz),
        ...a.predictedPath.map((p) => {
          const [lx, lz] = toThreeXZ(p.x, p.y, crossingX)
          return new THREE.Vector3(lx, 0.16, lz)
        }),
      ]
      const isVru =
        a.className === 'motorcycle' ||
        a.className === 'scooter' ||
        a.className === 'pedestrian'
      const pCol = conflictDetected && isVru ? 0xef4444 : 0xfacc15
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineDashedMaterial({ color: pCol, dashSize: 0.6, gapSize: 0.35 })
      )
      line.computeLineDistances()
      group.add(line)
    }
  }

  // Distance line indicator between closest two-wheeler & pedestrian
  if (showDistanceLine) {
    const twoWheelers = actors.filter(
      (a) => a.className === 'motorcycle' || a.className === 'scooter'
    )
    const peds = actors.filter((a) => a.className === 'pedestrian')
    let bestPair: [Twin3DActor, Twin3DActor, number] | null = null
    for (const m of twoWheelers) {
      for (const p of peds) {
        const d = Math.hypot(m.x - p.x, m.y - p.y)
        if (!bestPair || d < bestPair[2]) bestPair = [m, p, d]
      }
    }
    if (bestPair && bestPair[2] <= 26) {
      const [m, p, d] = bestPair
      const [mx, mz] = toThreeXZ(m.x, m.y, crossingX)
      const [px, pz] = toThreeXZ(p.x, p.y, crossingX)
      const colHex = d < 8 || conflictDetected ? '#ef4444' : d < 14 ? '#f59e0b' : '#22c55e'
      const distLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(mx, 0.9, mz),
          new THREE.Vector3(px, 0.9, pz),
        ]),
        new THREE.LineDashedMaterial({ color: colHex, dashSize: 0.5, gapSize: 0.3 })
      )
      distLine.computeLineDistances()
      group.add(distLine)
      if (showDistanceBadge) {
        const badge = makeDistanceBadge(`d = ${d.toFixed(1)}m`, colHex)
        badge.position.set((mx + px) / 2, 1.55, (mz + pz) / 2)
        group.add(badge)
      }
    }
  }

  // Predicted impact crosshair ring when conflict detected
  if (conflictDetected) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.65, 28),
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      })
    )
    ring.rotation.x = -Math.PI / 2
    ring.position.set(0, 0.14, 0)
    group.add(ring)
  }
}
