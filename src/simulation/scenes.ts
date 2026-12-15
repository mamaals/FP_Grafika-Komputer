import * as T from 'three'
import type { CameraBody, Scenario } from './model.ts'
import { createSurfaceLibrary } from './textures.ts'

const palette = {
  concrete: 0xaeb7ac, plaster: 0xe7ded0, cream: 0xf9e7c5, dark: 0x243833,
  teal: 0x375c53, wood: 0x9a6947, lightWood: 0xba895b, ink: 0x202c2b,
  yellow: 0xeec36f, red: 0xa54b39, glass: 0x89bdb4, steel: 0x60726e,
  leaves: 0x567647, asphalt: 0x4a514e, ground: 0x7e8974, gondola: 0xdfe3e1,
}

/** Layer seen only by the CCTV camera: keeps the top-down map readable while the feed shows the surroundings. */
const FEED_ONLY = 3

function createBuilder() {
  const geometries = {
    box: new T.BoxGeometry(1, 1, 1),
    cylinder: new T.CylinderGeometry(0.5, 0.5, 1, 14),
    sphere: new T.SphereGeometry(0.5, 14, 9),
    foliage: new T.IcosahedronGeometry(0.5, 1),
  }
  const materials = new Map<number, T.MeshStandardMaterial>()
  const s = createSurfaceLibrary()
  const glass = new T.MeshStandardMaterial({ color: 0x5f7f84, roughness: 0.08, metalness: 0.45 })

  function mesh(parent: T.Object3D, shape: keyof typeof geometries, color: number | T.Material, x: number, y: number, z: number, w: number, h: number, d: number, cast = true) {
    let material: T.Material
    if (typeof color === 'number') {
      if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color, roughness: 0.83 }))
      material = materials.get(color)!
    } else {
      material = color
    }
    const item = new T.Mesh(geometries[shape], material)
    item.position.set(x, y, z)
    item.scale.set(w, h, d)
    item.castShadow = cast
    item.receiveShadow = true
    parent.add(item)
    return item
  }

  function sign(parent: T.Object3D, words: string[], x: number, y: number, z: number, w: number, h: number, foreground = '#f6eacc', background = '#304d43') {
    const canvas = document.createElement('canvas')
    canvas.width = 768
    canvas.height = Math.max(128, Math.round(768 * h / w))
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = background
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.strokeStyle = foreground
    ctx.lineWidth = 3
    ctx.strokeRect(13, 13, canvas.width - 26, canvas.height - 26)
    ctx.fillStyle = foreground
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    words.forEach((word, i) => {
      ctx.font = `700 ${Math.min(canvas.height * (i ? 0.17 : 0.40), i ? 40 : 106)}px system-ui`
      ctx.fillText(word, canvas.width / 2, canvas.height * (words.length === 1 ? 0.51 : i ? 0.74 : 0.40), canvas.width - 42)
    })
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    const plate = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map, roughness: 0.94 }))
    plate.position.set(x, y, z)
    parent.add(plate)
    return plate
  }

  const box = (parent: T.Object3D, color: number | T.Material, x: number, y: number, z: number, w: number, h: number, d: number, cast = true) =>
    mesh(parent, 'box', color, x, y, z, w, h, d, cast)

  function tree(parent: T.Object3D, x: number, z: number, height: number) {
    mesh(parent, 'cylinder', palette.wood, x, height * 0.3, z, 0.18 * height, height * 0.6, 0.16 * height)
    for (const [dx, dy, dz, size, color] of [
      [0, 0.7, 0, 0.72, 0x4d6d48], [-0.24, 0.65, 0.12, 0.46, 0x698558],
      [0.18, 0.8, 0.13, 0.58, 0x74905c], [0.04, 0.92, -0.15, 0.47, 0x84935b],
      [-0.12, 0.84, -0.2, 0.42, 0x5b7c4c], [0.26, 0.62, -0.1, 0.38, 0x6f8a53],
    ]) mesh(parent, 'foliage', color, x + dx * height, dy * height, z + dz * height, size * height, size * height, size * height)
  }

  return { mesh, box, sign, tree, s, glass }
}

type Builder = ReturnType<typeof createBuilder>

function feedOnly<O extends T.Object3D>(object: O) {
  object.traverse((child) => child.layers.set(FEED_ONLY))
  return object
}

