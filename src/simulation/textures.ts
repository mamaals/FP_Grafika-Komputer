import * as T from 'three'

// Procedural canvas textures for the CCTV simulation scenes. Each texture covers `tile` metres,
// and `texturedBox` scales UVs to world size so patterns keep a real-world scale on any box.

type Paint = (ctx: CanvasRenderingContext2D, size: number, rand: () => number) => void

export interface SurfaceSpec {
  readonly tile: number
  readonly roughness: number
  readonly metalness?: number
  readonly size?: number
  readonly paint: Paint
}

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const hsl = (h: number, s: number, l: number, a = 1) => `hsla(${h}, ${s}%, ${l}%, ${a})`

function speckle(ctx: CanvasRenderingContext2D, size: number, rand: () => number, count: number, colors: readonly string[], min: number, max: number) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[Math.floor(rand() * colors.length)]
    const r = min + rand() * (max - min)
    ctx.beginPath()
    ctx.arc(rand() * size, rand() * size, r, 0, Math.PI * 2)
    ctx.fill()
  }
}

/** Soft low-frequency blotches that wrap around the tile edges. */
function blotches(ctx: CanvasRenderingContext2D, size: number, rand: () => number, count: number, color: (alpha: number) => string, maxRadius: number) {
  for (let i = 0; i < count; i++) {
    const x = rand() * size
    const y = rand() * size
    const r = maxRadius * (0.3 + rand() * 0.7)
    const alpha = 0.05 + rand() * 0.07
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r)
        g.addColorStop(0, color(alpha))
        g.addColorStop(1, color(0))
        ctx.fillStyle = g
        ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2)
      }
    }
  }
}

