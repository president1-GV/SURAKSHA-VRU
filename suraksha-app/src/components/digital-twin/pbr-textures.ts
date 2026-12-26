'use client'

import * as THREE from 'three'

// 100% original procedural PBR texture generator for SURAKSHA-VRU Digital Twin.
// Zero external URLs, zero copyrighted assets, clean VRAM caching & disposal.

export interface PbrTextureBundle {
  asphaltMap: THREE.CanvasTexture
  asphaltBump: THREE.CanvasTexture
  paverMap: THREE.CanvasTexture
  paverBump: THREE.CanvasTexture
  grassMap: THREE.CanvasTexture
  kerbMap: THREE.CanvasTexture
  barkMap: THREE.CanvasTexture
  barkBump: THREE.CanvasTexture
  facadeApartment: THREE.CanvasTexture
  facadeCommercial: THREE.CanvasTexture
  facadeOffice: THREE.CanvasTexture
  facadeSchool: THREE.CanvasTexture
  facadeBrickShop: THREE.CanvasTexture
  facadeNightMask: THREE.CanvasTexture
  signMedical: THREE.CanvasTexture
  signChai: THREE.CanvasTexture
  signAutoCare: THREE.CanvasTexture
  signBakery: THREE.CanvasTexture
  signSchool: THREE.CanvasTexture
  signBusStop: THREE.CanvasTexture
  signHospital: THREE.CanvasTexture
  signPolice: THREE.CanvasTexture
  signSuperMarket: THREE.CanvasTexture
  ambulanceSide: THREE.CanvasTexture
  policeSide: THREE.CanvasTexture
  helipadMap: THREE.CanvasTexture
  roadSignCrossing: THREE.CanvasTexture
  roadSignSchool: THREE.CanvasTexture
  roadSignSpeed30: THREE.CanvasTexture
  roadSignStop: THREE.CanvasTexture
  busLedBoard: THREE.CanvasTexture
  slowStencil: THREE.CanvasTexture
  dispose: () => void
}

function seededNoise(seed: number) {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  return [c, ctx]
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  srgb = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.anisotropy = 4
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function createAsphaltTextures(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const rng = seededNoise(101)
  const [c, ctx] = makeCanvas(512, 512)
  const [bc, bctx] = makeCanvas(512, 512)

  ctx.fillStyle = '#3c4148'
  ctx.fillRect(0, 0, 512, 512)
  bctx.fillStyle = '#808080'
  bctx.fillRect(0, 0, 512, 512)

  // Subtle darker tire wear bands along lanes
  for (const bandY of [96, 176, 336, 416]) {
    const grad = ctx.createLinearGradient(0, bandY - 36, 0, bandY + 36)
    grad.addColorStop(0, 'rgba(20,24,29,0)')
    grad.addColorStop(0.5, 'rgba(18,22,27,0.28)')
    grad.addColorStop(1, 'rgba(20,24,29,0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, bandY - 36, 512, 72)
  }

  // Patchwork repair rectangle typical of urban Indian asphalt
  ctx.fillStyle = 'rgba(48,52,58,0.65)'
  ctx.fillRect(60, 210, 140, 82)
  ctx.fillStyle = 'rgba(66,72,80,0.45)'
  ctx.fillRect(320, 48, 110, 74)

  // Stone aggregate speckle + bump grain
  for (let i = 0; i < 16000; i++) {
    const x = Math.floor(rng() * 512)
    const y = Math.floor(rng() * 512)
    const v = 38 + Math.floor(rng() * 48)
    const alpha = 0.25 + rng() * 0.45
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},${alpha})`
    ctx.fillRect(x, y, rng() > 0.7 ? 2 : 1, rng() > 0.7 ? 2 : 1)
    const bv = 90 + Math.floor(rng() * 90)
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`
    bctx.fillRect(x, y, 2, 2)
  }

  // Hairline sealed tar cracks
  ctx.strokeStyle = 'rgba(15,18,22,0.55)'
  ctx.lineWidth = 1.3
  bctx.strokeStyle = '#383838'
  bctx.lineWidth = 2
  for (let cr = 0; cr < 5; cr++) {
    let cx = rng() * 512
    let cy = rng() * 512
    ctx.beginPath()
    bctx.beginPath()
    ctx.moveTo(cx, cy)
    bctx.moveTo(cx, cy)
    for (let s = 0; s < 10; s++) {
      cx += (rng() - 0.5) * 32
      cy += (rng() - 0.5) * 32
      ctx.lineTo(cx, cy)
      bctx.lineTo(cx, cy)
    }
    ctx.stroke()
    bctx.stroke()
  }

  return [configureTexture(c, 8, 1.5, true), configureTexture(bc, 8, 1.5, false)]
}