/** Minimarket gondola: pegboard back, metal shelves, price rails and packaged goods. */
function shelves({ box, mesh, sign, s }: Builder, root: T.Group, x: number, z: number, width: number, height: number, rows: number, rotation = 0) {
  const rack = new T.Group()
  rack.position.set(x, 0, z)
  rack.rotation.y = rotation
  root.add(rack)
  s.texturedBox(rack, 'pegboard', 0, height / 2, -0.39, width, height, 0.05, true)
  for (const side of [-1, 1]) box(rack, palette.gondola, side * width / 2, height / 2, 0, 0.06, height, 0.94)
  box(rack, palette.gondola, 0, 0.08, 0, width, 0.16, 0.94)
  for (let row = 0; row < rows; row++) {
    const y = 0.25 + row * height / rows
    box(rack, palette.gondola, 0, y, 0, width, 0.035, 0.94)
    box(rack, palette.yellow, 0, y - 0.005, 0.475, width, 0.05, 0.015, false)
    const count = Math.floor(width / 0.42)
    const bottles = row % 3 === 1
    for (let col = 0; col < count; col++) {
      const cx = (col - (count - 1) / 2) * 0.42
      const material = s.packagingMaterial(col * 3 + row * 5 + Math.round(Math.abs(x) * 7))
      const itemHeight = 0.21 + ((col * 3 + row * 2) % 5) * 0.048
      if (bottles) {
        for (const dx of [-0.09, 0.09]) mesh(rack, 'cylinder', material, cx + dx, y + 0.13, 0.1, 0.13, 0.24, 0.13, false)
      } else {
        box(rack, material, cx, y + itemHeight / 2 + 0.02, 0.07, 0.32, itemHeight, 0.32, false)
        if (itemHeight < 0.3) box(rack, material, cx, y + itemHeight * 1.5 + 0.025, 0.07, 0.32, itemHeight, 0.32, false)
      }
    }
  }
  if (rows > 3) sign(rack, ['PANTRY'], 0, height + 0.17, 0.37, 1.6, 0.27)
}

/** Glass-door drinks chiller with lit shelves of bottles. Front faces local +z. */
function chiller(b: Builder, root: T.Group, x: number, z: number, rotation: number) {
  const { box, mesh, sign, s } = b
  const unit = new T.Group()
  unit.position.set(x, 0, z)
  unit.rotation.y = rotation
  root.add(unit)
  s.texturedBox(unit, 'metal', 0, 1.0, -0.1, 1.3, 2.0, 0.52, true)
  box(unit, palette.ink, 0, 1.0, 0.2, 1.3, 2.0, 0.08)
  const inside = new T.MeshStandardMaterial({ color: 0xf3f7f6, emissive: 0xe8f4ff, emissiveIntensity: 0.55, roughness: 0.6 })
  box(unit, inside, 0, 1.02, 0.15, 1.12, 1.62, 0.12, false)
  for (let row = 0; row < 4; row++) {
    const y = 0.38 + row * 0.4
    box(unit, 0xcfd6d6, 0, y - 0.02, 0.3, 1.1, 0.02, 0.2, false)
    for (let col = 0; col < 6; col++) {
      mesh(unit, 'cylinder', s.packagingMaterial(row * 2 + col), -0.45 + col * 0.18, y + 0.13, 0.3, 0.12, 0.26, 0.12, false)
    }
  }
  const door = new T.MeshStandardMaterial({ color: 0xbfd8dc, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.22 })
  box(unit, door, 0, 1.02, 0.4, 1.14, 1.66, 0.02, false)
  box(unit, palette.ink, 0.5, 1.05, 0.42, 0.03, 0.5, 0.04, false)
  sign(unit, ['MINUMAN DINGIN'], 0, 1.93, 0.415, 1.2, 0.16, '#ffffff', '#c8372d')
}

/** Analog wall clock as a textured disc facing +z. */
function wallClock(parent: T.Object3D, x: number, y: number, z: number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fbf9f4'
  ctx.beginPath()
  ctx.arc(128, 128, 120, 0, Math.PI * 2)
  ctx.fill()
  ctx.lineWidth = 12
  ctx.strokeStyle = '#202c2b'
  ctx.stroke()
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2
    ctx.lineWidth = i % 3 ? 4 : 8
    ctx.beginPath()
    ctx.moveTo(128 + Math.sin(a) * 92, 128 - Math.cos(a) * 92)
    ctx.lineTo(128 + Math.sin(a) * 106, 128 - Math.cos(a) * 106)
    ctx.stroke()
  }
  ctx.lineWidth = 8
  ctx.beginPath()
  ctx.moveTo(128, 128)
  ctx.lineTo(180, 98)
  ctx.moveTo(128, 128)
  ctx.lineTo(116, 42)
  ctx.stroke()
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const face = new T.Mesh(new T.CircleGeometry(0.28, 32), new T.MeshStandardMaterial({ map, roughness: 0.5 }))
  face.position.set(x, y, z)
  parent.add(face)
}

