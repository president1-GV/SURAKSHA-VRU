'use client'

import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js'

/**
 * Reusable GLB/glTF AssetLoader with SkeletonUtils cloning, caching,
 * and honest procedural fallback metadata. Zero 404 fetches when no
 * external .glb asset is listed in `/models/asset-manifest.json`.
 */

export interface AssetManifestEntry {
  id: string
  category: string
  source: 'procedural' | 'glb'
  url?: string
  license: string
  attribution: string
  animations: string[]
  notes?: string
}

export interface AssetManifest {
  version: string
  updated_at: string
  assets: AssetManifestEntry[]
}

export interface LoadedGlbInstance {
  scene: THREE.Object3D
  mixer: THREE.AnimationMixer | null
  clips: THREE.AnimationClip[]
}

export class AssetLoader {
  private readonly loader = new GLTFLoader()
  private readonly gltfCache = new Map<string, Promise<GLTF | null>>()
  private manifest: AssetManifest | null = null
  private disposed = false

  async loadManifest(url = '/models/asset-manifest.json'): Promise<AssetManifest | null> {
    if (this.manifest) return this.manifest
    try {
      const res = await fetch(url, { cache: 'force-cache' })
      if (!res.ok) return null
      const data = (await res.json()) as AssetManifest
      if (!data || !Array.isArray(data.assets)) return null
      this.manifest = data
      return data
    } catch {
      return null
    }
  }

  /**
   * Loads & caches a GLB model once, returning null cleanly on failure
   * so callers fall back transparently to procedural rigs.
   */
  async preloadGlb(url: string): Promise<GLTF | null> {
    if (this.disposed || !url) return null
    const cached = this.gltfCache.get(url)
    if (cached) return cached

    const promise = new Promise<GLTF | null>((resolve) => {
      this.loader.load(
        url,
        (gltf) => resolve(gltf),
        undefined,
        () => resolve(null)
      )
    })
    this.gltfCache.set(url, promise)
    return promise
  }

  /**
   * Clones a cached GLB scene safely (using SkeletonUtils for skinned rigs)
   * and binds an independent AnimationMixer when clips exist.
   */
  async instantiateGlb(url: string): Promise<LoadedGlbInstance | null> {
    const gltf = await this.preloadGlb(url)
    if (!gltf || this.disposed) return null
    const scene = cloneSkeleton(gltf.scene)
    const clips = gltf.animations ?? []
    const mixer = clips.length > 0 ? new THREE.AnimationMixer(scene) : null
    return { scene, mixer, clips }
  }

  dispose(): void {
    this.disposed = true
    this.gltfCache.clear()
    this.manifest = null
  }
}
