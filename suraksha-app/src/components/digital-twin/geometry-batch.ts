'use client'

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/**
 * Merges static meshes sharing the exact same Material reference into a single
 * world-space BufferGeometry draw call. Preserves castShadow/receiveShadow flags
 * and safely skips meshes tagged `userData.dynamic = true`.
 *
 * Returns how many draw calls were consolidated for telemetry/auditing.
 */
export function batchStaticMeshesByMaterial(root: THREE.Group): {
  beforeMeshes: number
  afterBatches: number
} {
  root.updateWorldMatrix(true, true)

  const invRoot = new THREE.Matrix4().copy(root.matrixWorld).invert()
  const toRemove: THREE.Mesh[] = []
  const buckets = new Map<
    string,
    {
      material: THREE.Material
      castShadow: boolean
      receiveShadow: boolean
      geometries: THREE.BufferGeometry[]
    }
  >()

  let beforeMeshes = 0

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh) return
    if ((mesh as THREE.InstancedMesh).isInstancedMesh) return
    if (mesh.userData?.dynamic === true) return
    if (Array.isArray(mesh.material)) return
    if (mesh.material.transparent) return

    // Skip ancestors tagged dynamic
    let p: THREE.Object3D | null = mesh.parent
    while (p && p !== root) {
      if (p.userData?.dynamic === true) return
      p = p.parent
    }

    const src = mesh.geometry
    const pos = src.getAttribute('position')
    if (!pos) return

    const g = src.index ? src.toNonIndexed() : src.clone()
    // Ensure consistent attributes (position, normal, uv) for mergeGeometries
    if (!g.getAttribute('normal')) g.computeVertexNormals()
    if (!g.getAttribute('uv')) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2))
    }
    for (const attrName of Object.keys(g.attributes)) {
      if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
        g.deleteAttribute(attrName)
      }
    }

    const relMatrix = new THREE.Matrix4().multiplyMatrices(invRoot, mesh.matrixWorld)
    g.applyMatrix4(relMatrix)

    const key = `${mesh.material.uuid}|${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}`
    let bucket = buckets.get(key)
    if (!bucket) {
      bucket = {
        material: mesh.material,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        geometries: [],
      }
      buckets.set(key, bucket)
    }
    bucket.geometries.push(g)
    toRemove.push(mesh)
    beforeMeshes += 1
  })

  if (buckets.size === 0) {
    return { beforeMeshes: 0, afterBatches: 0 }
  }

  let afterBatches = 0
  const batchedGroup = new THREE.Group()
  batchedGroup.name = 'static_batched_env'

  for (const bucket of buckets.values()) {
    if (bucket.geometries.length < 2) {
      // Single mesh — keep original untouched (avoid unnecessary clone cost)
      bucket.geometries.forEach((g) => g.dispose())
      afterBatches += 1
      continue
    }
    const merged = mergeGeometries(bucket.geometries, false)
    bucket.geometries.forEach((g) => g.dispose())
    if (!merged) {
      afterBatches += bucket.geometries.length
      continue
    }
    const mergedMesh = new THREE.Mesh(merged, bucket.material)
    mergedMesh.castShadow = bucket.castShadow
    mergedMesh.receiveShadow = bucket.receiveShadow
    batchedGroup.add(mergedMesh)
    afterBatches += 1

    // Remove only the source meshes that belong to merged buckets
    for (let i = toRemove.length - 1; i >= 0; i--) {
      const m = toRemove[i]
      if (
        m.material === bucket.material &&
        m.castShadow === bucket.castShadow &&
        m.receiveShadow === bucket.receiveShadow
      ) {
        m.parent?.remove(m)
        m.geometry.dispose()
        toRemove.splice(i, 1)
      }
    }
  }

  if (batchedGroup.children.length > 0) {
    root.add(batchedGroup)
  }

  return { beforeMeshes, afterBatches }
}