/** Javanese-style house: rendered walls, door, windows and a clay-tile gable roof. Front faces local +z. */
function house(b: Builder, root: T.Group, x: number, z: number, w: number, d: number, h: number, rotation: number, trim = palette.teal) {
  const { box, s } = b
  const group = new T.Group()
  group.position.set(x, 0, z)
  group.rotation.y = rotation
  root.add(group)
  s.texturedBox(group, 'render', 0, h / 2, 0, w, h, d, true)
  s.texturedBox(group, 'wallTile', 0, 0.35, d / 2 + 0.02, w, 0.7, 0.04)
  s.texturedBox(group, 'wood', -w * 0.2, 1.1, d / 2 + 0.04, 0.95, 2.1, 0.06)
  for (const wx of [w * 0.08, w * 0.3]) {
    box(group, b.glass, wx, 1.6, d / 2 + 0.03, 1.1, 1.05, 0.05, false)
    box(group, trim, wx, 1.6, d / 2 + 0.06, 0.06, 1.05, 0.03, false)
    box(group, trim, wx, 2.18, d / 2 + 0.06, 1.24, 0.1, 0.06, false)
  }
  box(group, trim, 0, h - 0.05, d / 2 + 0.04, w, 0.12, 0.06, false)
  const pitch = 0.52
  const half = d / 2 + 0.55
  const rise = Math.tan(pitch) * half
  for (const side of [-1, 1]) {
    const roof = s.texturedBox(group, 'roofTile', 0, h + rise / 2, side * half / 2, w + 0.9, 0.09, half / Math.cos(pitch) + 0.06, true)
    roof.rotation.x = side * pitch
  }
  box(group, 0x7a3524, 0, h + rise + 0.03, 0, w + 0.9, 0.1, 0.18, false)
  const shape = new T.Shape([new T.Vector2(-d / 2, 0), new T.Vector2(d / 2, 0), new T.Vector2(0, Math.tan(pitch) * d / 2)])
  const gable = new T.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false })
  gable.rotateY(Math.PI / 2)
  gable.translate(-w / 2, h, 0)
  const gableMesh = new T.Mesh(gable, s.material('render'))
  gableMesh.castShadow = true
  gableMesh.receiveShadow = true
  group.add(gableMesh)
  return group
}

/** Iron front fence on a low concrete plinth, running along local x. */
function fence(b: Builder, root: T.Group, x: number, z: number, length: number, rotation: number) {
  const group = new T.Group()
  group.position.set(x, 0, z)
  group.rotation.y = rotation
  root.add(group)
  b.s.texturedBox(group, 'concrete', 0, 0.2, 0, length, 0.4, 0.22)
  b.box(group, palette.ink, 0, 1.35, 0, length, 0.05, 0.05, false)
  b.box(group, palette.ink, 0, 0.55, 0, length, 0.05, 0.05, false)
  for (let i = 0; i <= Math.floor(length / 0.14); i++) {
    b.box(group, palette.ink, -length / 2 + i * 0.14, 0.95, 0, 0.025, 0.85, 0.025, false)
  }
  return group
}

/** Concrete utility pole with a crossarm and transformer; returns the cable attachment height. */
function utilityPole(b: Builder, root: T.Group, x: number, z: number) {
  b.mesh(root, 'cylinder', 0x9a9f98, x, 4.5, z, 0.26, 9, 0.26)
  b.box(root, palette.ink, x, 8.4, z, 1.6, 0.1, 0.1)
  b.mesh(root, 'cylinder', 0x8b918b, x + 0.35, 7.6, z, 0.42, 0.6, 0.42)
  return 8.35
}

function cable(b: Builder, root: T.Group, from: T.Vector3, to: T.Vector3) {
  const length = from.distanceTo(to)
  const middle = from.clone().lerp(to, 0.5)
  const segment = b.box(root, 0x1a1f1e, middle.x, middle.y - 0.25, middle.z, 0.025, 0.025, length, false)
  segment.lookAt(to.x, middle.y - 0.25, to.z)
}

function motorbike(b: Builder, root: T.Group, x: number, z: number, color: number, angle: number) {
  const { box, mesh } = b
  const bike = new T.Group()
  bike.position.set(x, 0, z)
  bike.rotation.y = angle
  root.add(bike)
  for (const end of [-0.66, 0.62]) {
    mesh(bike, 'cylinder', palette.ink, 0, 0.29, end, 0.58, 0.1, 0.58).rotation.z = Math.PI / 2
    mesh(bike, 'cylinder', 0x9aa3a0, 0, 0.29, end, 0.3, 0.11, 0.3).rotation.z = Math.PI / 2
  }
  box(bike, 0x2b2f2e, 0, 0.42, 0, 0.2, 0.16, 1.1)
  box(bike, color, 0, 0.66, -0.25, 0.34, 0.28, 0.72)
  box(bike, palette.ink, 0, 0.83, -0.28, 0.3, 0.07, 0.62)
  box(bike, color, 0, 0.78, 0.5, 0.36, 0.62, 0.12).rotation.x = -0.25
  box(bike, palette.ink, 0, 1.12, 0.47, 0.62, 0.04, 0.04)
  box(bike, palette.cream, 0, 0.98, 0.58, 0.14, 0.09, 0.04, false)
  box(bike, palette.red, 0, 0.7, -0.62, 0.12, 0.06, 0.03, false)
  box(bike, palette.ink, 0.12, 0.2, -0.05, 0.03, 0.4, 0.03, false).rotation.z = -0.4
}