function createPaverTextures(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const rng = seededNoise(202)
  const [c, ctx] = makeCanvas(256, 256)
  const [bc, bctx] = makeCanvas(256, 256)
  ctx.fillStyle = '#a29e96'
  ctx.fillRect(0, 0, 256, 256)
  bctx.fillStyle = '#404040'
  bctx.fillRect(0, 0, 256, 256)

  const bw = 32
  const bh = 16
  for (let row = 0; row < 256 / bh; row++) {
    const offset = (row % 2) * (bw / 2)
    for (let col = -1; col <= 256 / bw; col++) {
      const x = col * bw + offset
      const y = row * bh
      const tint = rng()
      const base = tint > 0.72 ? [184, 152, 134] : tint > 0.35 ? [196, 191, 181] : [173, 169, 161]
      const jitter = Math.floor((rng() - 0.5) * 14)
      ctx.fillStyle = `rgb(${base[0] + jitter},${base[1] + jitter},${base[2] + jitter})`
      ctx.fillRect(x + 1, y + 1, bw - 2, bh - 2)
      bctx.fillStyle = '#dcdcdc'
      bctx.fillRect(x + 1, y + 1, bw - 2, bh - 2)
    }
  }
  return [configureTexture(c, 16, 4, true), configureTexture(bc, 16, 4, false)]
}

function createGrassTexture(): THREE.CanvasTexture {
  const rng = seededNoise(303)
  const [c, ctx] = makeCanvas(256, 256)
  ctx.fillStyle = '#6f8558'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 6500; i++) {
    const x = rng() * 256
    const y = rng() * 256
    const g = 100 + Math.floor(rng() * 55)
    const r = Math.floor(g * 0.78 + rng() * 14)
    const b = Math.floor(g * 0.56)
    ctx.fillStyle = `rgba(${r},${g},${b},0.65)`
    ctx.fillRect(x, y, 2, 3)
  }
  return configureTexture(c, 18, 14, true)
}

function createKerbTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 64)
  ctx.fillStyle = '#facc15'
  ctx.fillRect(0, 0, 128, 64)
  ctx.fillStyle = '#1f2937'
  ctx.fillRect(128, 0, 128, 64)
  const rng = seededNoise(404)
  for (let i = 0; i < 1100; i++) {
    ctx.fillStyle = `rgba(90,82,70,${rng() * 0.25})`
    ctx.fillRect(rng() * 256, rng() * 64, 3, 2)
  }
  return configureTexture(c, 1, 1, true)
}

function createBarkTextures(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const rng = seededNoise(505)
  const [c, ctx] = makeCanvas(128, 256)
  const [bc, bctx] = makeCanvas(128, 256)
  ctx.fillStyle = '#5a4332'
  ctx.fillRect(0, 0, 128, 256)
  bctx.fillStyle = '#707070'
  bctx.fillRect(0, 0, 128, 256)
  for (let x = 0; x < 128; x += 3) {
    const shade = 52 + Math.floor(rng() * 44)
    ctx.fillStyle = `rgb(${shade + 22},${shade + 5},${shade - 10})`
    ctx.fillRect(x, 0, 2 + Math.floor(rng() * 2), 256)
    const bs = 40 + Math.floor(rng() * 140)
    bctx.fillStyle = `rgb(${bs},${bs},${bs})`
    bctx.fillRect(x, 0, 2, 256)
  }
  for (let i = 0; i < 380; i++) {
    ctx.fillStyle = 'rgba(28,18,12,0.4)'
    ctx.fillRect(rng() * 128, rng() * 256, 2, 8 + rng() * 22)
  }
  return [configureTexture(c, 1, 2, true), configureTexture(bc, 1, 2, false)]
}