export const surfaces = {
  /** 60 × 60 cm polished terrazzo-look ceramic floor, two tiles per texture. */
  floorTile: { tile: 1.2, roughness: 0.42, paint(ctx, size, rand) {
    const cell = size / 2
    for (let col = 0; col < 2; col++) {
      for (let row = 0; row < 2; row++) {
        ctx.fillStyle = hsl(38, 18, 79 + rand() * 4)
        ctx.fillRect(col * cell, row * cell, cell, cell)
      }
    }
    speckle(ctx, size, rand, 2600, [hsl(30, 10, 55, 0.5), hsl(20, 18, 64, 0.45), hsl(40, 12, 92, 0.6), hsl(200, 6, 45, 0.35)], 0.6, 2.2)
    blotches(ctx, size, rand, 10, (a) => hsl(30, 20, 50, a), size * 0.25)
    ctx.fillStyle = hsl(35, 10, 58)
    for (let i = 0; i <= 2; i++) {
      ctx.fillRect(i * cell - 2, 0, 4, size)
      ctx.fillRect(0, i * cell - 2, size, 4)
    }
  } },
  /** Painted cement plaster with faint trowel marks and stains. */
  plaster: { tile: 2.4, roughness: 0.92, paint(ctx, size, rand) {
    ctx.fillStyle = hsl(40, 30, 88)
    ctx.fillRect(0, 0, size, size)
    blotches(ctx, size, rand, 26, (a) => hsl(35, 22, 62, a), size * 0.22)
    blotches(ctx, size, rand, 12, (a) => hsl(45, 40, 97, a * 1.4), size * 0.18)
    speckle(ctx, size, rand, 3200, [hsl(35, 15, 70, 0.22), hsl(40, 20, 96, 0.3)], 0.4, 1.3)
  } },
  /** Grey sand-cement render for exterior walls, with rain streaks. */
  render: { tile: 3, roughness: 0.95, paint(ctx, size, rand) {
    ctx.fillStyle = hsl(36, 16, 80)
    ctx.fillRect(0, 0, size, size)
    blotches(ctx, size, rand, 30, (a) => hsl(30, 12, 45, a), size * 0.25)
    speckle(ctx, size, rand, 4200, [hsl(30, 8, 55, 0.25), hsl(40, 10, 92, 0.3)], 0.4, 1.4)
    for (let i = 0; i < 26; i++) {
      const x = rand() * size
      const g = ctx.createLinearGradient(0, 0, 0, size * (0.3 + rand() * 0.5))
      g.addColorStop(0, hsl(30, 10, 38, 0.16))
      g.addColorStop(1, hsl(30, 10, 38, 0))
      ctx.fillStyle = g
      ctx.fillRect(x, 0, 2 + rand() * 6, size)
    }
  } },
  /** 20 × 40 cm glazed wall tiles, used for wainscots and facade skirting. */
  wallTile: { tile: 0.8, roughness: 0.28, paint(ctx, size, rand) {
    const w = size / 2
    const h = size / 4
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 2; col++) {
        ctx.fillStyle = hsl(168, 26, 34 + rand() * 4)
        ctx.fillRect(col * w, row * h, w, h)
        const g = ctx.createLinearGradient(col * w, row * h, col * w + w, row * h + h)
        g.addColorStop(0, 'rgba(255,255,255,0.10)')
        g.addColorStop(0.5, 'rgba(255,255,255,0)')
        ctx.fillStyle = g
        ctx.fillRect(col * w, row * h, w, h)
      }
    }
    ctx.fillStyle = hsl(40, 20, 82)
    for (let col = 0; col <= 2; col++) ctx.fillRect(col * w - 1.5, 0, 3, size)
    for (let row = 0; row <= 4; row++) ctx.fillRect(0, row * h - 1.5, size, 3)
  } },
  /** Gypsum ceiling panels on a 60 cm grid. */
  ceiling: { tile: 1.2, roughness: 0.96, paint(ctx, size, rand) {
    ctx.fillStyle = hsl(40, 25, 93)
    ctx.fillRect(0, 0, size, size)
    speckle(ctx, size, rand, 1800, [hsl(35, 10, 78, 0.35)], 0.5, 1.2)
    ctx.fillStyle = hsl(40, 6, 70)
    for (let i = 0; i <= 2; i++) {
      ctx.fillRect(i * size / 2 - 2, 0, 4, size)
      ctx.fillRect(0, i * size / 2 - 2, size, 4)
    }
  } },
  /** Medium-oak grain for counters, doors and the canopy. */
  wood: { tile: 1.2, roughness: 0.7, paint(ctx, size, rand) {
    ctx.fillStyle = hsl(26, 42, 42)
    ctx.fillRect(0, 0, size, size)
    for (let i = 0; i < 140; i++) {
      const y = rand() * size
      ctx.strokeStyle = rand() > 0.5 ? hsl(24, 45, 30, 0.35) : hsl(30, 45, 55, 0.28)
      ctx.lineWidth = 0.6 + rand() * 2.2
      ctx.beginPath()
      ctx.moveTo(0, y)
      for (let x = 0; x <= size; x += size / 16) ctx.lineTo(x, y + Math.sin(x * 0.02 + i) * 3 + (rand() - 0.5) * 1.5)
      ctx.stroke()
    }
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = hsl(22, 45, 24, 0.4)
      ctx.beginPath()
      ctx.ellipse(rand() * size, rand() * size, 8 + rand() * 6, 3 + rand() * 2, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  } },
  /** Worn asphalt with aggregate, patch repairs, cracks and oil stains. */
  asphalt: { tile: 5, roughness: 0.9, size: 1024, paint(ctx, size, rand) {
    ctx.fillStyle = hsl(200, 4, 27)
    ctx.fillRect(0, 0, size, size)
    blotches(ctx, size, rand, 18, (a) => hsl(200, 5, 40, a * 1.2), size * 0.2)
    speckle(ctx, size, rand, 16000, [hsl(200, 3, 18, 0.6), hsl(30, 6, 46, 0.5), hsl(200, 3, 58, 0.35)], 0.5, 1.8)
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = hsl(200, 6, 21, 0.75)
      ctx.fillRect(rand() * size, rand() * size, 90 + rand() * 140, 60 + rand() * 90)
    }
    blotches(ctx, size, rand, 5, (a) => hsl(260, 10, 8, Math.min(1, a * 4)), 90)
    ctx.strokeStyle = hsl(200, 6, 12, 0.7)
    for (let i = 0; i < 6; i++) {
      let x = rand() * size
      let y = rand() * size
      ctx.lineWidth = 1 + rand() * 1.5
      ctx.beginPath()
      ctx.moveTo(x, y)
      for (let s = 0; s < 14; s++) {
        x += (rand() - 0.5) * 40
        y += (rand() - 0.2) * 30
        ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
  } },
  /** Interlocking concrete paving blocks (conblock) laid in a running bond. */
  paving: { tile: 1.6, roughness: 0.88, paint(ctx, size, rand) {
    ctx.fillStyle = hsl(30, 6, 35)
    ctx.fillRect(0, 0, size, size)
    const rows = 16
    const cols = 8
    const h = size / rows
    const w = size / cols
    for (let row = 0; row < rows; row++) {
      const offset = row % 2 ? w / 2 : 0
      for (let col = -1; col < cols; col++) {
        const x = col * w + offset
        ctx.fillStyle = rand() < 0.12 ? hsl(12, 30, 52 + rand() * 6) : hsl(30, 5, 58 + rand() * 10)
        ctx.fillRect(x + 1.5, row * h + 1.5, w - 3, h - 3)
      }
    }
    speckle(ctx, size, rand, 5000, [hsl(30, 5, 30, 0.25), hsl(30, 5, 80, 0.25)], 0.4, 1.3)
    blotches(ctx, size, rand, 12, (a) => hsl(30, 10, 25, a), size * 0.2)
  } },
  /** Cast concrete kerbs and aprons with expansion joints. */
  concrete: { tile: 2, roughness: 0.9, paint(ctx, size, rand) {
    ctx.fillStyle = hsl(40, 6, 68)
    ctx.fillRect(0, 0, size, size)
    blotches(ctx, size, rand, 20, (a) => hsl(35, 8, 45, a), size * 0.25)
    speckle(ctx, size, rand, 5000, [hsl(40, 4, 50, 0.3), hsl(40, 6, 86, 0.3)], 0.4, 1.4)
    ctx.fillStyle = hsl(40, 6, 42, 0.8)
    ctx.fillRect(0, size / 2 - 1, size, 2)
  } },
  /** Roadside grass with bare patches. */
  grass: { tile: 2, roughness: 1, paint(ctx, size, rand) {
    ctx.fillStyle = hsl(95, 30, 30)
    ctx.fillRect(0, 0, size, size)
    blotches(ctx, size, rand, 14, (a) => hsl(40, 30, 38, a * 2), size * 0.15)
    ctx.lineWidth = 1
    for (let i = 0; i < 9000; i++) {
      const x = rand() * size
      const y = rand() * size
      ctx.strokeStyle = hsl(80 + rand() * 30, 35 + rand() * 20, 22 + rand() * 26, 0.8)
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + (rand() - 0.5) * 4, y - 3 - rand() * 6)
      ctx.stroke()
    }
  } },
  /** Galvanised rolling shutter slats. */
  shutter: { tile: 1, roughness: 0.45, metalness: 0.55, paint(ctx, size, rand) {
    const slat = size / 12
    for (let i = 0; i < 12; i++) {
      const g = ctx.createLinearGradient(0, i * slat, 0, (i + 1) * slat)
      g.addColorStop(0, hsl(200, 6, 70))
      g.addColorStop(0.55, hsl(200, 6, 56))
      g.addColorStop(1, hsl(200, 8, 34))
      ctx.fillStyle = g
      ctx.fillRect(0, i * slat, size, slat)
    }
    blotches(ctx, size, rand, 10, (a) => hsl(25, 40, 35, a), size * 0.15)
  } },
  /** Terracotta clay roof tiles (genteng). */
  roofTile: { tile: 1.2, roughness: 0.8, paint(ctx, size, rand) {
    const rows = 6
    const cols = 6
    const h = size / rows
    const w = size / cols
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const g = ctx.createLinearGradient(0, row * h, 0, row * h + h)
        const l = 34 + rand() * 8
        g.addColorStop(0, hsl(14, 50, l + 8))
        g.addColorStop(1, hsl(12, 52, l - 10))
        ctx.fillStyle = g
        ctx.fillRect(col * w + 1, row * h, w - 2, h)
      }
    }
    blotches(ctx, size, rand, 16, (a) => hsl(100, 10, 20, a * 1.6), size * 0.15)
  } },
  /** Perforated pegboard for gondola shelf backs. */
  pegboard: { tile: 0.6, roughness: 0.6, metalness: 0.2, paint(ctx, size) {
    ctx.fillStyle = hsl(200, 8, 90)
    ctx.fillRect(0, 0, size, size)
    ctx.fillStyle = hsl(200, 8, 52)
    const step = size / 12
    for (let x = 0; x < 12; x++) {
      for (let y = 0; y < 12; y++) {
        ctx.beginPath()
        ctx.arc((x + 0.5) * step, (y + 0.5) * step, step * 0.13, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  } },
  /** Brushed metal for fridge bodies and fixtures. */
  metal: { tile: 1, roughness: 0.38, metalness: 0.6, paint(ctx, size, rand) {
    ctx.fillStyle = hsl(200, 5, 78)
    ctx.fillRect(0, 0, size, size)
    ctx.lineWidth = 1
    for (let i = 0; i < 900; i++) {
      ctx.strokeStyle = hsl(200, 5, 60 + rand() * 30, 0.25)
      const y = rand() * size
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(size, y + (rand() - 0.5) * 2)
      ctx.stroke()
    }
  } },
} satisfies Record<string, SurfaceSpec>

export type SurfaceName = keyof typeof surfaces

const PACKAGING = [
  ['#c8372d', '#f6d14b', '#ffffff'], ['#1d5fa8', '#ffffff', '#f2b234'], ['#2e8b57', '#f4f1e4', '#16341f'],
  ['#f2b234', '#b5261e', '#ffffff'], ['#f4f1e4', '#1d5fa8', '#c8372d'], ['#5b2a86', '#f4d35e', '#ffffff'],
  ['#e86a1f', '#ffffff', '#30261c'], ['#11786f', '#f6e7b6', '#ffffff'],
] as const

function paintPackaging(ctx: CanvasRenderingContext2D, size: number, rand: () => number, [base, band, ink]: readonly string[]) {
  ctx.fillStyle = base
  ctx.fillRect(0, 0, size, size)
  ctx.fillStyle = band
  ctx.fillRect(0, size * (0.25 + rand() * 0.15), size, size * 0.24)
  ctx.fillStyle = ink
  ctx.beginPath()
  ctx.arc(size * 0.5, size * 0.38, size * 0.12, 0, Math.PI * 2)
  ctx.fill()
  for (let i = 0; i < 3; i++) ctx.fillRect(size * 0.18, size * (0.66 + i * 0.08), size * (0.64 - i * 0.16), size * 0.04)
  const g = ctx.createLinearGradient(0, 0, size, 0)
  g.addColorStop(0, 'rgba(255,255,255,0.18)')
  g.addColorStop(0.4, 'rgba(255,255,255,0)')
  g.addColorStop(1, 'rgba(0,0,0,0.18)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
}

function canvasTexture(size: number, seed: number, paint: Paint) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  paint(ctx, size, mulberry32(seed))
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.anisotropy = 8
  return texture
}

/** Lazily creates materials for one scene build; disposeScenario releases them with the scene. */
export function createSurfaceLibrary() {
  const materials = new Map<SurfaceName, T.MeshStandardMaterial>()
  const packaging: T.MeshStandardMaterial[] = []

  function material(name: SurfaceName) {
    let item = materials.get(name)
    if (!item) {
      const spec: SurfaceSpec = surfaces[name]
      const map = canvasTexture(spec.size ?? 512, name.length * 7919 + 17, spec.paint)
      item = new T.MeshStandardMaterial({ map, roughness: spec.roughness, metalness: spec.metalness ?? 0 })
      materials.set(name, item)
    }
    return item
  }

  function packagingMaterial(index: number) {
    if (!packaging.length) {
      PACKAGING.forEach((colors, i) => {
        const map = canvasTexture(128, 101 + i * 31, (ctx, size, rand) => paintPackaging(ctx, size, rand, colors))
        map.wrapS = map.wrapT = T.ClampToEdgeWrapping
        packaging.push(new T.MeshStandardMaterial({ map, roughness: 0.55 }))
      })
    }
    return packaging[index % packaging.length]
  }

  /** Box whose UVs repeat the surface every `tile` metres on every face. */
  function texturedBox(parent: T.Object3D, name: SurfaceName, x: number, y: number, z: number, w: number, h: number, d: number, cast = false) {
    const geometry = new T.BoxGeometry(w, h, d)
    const tile = surfaces[name].tile
    const uv = geometry.attributes.uv as T.BufferAttribute
    // BoxGeometry face order: +x, -x, +y, -y, +z, -z; four vertices each.
    const faceSize = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]
    for (let face = 0; face < 6; face++) {
      const [u, v] = faceSize[face]
      for (let i = face * 4; i < face * 4 + 4; i++) uv.setXY(i, uv.getX(i) * u / tile, uv.getY(i) * v / tile)
    }
    const mesh = new T.Mesh(geometry, material(name))
    mesh.position.set(x, y, z)
    mesh.castShadow = cast
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }

  return { material, packagingMaterial, texturedBox }
}

export type SurfaceLibrary = ReturnType<typeof createSurfaceLibrary>