function indoor(b: Builder, root: T.Group) {
  const { box, sign, tree, s } = b
  box(root, palette.dark, 0, -0.32, -1, 16.4, 0.52, 19.1)
  box(root, 0xbcb3a2, 0, -0.05, -1, 16.2, 0.14, 18.8, false)
  s.texturedBox(root, 'floorTile', 0, 0.0, -1, 16, 0.06, 18)

  s.texturedBox(root, 'plaster', 0, 2.45, -10, 16, 4.9, 0.27, true)
  s.texturedBox(root, 'wallTile', 0, 0.6, -9.84, 15.9, 1.2, 0.07)
  s.texturedBox(root, 'plaster', -7.95, 0.66, -1, 0.24, 1.32, 18, true)
  s.texturedBox(root, 'plaster', -7.95, 4.43, -1, 0.24, 0.95, 18, true)
  s.texturedBox(root, 'wallTile', -7.8, 0.6, -1, 0.07, 1.2, 17.9)
  for (const z of [-9.65, -5.1, -0.55, 4, 7.85]) {
    s.texturedBox(root, 'plaster', -7.95, 2.62, z, 0.24, 2.63, 0.5, true)
  }
  for (const z of [-7.4, -2.82, 1.74, 5.93]) {
    const width = z > 5 ? 3.35 : 4.05
    box(root, palette.dark, -7.82, 1.33, z, 0.21, 0.12, width)
    box(root, palette.dark, -7.82, 2.65, z, 0.12, 0.065, width)
    box(root, palette.dark, -7.82, 2.62, z, 0.12, 2.55, 0.072)
    box(root, palette.dark, -7.82, 2.0, z, 0.08, 0.04, width, false)
  }
  s.texturedBox(root, 'plaster', 0, 4.82, -9.22, 16, 0.23, 1.5)
  s.texturedBox(root, 'plaster', -7.22, 4.82, -0.83, 1.5, 0.23, 15.35)
  s.texturedBox(root, 'plaster', 7.9, 2.3, -8.15, 0.22, 4.6, 3.55, true)
  s.texturedBox(root, 'wood', 4.25, 1.42, -9.81, 1.85, 2.76, 0.11, true)
  box(root, palette.dark, 3.63, 1.38, -9.72, 0.085, 0.22, 0.09)
  sign(root, ['TOKO LOKAL', 'GROCERY & PANTRY'], -1.4, 3.88, -9.83, 6.0, 1.1)

  // Wall fixtures that make the room read as a working shop.
  box(root, 0xf2f2ee, 4.25, 3.45, -9.73, 1.05, 0.32, 0.24)
  box(root, 0xc9cfcc, 4.25, 3.33, -9.6, 0.95, 0.04, 0.03, false)
  wallClock(root, 2.55, 3.55, -9.85)
  sign(root, ['PROMO MINGGU INI', 'DISKON s.d. 20%'], 5.95, 2.75, -9.85, 1.5, 0.95, '#ffffff', '#c8372d')

  shelves(b, root, -1.9, -9.15, 6.7, 2.65, 4)
  shelves(b, root, -4.45, -3.25, 3.7, 1.52, 3, Math.PI / 2)
  shelves(b, root, 3.92, -3.46, 4.2, 1.68, 3, -Math.PI / 2)
  shelves(b, root, 4.65, 1.3, 3.4, 1.37, 2, -Math.PI / 2)
  chiller(b, root, 7.4, -2.6, -Math.PI / 2)
  chiller(b, root, 7.4, -1.2, -Math.PI / 2)

  // Checkout counter with register, customer display, card terminal and a basket stack.
  s.texturedBox(root, 'wood', -3.9, 0.55, 3.9, 2.85, 1.1, 1.35, true)
  s.texturedBox(root, 'wood', -3.9, 1.13, 3.9, 3.04, 0.06, 1.49, true)
  box(root, palette.dark, -3.59, 1.3, 4.0, 0.56, 0.25, 0.38).rotation.x = -0.27
  box(root, palette.ink, -3.2, 1.42, 3.75, 0.42, 0.3, 0.04)
  box(root, palette.cream, -4.61, 1.24, 3.7, 0.38, 0.14, 0.34)
  box(root, 0x3b4a52, -4.1, 1.2, 3.45, 0.1, 0.07, 0.16)
  for (let i = 0; i < 9; i++) {
    box(root, i % 2 ? palette.wood : palette.lightWood, -5.06 + i * 0.29, 0.55, 4.6, 0.17, 0.91, 0.025, false)
  }
  for (let i = 0; i < 4; i++) box(root, 0xc8372d, -1.95, 0.13 + i * 0.09, 3.3, 0.55, 0.12, 0.38, false)
  // Ice-cream chest freezer beside the counter.
  s.texturedBox(root, 'metal', -1.55, 0.43, 4.65, 1.3, 0.86, 0.72, true)
  box(root, new T.MeshStandardMaterial({ color: 0xbfd8dc, roughness: 0.05, transparent: true, opacity: 0.35 }), -1.55, 0.87, 4.65, 1.22, 0.02, 0.64, false)
  sign(root, ['ES KRIM'], -1.55, 0.6, 5.015, 0.9, 0.22, '#ffffff', '#1d5fa8')

  // Hanging promo boards.
  for (const [x, z, words] of [[-1.6, -4.6, ['PROMO', 'BELI 2 GRATIS 1']], [1.2, 0.6, ['HEMAT', 'HARGA SPESIAL']]] as const) {
    sign(root, [...words], x, 3.5, z, 1.25, 0.62, '#ffffff', '#c8372d')
    box(root, palette.ink, x - 0.5, 4.2, z, 0.01, 0.8, 0.01, false)
    box(root, palette.ink, x + 0.5, 4.2, z, 0.01, 0.8, 0.01, false)
  }

  box(root, palette.red, 6.35, 0.055, 5.87, 2.6, 0.03, 2.1, false)
  for (let i = 0; i < 7; i++) {
    const x = 5.43 + i * 0.31
    box(root, palette.cream, x, 0.076, 5.87, 0.2, 0.009, 0.2, false).rotation.y = Math.PI / 4
  }
  b.mesh(root, 'cylinder', palette.red, 6.65, 0.28, -5.52, 0.72, 0.56, 0.72)
  tree(root, 6.65, -5.52, 1.65)

  // Exterior scenery is visible through the actual window openings in the CCTV feed.
  s.texturedBox(root, 'grass', -10.1, -0.2, -1.2, 3.9, 0.26, 17.5)
  for (const z of [-6.3, -1.7, 4.3]) tree(root, -10.4, z, 1.9)
  s.texturedBox(root, 'plaster', -6.97, 2.19, 7.25, 0.21, 4.4, 0.31, true)
  box(root, palette.dark, -6.32, 4.22, 7.2, 1.25, 0.16, 0.22)
  const street = new T.Group()
  root.add(street)
  s.texturedBox(street, 'concrete', -12.35, -0.04, -1, 0.6, 0.22, 26)
  s.texturedBox(street, 'asphalt', -15.2, -0.1, -1, 5.2, 0.12, 26)
  s.texturedBox(street, 'concrete', -18.1, -0.04, -1, 0.6, 0.22, 26)
  for (let z = -12; z < 11; z += 3) box(street, palette.cream, -15.2, -0.035, z, 0.1, 0.02, 1.5, false)
  fence(b, street, -18.8, -1, 24, Math.PI / 2)
  house(b, street, -23.5, -7.5, 7.5, 6, 3.4, Math.PI / 2, palette.teal)
  house(b, street, -23.5, 1.2, 7, 6, 3.2, Math.PI / 2, palette.red)
  house(b, street, -23.5, 9.5, 7.5, 6, 3.4, Math.PI / 2, 0x3c5f7a)
  for (const z of [-11.5, -3.2, 5.6]) tree(street, -19.6, z, 3.4)
  const poleTop = utilityPole(b, street, -18.2, -9)
  utilityPole(b, street, -18.2, 7)
  cable(b, street, new T.Vector3(-18.2, poleTop, -9), new T.Vector3(-18.2, poleTop, 7))
  feedOnly(street)

  // Keep the complete room in the CCTV image and expose the interior in the orbit view.
  for (const mesh of [
    s.texturedBox(root, 'ceiling', 0, 4.98, -1, 16, 0.20, 18),
    s.texturedBox(root, 'plaster', 7.95, 2.45, 0.78, 0.22, 4.9, 14.48),
    s.texturedBox(root, 'plaster', 0, 2.45, 8, 16, 4.9, 0.24),
    s.texturedBox(root, 'wallTile', 7.8, 0.6, 0.78, 0.07, 1.2, 14.48),
    s.texturedBox(root, 'wallTile', 0, 0.6, 7.85, 15.9, 1.2, 0.07),
    s.texturedBox(root, 'wood', 6.65, 1.43, 7.79, 1.85, 2.84, 0.11),
  ]) mesh.layers.set(FEED_ONLY)
  return [[-3.8, 4.65, -4.1], [3.5, 4.65, 2.3]] as const
}