function createFacade(
  baseHex: string,
  accentHex: string,
  trimHex: string,
  cols: number,
  rows: number,
  glassStyle: 'apartment' | 'commercial' | 'office' | 'school' | 'brick',
  seed: number
): THREE.CanvasTexture {
  const rng = seededNoise(seed)
  const [c, ctx] = makeCanvas(512, 512)
  ctx.fillStyle = baseHex
  ctx.fillRect(0, 0, 512, 512)

  // Subtle plaster grain / weather streaks
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(30,25,20,0.055)'
    ctx.fillRect(rng() * 512, rng() * 512, 3, 2)
  }
  for (let s = 0; s < 28; s++) {
    const sx = rng() * 512
    const g = ctx.createLinearGradient(0, 0, 0, 140)
    g.addColorStop(0, 'rgba(35,30,25,0.14)')
    g.addColorStop(1, 'rgba(35,30,25,0)')
    ctx.fillStyle = g
    ctx.fillRect(sx, 0, 6 + rng() * 12, 140)
  }

  // Ground-floor accent dado / shutters
  const floorH = 512 / rows
  const colW = 512 / cols

  if (glassStyle === 'office') {
    for (let r = 0; r < rows; r++) {
      const y = r * floorH
      ctx.fillStyle = accentHex
      ctx.fillRect(0, y, 512, 16)
      for (let col = 0; col < cols; col++) {
        const x = col * colW
        const grad = ctx.createLinearGradient(x, y + 16, x + colW, y + floorH)
        grad.addColorStop(0, '#365873')
        grad.addColorStop(0.55, '#5584a4')
        grad.addColorStop(1, '#263f54')
        ctx.fillStyle = grad
        ctx.fillRect(x + 4, y + 18, colW - 8, floorH - 22)
        // mullions
        ctx.strokeStyle = '#cbd5e1'
        ctx.lineWidth = 2
        ctx.strokeRect(x + 4, y + 18, colW - 8, floorH - 22)
        ctx.beginPath()
        ctx.moveTo(x + colW / 2, y + 18)
        ctx.lineTo(x + colW / 2, y + floorH - 4)
        ctx.stroke()
      }
    }
    return configureTexture(c, 1, 1, true)
  }

  // Masonry brick courses for brick shop
  if (glassStyle === 'brick') {
    ctx.strokeStyle = 'rgba(235,220,205,0.22)'
    ctx.lineWidth = 1
    for (let y = 0; y < 512; y += 14) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(512, y)
      ctx.stroke()
      const off = ((y / 14) % 2) * 18
      for (let x = off; x < 512; x += 36) {
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x, y + 14)
        ctx.stroke()
      }
    }
  }

  // Floor cornice slabs & windows
  for (let r = 0; r < rows; r++) {
    const y = r * floorH
    ctx.fillStyle = trimHex
    ctx.fillRect(0, y, 512, 8)
    ctx.fillStyle = 'rgba(0,0,0,0.16)'
    ctx.fillRect(0, y + 8, 512, 4)

    const isGround = r === rows - 1
    for (let col = 0; col < cols; col++) {
      const x = col * colW
      if (isGround && (glassStyle === 'commercial' || glassStyle === 'brick')) {
        // Rolling metal shop shutter + doorway recess
        const wx = x + 12
        const wy = y + 22
        const ww = colW - 24
        const wh = floorH - 24
        ctx.fillStyle = '#3f4752'
        ctx.fillRect(wx, wy, ww, wh)
        for (let sy = wy + 6; sy < wy + wh; sy += 7) {
          ctx.fillStyle = col % 2 === 0 ? '#7d8590' : '#4a6b78'
          ctx.fillRect(wx + 3, sy, ww - 6, 4)
        }
        continue
      }

      const wx = x + colW * 0.2
      const wy = y + floorH * 0.22
      const ww = colW * 0.6
      const wh = floorH * 0.54
      // Sunshade chajja shadow
      ctx.fillStyle = 'rgba(0,0,0,0.22)'
      ctx.fillRect(wx - 6, wy - 4, ww + 12, 10)
      ctx.fillStyle = trimHex
      ctx.fillRect(wx - 6, wy - 9, ww + 12, 6)

      // Window frame & glass gradient
      ctx.fillStyle = accentHex
      ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6)
      const g = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh)
      g.addColorStop(0, glassStyle === 'school' ? '#3a5f7d' : '#1f3649')
      g.addColorStop(0.5, '#3b6480')
      g.addColorStop(1, '#142330')
      ctx.fillStyle = g
      ctx.fillRect(wx, wy, ww, wh)

      // Curtain hint inside some residential windows
      if (glassStyle === 'apartment' && rng() > 0.45) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(245,222,179,0.22)' : 'rgba(203,213,225,0.2)'
        ctx.fillRect(wx + 2, wy + 2, ww * 0.35, wh - 4)
      }

      // Mullion bars & grill lines
      ctx.strokeStyle = '#cbd5e1'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(wx + ww / 2, wy)
      ctx.lineTo(wx + ww / 2, wy + wh)
      ctx.moveTo(wx, wy + wh / 2)
      ctx.lineTo(wx + ww, wy + wh / 2)
      ctx.stroke()
    }
  }

  return configureTexture(c, 1, 1, true)
}