function car(b: Builder, root: T.Group, x: number, z: number, color: number, angle: number) {
  const group = new T.Group()
  group.position.set(x, 0, z)
  group.rotation.y = angle
  root.add(group)
  const { box, mesh, sign } = b
  const paint = new T.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.35 })
  box(group, paint, 0, 0.56, 0, 1.85, 0.57, 3.75)
  box(group, paint, 0, 0.84, -0.08, 1.72, 0.16, 3.43)
  box(group, b.glass, 0, 1.06, -0.18, 1.53, 0.45, 1.88)
  box(group, paint, 0, 1.31, -0.18, 1.49, 0.13, 1.48)
  box(group, b.glass, 0, 1.06, 0.79, 1.37, 0.30, 0.058).rotation.x = -0.3
  box(group, 0x2a2f2e, 0, 0.36, 1.86, 1.8, 0.16, 0.1)
  box(group, 0x2a2f2e, 0, 0.36, -1.86, 1.8, 0.16, 0.1)
  for (const side of [-1, 1]) {
    box(group, palette.steel, side * 0.78, 1.066, -0.21, 0.028, 0.26, 1.52)
    box(group, paint, side * 0.8, 1.065, -0.15, 0.04, 0.31, 0.11)
    box(group, palette.ink, side * 0.96, 0.92, 0.55, 0.12, 0.08, 0.16, false)
    for (const end of [-1, 1]) {
      mesh(group, 'cylinder', palette.ink, side * 0.91, 0.33, end * 1.15, 0.65, 0.23, 0.65).rotation.z = Math.PI / 2
      mesh(group, 'cylinder', palette.concrete, side * 1.04, 0.33, end * 1.15, 0.36, 0.035, 0.36).rotation.z = Math.PI / 2
    }
    box(group, palette.cream, side * 0.65, 0.65, 1.889, 0.29, 0.13, 0.027)
    box(group, palette.red, side * 0.65, 0.65, -1.889, 0.29, 0.14, 0.03)
  }
  sign(group, ['AB 4218 KL'], 0, 0.48, 1.92, 0.46, 0.13, '#ffffff', '#1b1e1d')
}

function outdoor(b: Builder, root: T.Group) {
  const { box, sign, tree, s } = b
  box(root, palette.dark, 0, -0.4, 0, 24.2, 0.69, 31.7)
  s.texturedBox(root, 'asphalt', 0, -0.064, 0, 24, 0.15, 31.5)
  s.texturedBox(root, 'paving', 0, 0.11, -11.95, 23.9, 0.22, 4.5)
  s.texturedBox(root, 'concrete', 0, 0.12, -9.65, 23.9, 0.24, 0.16)

  // Ruko facade: rendered walls, tiled skirting, canopy, shutter drums and AC condensers.
  s.texturedBox(root, 'render', 0, 2.65, -14, 23.9, 5.3, 2.4, true)
  s.texturedBox(root, 'wallTile', 0, 0.55, -12.78, 23.9, 0.7, 0.04)
  box(root, palette.teal, 0, 3.75, -12.74, 23.8, 1.15, 0.11)
  box(root, palette.dark, 0, 5.32, -14, 24.1, 0.18, 2.65)
  s.texturedBox(root, 'wood', -2.4, 2.77, -11.95, 10.1, 0.22, 2.0, true)
  sign(root, ['TOKO LOKAL', 'ENTRY  /  PARKING'], -2.5, 3.77, -12.66, 7.2, 0.76)
  sign(root, ['BUKA 07.00 - 22.00'], 7.4, 3.77, -12.66, 4.4, 0.6, '#f6eacc', '#a54b39')
  for (const x of [-9.25, -6.7, -4.15, -1.6, 0.95, 3.5, 6.05, 8.6]) {
    box(root, palette.dark, x, 1.49, -12.75, 2.22, 2.53, 0.17)
    box(root, b.glass, x, 1.56, -12.65, 1.95, 2.24, 0.075)
    box(root, palette.teal, x, 1.55, -12.6, 0.053, 2.23, 0.05)
    box(root, palette.cream, x, 2.25, -12.6, 1.93, 0.07, 0.045)
    box(root, 0x4f5a5c, x, 2.88, -12.62, 2.2, 0.2, 0.2)
  }
  s.texturedBox(root, 'shutter', 8.6, 2.0, -12.55, 2.05, 1.6, 0.05)
  s.texturedBox(root, 'shutter', -9.25, 2.35, -12.55, 2.05, 0.9, 0.05)
  for (const x of [-10.6, 10.6]) {
    box(root, 0xe9ebe7, x, 4.55, -12.7, 0.85, 0.6, 0.32)
    b.mesh(root, 'cylinder', 0x3c4446, x - 0.1, 4.55, -12.53, 0.42, 0.02, 0.42).rotation.x = Math.PI / 2
  }
  for (const x of [-11.2, 11.2]) {
    b.mesh(root, 'cylinder', 0x8a4a32, x, 0.5, -12.3, 0.6, 0.56, 0.6)
    tree(root, x, -12.3, 1.2)
  }
  b.mesh(root, 'cylinder', 0x2e7d4f, 2.2, 0.62, -11.2, 0.5, 0.82, 0.5)
  b.mesh(root, 'cylinder', 0x245f3c, 2.2, 1.05, -11.2, 0.54, 0.05, 0.54)

  for (const side of [-1, 1]) {
    const x = side * 11
    s.texturedBox(root, 'grass', x, 0.077, 1.6, 1.87, 0.19, 23.4)
    s.texturedBox(root, 'concrete', x - side * 0.95, 0.1, 1.6, 0.16, 0.24, 23.4)
    for (const z of [-8.2, 0.3, 8.1]) tree(root, x, z, 3.1 + (z > 0 ? 0.4 : 0))
    for (const z of [-6.9, -3.75, -0.6, 2.55, 5.7, 8.85, 12]) {
      box(root, palette.cream, side * 7.75, 0.027, z, 4.45, 0.027, 0.105, false)
    }
    box(root, palette.cream, side * 5.52, 0.027, 2.55, 0.09, 0.027, 18.9, false)
    s.texturedBox(root, 'render', side * 12.35, 0.9, 6.4, 0.25, 1.8, 18.7, true)
  }
  for (let i = 0; i < 8; i++) box(root, palette.cream, -4.55 + i * 1.25, 0.027, -9.1, 0.64, 0.027, 2.2, false)
  for (let i = 0; i < 5; i++) box(root, palette.yellow, 0, 0.026, 1.5 + 2.75 * i, 0.105, 0.027, 1.31, false)
  car(b, root, 7.8, -5.35, 0x9b5542, -Math.PI / 2)
  car(b, root, 7.75, 1.0, 0x889b8e, -Math.PI / 2)
  car(b, root, -7.8, -5.4, 0xb1a46c, Math.PI / 2)
  car(b, root, -7.8, 1.0, 0xe4e6e3, Math.PI / 2)
  for (const [x, color] of [[-9.9, 0x1d5fa8], [-9.05, 0xc8372d], [-8.2, 0x202c2b], [8.4, 0xe9ebe7], [9.3, 0x2e7d4f]] as const) {
    motorbike(b, root, x, -8.75, color, Math.PI)
  }
  for (const x of [-5.05, -3.9, 3.9, 5.05]) {
    b.mesh(root, 'cylinder', palette.yellow, x, 0.56, -8.0, 0.17, 1.1, 0.17)
    b.mesh(root, 'cylinder', palette.ink, x, 0.77, -8.0, 0.18, 0.14, 0.18)
  }
  b.mesh(root, 'cylinder', palette.dark, -8.3, 2.6, 13.12, 0.21, 5.2, 0.21)
  b.mesh(root, 'cylinder', palette.concrete, -8.3, 0.23, 13.12, 0.66, 0.46, 0.66)
  sign(root, ['P', 'PARKING'], 9.7, 2.2, -8.5, 0.86, 1.0).rotation.y = -0.25

  // Neighbourhood beyond the lot: street, utility poles, houses and neighbouring shops.
  const town = new T.Group()
  root.add(town)
  s.texturedBox(town, 'concrete', 0, 0.02, 16.3, 60, 0.2, 1.1)
  s.texturedBox(town, 'asphalt', 0, -0.06, 21.3, 60, 0.12, 9)
  for (let x = -27; x < 28; x += 4) box(town, palette.cream, x, 0.0, 21.3, 2, 0.02, 0.12, false)
  s.texturedBox(town, 'concrete', 0, 0.02, 26.4, 60, 0.2, 1.2)
  fence(b, town, 0, 27.4, 52, 0)
  const poles = [-20, -6, 8, 22].map((x) => new T.Vector3(x, utilityPole(b, town, x, 16.6), 16.6))
  for (let i = 1; i < poles.length; i++) {
    cable(b, town, poles[i - 1], poles[i])
    cable(b, town, poles[i - 1].clone().setY(poles[i - 1].y - 0.4), poles[i].clone().setY(poles[i].y - 0.4))
  }
  const trims = [palette.teal, palette.red, 0x3c5f7a, 0x6b5a2f, palette.teal]
  ;[-21, -11, -1, 9, 19].forEach((x, i) => house(b, town, x, 31.5, 8, 6.5, 3.3 + (i % 2) * 0.3, Math.PI, trims[i]))
  for (const x of [-16, -5.5, 4, 14.5, 24]) tree(town, x, 29, 3.6)
  for (const side of [-1, 1]) {
    s.texturedBox(town, 'render', side * 17, 3.4, -9.5, 9.5, 6.8, 11, true)
    s.texturedBox(town, 'roofTile', side * 17, 6.85, -9.5, 9.9, 0.12, 11.4, true)
    house(b, town, side * 18, 3, 8, 7, 3.3, -side * Math.PI / 2, trims[side + 2])
    house(b, town, side * 18, 12, 7.5, 7, 3.1, -side * Math.PI / 2, trims[side + 1])
    tree(town, side * 14, -2.5, 4.2)
  }
  feedOnly(town)
  return [[-7, 4.65, -7.1], [7, 4.65, 5.5]] as const
}