function createNightEmissiveMask(): THREE.CanvasTexture {
  const rng = seededNoise(909)
  const [c, ctx] = makeCanvas(512, 512)
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, 512, 512)
  const cols = 4
  const rows = 4
  const fw = 512 / cols
  const fh = 512 / rows
  for (let r = 0; r < rows - 1; r++) {
    for (let col = 0; col < cols; col++) {
      if (rng() > 0.48) {
        ctx.fillStyle = rng() > 0.35 ? '#ffd28a' : '#bfe3ff'
        ctx.fillRect(col * fw + fw * 0.22, r * fh + fh * 0.24, fw * 0.56, fh * 0.5)
      }
    }
  }
  return configureTexture(c, 1, 1, true)
}

function createSignBoard(bg: string, fg: string, title: string, sub?: string, border?: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 128)
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 512, 128)
  if (border) {
    ctx.strokeStyle = border
    ctx.lineWidth = 10
    ctx.strokeRect(5, 5, 502, 118)
  }
  ctx.fillStyle = fg
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = sub ? 'bold 42px Arial, sans-serif' : 'bold 48px Arial, sans-serif'
  ctx.fillText(title, 256, sub ? 48 : 64)
  if (sub) {
    ctx.font = '600 22px Arial, sans-serif'
    ctx.globalAlpha = 0.88
    ctx.fillText(sub, 256, 94)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function createRoadSign(type: 'crossing' | 'school' | 'speed30' | 'stop'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256)
  ctx.clearRect(0, 0, 256, 256)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  if (type === 'crossing') {
    ctx.fillStyle = '#1d4ed8'
    ctx.fillRect(10, 10, 236, 236)
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 10
    ctx.strokeRect(18, 18, 220, 220)
    // White triangle inset
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.moveTo(128, 36)
    ctx.lineTo(222, 210)
    ctx.lineTo(34, 210)
    ctx.closePath()
    ctx.fill()
    // Zebra stripes
    ctx.fillStyle = '#0f172a'
    for (let i = 0; i < 4; i++) ctx.fillRect(72 + i * 32, 178, 18, 22)
    // Simple pedestrian icon
    ctx.beginPath()
    ctx.arc(128, 92, 14, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillRect(118, 110, 20, 42)
    ctx.lineWidth = 9
    ctx.strokeStyle = '#0f172a'
    ctx.beginPath()
    ctx.moveTo(122, 148)
    ctx.lineTo(106, 176)
    ctx.moveTo(134, 148)
    ctx.lineTo(150, 176)
    ctx.stroke()
  } else if (type === 'school') {
    ctx.fillStyle = '#ffffff'
    ctx.strokeStyle = '#dc2626'
    ctx.lineWidth = 22
    ctx.beginPath()
    ctx.moveTo(128, 24)
    ctx.lineTo(234, 226)
    ctx.lineTo(22, 226)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#0f172a'
    ctx.font = 'bold 42px Arial, sans-serif'
    ctx.fillText('SCHOOL', 128, 152)
    ctx.font = 'bold 28px Arial, sans-serif'
    ctx.fillText('ZONE', 128, 192)
  } else if (type === 'speed30') {
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(128, 128, 110, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#dc2626'
    ctx.lineWidth = 26
    ctx.stroke()
    ctx.fillStyle = '#0f172a'
    ctx.font = 'bold 104px Arial, sans-serif'
    ctx.fillText('30', 128, 134)
  } else {
    // Octagon STOP
    ctx.fillStyle = '#dc2626'
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 10
    ctx.beginPath()
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8
      const px = 128 + 114 * Math.cos(a)
      const py = 128 + 114 * Math.sin(a)
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 68px Arial, sans-serif'
    ctx.fillText('STOP', 128, 134)
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function createSlowStencil(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256)
  ctx.clearRect(0, 0, 256, 256)
  ctx.fillStyle = 'rgba(248,250,252,0.88)'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.save()
  ctx.translate(128, 128)
  ctx.rotate(-Math.PI / 2)
  ctx.font = 'bold 74px Arial, sans-serif'
  ctx.fillText('SLOW', 0, 0)
  ctx.restore()
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

export function createPbrTextureBundle(): PbrTextureBundle {
  const [asphaltMap, asphaltBump] = createAsphaltTextures()
  const [paverMap, paverBump] = createPaverTextures()
  const grassMap = createGrassTexture()
  const kerbMap = createKerbTexture()
  const [barkMap, barkBump] = createBarkTextures()

  const facadeApartment = createFacade('#dfd4bf', '#6d6253', '#f0e9db', 4, 4, 'apartment', 11)
  const facadeCommercial = createFacade('#d3a57c', '#574236', '#ecdac5', 4, 3, 'commercial', 22)
  const facadeOffice = createFacade('#94a3b8', '#475569', '#e2e8f0', 5, 5, 'office', 33)
  const facadeSchool = createFacade('#dbe6ea', '#2c5268', '#f8fafc', 5, 3, 'school', 44)
  const facadeBrickShop = createFacade('#a6634b', '#43352f', '#e7d7c8', 3, 2, 'brick', 55)
  const facadeNightMask = createNightEmissiveMask()

  const signMedical = createSignBoard('#0f766e', '#ffffff', 'SHARMA MEDICAL', 'CHEMIST & PHARMACY 24×7', '#99f6e4')
  const signChai = createSignBoard('#b45309', '#fef3c7', 'CHAI & TIFFIN', 'FRESH SNACKS · COFFEE', '#fde68a')
  const signAutoCare = createSignBoard('#1e3a8a', '#ffffff', 'METRO AUTO CARE', '2W SERVICE & PUNCTURE', '#93c5fd')
  const signBakery = createSignBoard('#7f1d1d', '#fef2f2', 'CITY BAKERY', 'CAKES · BREAD · JUICE', '#fecaca')
  const signSchool = createSignBoard('#1e40af', '#ffffff', 'VIDYA PUBLIC SCHOOL', 'SAFE CROSSING ZONE', '#facc15')
  const signBusStop = createSignBoard('#15803d', '#ffffff', 'BUS STOP · 304', 'DADAR — ANDHERI CORRIDOR', '#bbf7d0')
  const signHospital = createSignBoard('#ffffff', '#b91c1c', 'CITY HOSPITAL ✚', 'TRAUMA CENTRE · EMERGENCY 24×7', '#dc2626')
  const signPolice = createSignBoard('#1e3a8a', '#ffffff', 'TRAFFIC POLICE', 'CHOWKI · SECTOR 4', '#facc15')
  const signSuperMarket = createSignBoard('#065f46', '#fef3c7', 'APNA BAZAAR', 'SUPER MARKET · GROCERY', '#34d399')
  const ambulanceSide = createSignBoard('#f8fafc', '#b91c1c', 'AMBULANCE 108', '✚ EMERGENCY MEDICAL ✚', '#dc2626')
  const policeSide = createSignBoard('#1e3a8a', '#fef08a', 'TRAFFIC POLICE', 'PATROL · EMERGENCY', '#ffffff')
  const [hc, hctx] = makeCanvas(256, 256)
  hctx.fillStyle = '#334155'
  hctx.fillRect(0, 0, 256, 256)
  hctx.strokeStyle = '#facc15'
  hctx.lineWidth = 14
  hctx.beginPath()
  hctx.arc(128, 128, 96, 0, Math.PI * 2)
  hctx.stroke()
  hctx.fillStyle = '#f8fafc'
  hctx.font = 'bold 124px Arial, sans-serif'
  hctx.textAlign = 'center'
  hctx.textBaseline = 'middle'
  hctx.fillText('H', 128, 134)
  const helipadMap = new THREE.CanvasTexture(hc)
  helipadMap.colorSpace = THREE.SRGBColorSpace
  const busLedBoard = createSignBoard('#090d14', '#fbbf24', 'M-14 DADAR STN', 'VIA CROSSING RD', '#334155')

  const roadSignCrossing = createRoadSign('crossing')
  const roadSignSchool = createRoadSign('school')
  const roadSignSpeed30 = createRoadSign('speed30')
  const roadSignStop = createRoadSign('stop')
  const slowStencil = createSlowStencil()

  const all = [
    asphaltMap, asphaltBump, paverMap, paverBump, grassMap, kerbMap, barkMap, barkBump,
    facadeApartment, facadeCommercial, facadeOffice, facadeSchool, facadeBrickShop, facadeNightMask,
    signMedical, signChai, signAutoCare, signBakery, signSchool, signBusStop,
    signHospital, signPolice, signSuperMarket, ambulanceSide, policeSide, helipadMap,
    roadSignCrossing, roadSignSchool, roadSignSpeed30, roadSignStop, busLedBoard, slowStencil,
  ]

  return {
    asphaltMap, asphaltBump, paverMap, paverBump, grassMap, kerbMap, barkMap, barkBump,
    facadeApartment, facadeCommercial, facadeOffice, facadeSchool, facadeBrickShop, facadeNightMask,
    signMedical, signChai, signAutoCare, signBakery, signSchool, signBusStop,
    signHospital, signPolice, signSuperMarket, ambulanceSide, policeSide, helipadMap,
    roadSignCrossing, roadSignSchool, roadSignSpeed30, roadSignStop, busLedBoard, slowStencil,
    dispose: () => all.forEach((t) => t.dispose()),
  }
}

export function createEnvironmentMap(renderer: THREE.WebGLRenderer, topHex: number, horizonHex: number, groundHex: number): THREE.Texture {
  const [c, ctx] = makeCanvas(256, 128)
  const g = ctx.createLinearGradient(0, 0, 0, 128)
  g.addColorStop(0, `#${topHex.toString(16).padStart(6, '0')}`)
  g.addColorStop(0.5, `#${horizonHex.toString(16).padStart(6, '0')}`)
  g.addColorStop(0.55, `#${groundHex.toString(16).padStart(6, '0')}`)
  g.addColorStop(1, '#262b30')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 128)

  const tex = new THREE.CanvasTexture(c)
  tex.mapping = THREE.EquirectangularReflectionMapping
  tex.colorSpace = THREE.SRGBColorSpace
  const pmrem = new THREE.PMREMGenerator(renderer)
  pmrem.compileEquirectangularShader()
  const env = pmrem.fromEquirectangular(tex).texture
  tex.dispose()
  pmrem.dispose()
  return env
}