function batchStaticMeshes(root: T.Group) {
  const batches = new Map<string, T.Mesh[]>()
  root.updateMatrixWorld(true)
  root.traverse((object) => {
    if (!(object instanceof T.Mesh) || object instanceof T.InstancedMesh || !(object.material instanceof T.MeshStandardMaterial)) return
    const key = [object.geometry.id, object.material.id, object.layers.mask, object.castShadow, object.receiveShadow].join('/')
    const batch = batches.get(key)
    if (batch) batch.push(object)
    else batches.set(key, [object])
  })
  for (const meshes of batches.values()) {
    if (meshes.length < 3) continue
    const source = meshes[0]
    const batch = new T.InstancedMesh(source.geometry, source.material, meshes.length)
    batch.layers.mask = source.layers.mask
    batch.castShadow = source.castShadow
    batch.receiveShadow = source.receiveShadow
    meshes.forEach((mesh, index) => {
      batch.setMatrixAt(index, mesh.matrixWorld)
      mesh.removeFromParent()
    })
    root.add(batch)
  }
}

export function buildScenario(kind: Scenario, cameraBody: CameraBody = 'bullet') {
  const root = new T.Group()
  const b = createBuilder()
  const { box, mesh, sign } = b
  const lightPositions = kind === 'indoor' ? indoor(b, root) : outdoor(b, root)
  batchStaticMeshes(root)
  const bulbs = lightPositions.map(([x, y, z]) => {
    const body = box(root, palette.dark, x, y, z, kind === 'indoor' ? 3.15 : 1.1, 0.14, 0.47)
    const lens = box(root, palette.cream, x, y - 0.086, z, body.scale.x * 0.92, 0.032, 0.37, false)
    lens.material = new T.MeshStandardMaterial({ color: palette.cream, emissive: palette.cream, emissiveIntensity: 0 })
    if (kind === 'outdoor') {
      mesh(root, 'cylinder', palette.dark, x + 0.44, y / 2, z, 0.115, y, 0.115)
      mesh(root, 'cylinder', palette.concrete, x + 0.44, 0.13, z, 0.3, 0.26, 0.3)
    }
    const lamp = new T.SpotLight(0xffe3bd, 0, kind === 'indoor' ? 15 : 22, 1.05, 0.78, 2)
    if (kind === 'indoor' && x < 0) {
      lamp.castShadow = true
      lamp.shadow.mapSize.set(512, 512)
      lamp.shadow.normalBias = 0.028
      lamp.shadow.bias = -0.00025
    }
    lamp.position.set(x, y - 0.16, z)
    lamp.target.position.set(x + 0.4, 0, z)
    root.add(lamp, lamp.target)
    return { lamp, lens }
  })

  const rig = new T.Group()
  const housing = 0xece9d7
  let lensDepth = -0.31
  switch (cameraBody) {
    case 'bullet':
      box(rig, palette.ink, 0, 0.02, 0.06, 0.39, 0.31, 0.7)
      box(rig, housing, 0, 0.09, -0.12, 0.47, 0.16, 0.67)
      break
    case 'compact':
      mesh(rig, 'sphere', housing, 0, 0, 0, 0.43, 0.52, 0.3)
      mesh(rig, 'cylinder', housing, 0, -0.3, 0, 0.36, 0.11, 0.34)
      lensDepth = -0.15
      break
    case 'dual':
      box(rig, housing, 0, 0.41, 0, 0.56, 0.31, 0.48)
      box(rig, palette.ink, 0, 0.41, -0.24, 0.26, 0.18, 0.05)
      mesh(rig, 'sphere', housing, 0, 0, 0, 0.58, 0.55, 0.56)
      break
    case 'pan-tilt':
      mesh(rig, 'cylinder', housing, 0, -0.27, 0, 0.46, 0.18, 0.46)
      mesh(rig, 'sphere', housing, 0, 0, 0, 0.58, 0.55, 0.56)
      break
    case 'dome':
    case 'turret':
      mesh(rig, 'cylinder', housing, 0, 0.15, 0, 0.64, 0.16, 0.62)
      mesh(rig, 'sphere', cameraBody === 'dome' ? palette.steel : housing, 0, 0, 0, 0.52, 0.37, 0.48)
      lensDepth = -0.24
      break
  }
  mesh(rig, 'cylinder', 0x121d1d, 0, 0, lensDepth, 0.32, 0.07, 0.32).rotation.x = Math.PI / 2
  mesh(rig, 'cylinder', 0x5d9a92, 0, 0, lensDepth - 0.05, 0.16, 0.055, 0.16).rotation.x = Math.PI / 2
  rig.traverse((object) => {
    object.layers.set(1)
    object.castShadow = false
  })
  root.add(rig)

  const target = new T.Group()
  box(target, palette.yellow, 0, 0.1, 0, 0.98, 0.2, 0.70)
  box(target, palette.ink, 0, 0.78, 0, 0.16, 1.34, 0.14)
  box(target, 0xe9dbad, 0, 1.43, 0, 0.91, 0.89, 0.11)
  sign(target, ['A-17', 'DETAIL TARGET'], 0, 1.43, 0.059, 0.82, 0.77, '#212e28', '#ebcc82')
  for (let i = 0; i < 7; i++) box(target, palette.ink, -0.29 + i * 0.095, 1.14, 0.063, i % 2 ? 0.024 : 0.049, 0.061, 0.009, false)
  root.add(target)

  const mover = new T.Group()
  box(mover, palette.red, 0, 0.38, 0, 0.67, 0.54, 0.72)
  box(mover, palette.lightWood, 0, 0.69, 0, 0.68, 0.13, 0.73)
  box(mover, palette.dark, 0.23, 0.91, -0.34, 0.07, 0.55, 0.07)
  box(mover, palette.dark, -0.23, 0.91, -0.34, 0.07, 0.55, 0.07)
  box(mover, palette.dark, 0, 1.19, -0.34, 0.54, 0.07, 0.07)
  for (const x of [-0.29, 0.29]) {
    for (const z of [-0.24, 0.24]) mesh(mover, 'cylinder', palette.ink, x, 0.105, z, 0.21, 0.075, 0.21).rotation.z = Math.PI / 2
  }
  sign(mover, ['DELIVERY'], 0, 0.4, 0.366, 0.52, 0.26)
  root.add(mover)

  return { root, bulbs, rig, target, mover }
}

export function disposeScenario(root: T.Object3D) {
  const resources = new Set<T.Material | T.BufferGeometry | T.Texture>()
  root.traverse((object) => {
    if (!(object instanceof T.Mesh)) return
    resources.add(object.geometry)
    const material: T.MeshStandardMaterial = object.material
    resources.add(material)
    if (material.map) resources.add(material.map)
    if (object instanceof T.InstancedMesh) object.dispose()
  })
  resources.forEach((resource) => resource.dispose())
}
