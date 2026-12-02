import * as T from 'three'
import type { CameraBody, Scenario } from './model.ts'

const palette = {
  concrete: 0xaeb7ac, plaster: 0xe7ded0, cream: 0xf9e7c5, dark: 0x243833,
  teal: 0x375c53, wood: 0x9a6947, lightWood: 0xba895b, ink: 0x202c2b,
  yellow: 0xeec36f, red: 0xa54b39, glass: 0x89bdb4, steel: 0x60726e,
  leaves: 0x567647, asphalt: 0x4a514e, ground: 0x7e8974,
}

function createBuilder() {
  const geometries = {
    box: new T.BoxGeometry(1, 1, 1),
    cylinder: new T.CylinderGeometry(0.5, 0.5, 1, 12),
    sphere: new T.SphereGeometry(0.5, 14, 9),
    foliage: new T.IcosahedronGeometry(0.5, 1),
  }
  const materials = new Map<number, T.MeshStandardMaterial>()

  function mesh(parent: T.Object3D, shape: keyof typeof geometries, color: number, x: number, y: number, z: number, w: number, h: number, d: number, cast = true) {
    if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color, roughness: 0.83 }))
    const item = new T.Mesh(geometries[shape], materials.get(color))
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

  const box = (parent: T.Object3D, color: number, x: number, y: number, z: number, w: number, h: number, d: number, cast = true) =>
    mesh(parent, 'box', color, x, y, z, w, h, d, cast)

  function tree(parent: T.Object3D, x: number, z: number, height: number) {
    mesh(parent, 'cylinder', palette.wood, x, height * 0.3, z, 0.18 * height, height * 0.6, 0.16 * height)
    for (const [dx, dy, dz, size, color] of [
      [0, 0.7, 0, 0.72, 0x4d6d48], [-0.24, 0.65, 0.12, 0.46, 0x698558],
      [0.18, 0.8, 0.13, 0.58, 0x74905c], [0.04, 0.92, -0.15, 0.47, 0x84935b],
    ]) mesh(parent, 'foliage', color, x + dx * height, dy * height, z + dz * height, size * height, size * height, size * height)
  }

  return { mesh, box, sign, tree }
}

type Builder = ReturnType<typeof createBuilder>

function shelves({ box, sign }: Builder, root: T.Group, x: number, z: number, width: number, height: number, rows: number, rotation = 0) {
  const rack = new T.Group()
  rack.position.set(x, 0, z)
  rack.rotation.y = rotation
  root.add(rack)
  box(rack, palette.teal, 0, height / 2, -0.39, width, height, 0.14)
  for (const side of [-1, 1]) box(rack, palette.dark, side * width / 2, height / 2, 0, 0.12, height, 0.94)
  const colors = [0xc99a55, 0x6e926c, 0xcfcb9a, 0xa34f39, 0xe0d9bc, 0x839ca0, 0xc27c43]
  for (let row = 0; row < rows; row++) {
    const y = 0.25 + row * height / rows
    box(rack, palette.lightWood, 0, y, 0, width, 0.09, 0.94)
    const count = Math.floor(width / 0.42)
    for (let col = 0; col < count; col++) {
      const itemHeight = 0.21 + ((col * 3 + row * 2) % 5) * 0.048
      const cx = (col - (count - 1) / 2) * 0.42
      box(rack, colors[(col + row * 3) % colors.length], cx, y + itemHeight / 2 + 0.05, 0.07, 0.32, itemHeight, 0.32, false)
      box(rack, palette.cream, cx, y + itemHeight * 0.59 + 0.05, 0.233, 0.17, 0.055, 0.007, false)
    }
  }
  if (rows > 3) sign(rack, ['PANTRY'], 0, height + 0.17, 0.37, 1.6, 0.27)
}

function indoor(b: Builder, root: T.Group) {
  const { box, sign, tree } = b
  box(root, palette.dark, 0, -0.32, -1, 16.4, 0.52, 19.1)
  box(root, 0xbcb3a2, 0, -0.05, -1, 16.2, 0.14, 18.8, false)
  const tiles = new T.InstancedMesh(new T.BoxGeometry(0.982, 0.012, 0.982), new T.MeshStandardMaterial({ roughness: 0.93 }), 16 * 18)
  const tileMatrix = new T.Matrix4()
  for (let col = 0; col < 16; col++) {
    for (let row = 0; row < 18; row++) {
      const index = col * 18 + row
      tiles.setMatrixAt(index, tileMatrix.makeTranslation(col - 7.5, 0.027, row - 9.5))
      tiles.setColorAt(index, new T.Color([0xc7beaa, 0xd4cbb9, 0xcfc5b1][(col * 7 + row * 5) % 3]))
    }
  }
  tiles.receiveShadow = true
  root.add(tiles)

  box(root, palette.plaster, 0, 2.45, -10, 16, 4.9, 0.27)
  box(root, palette.teal, 0, 0.57, -9.83, 15.9, 1.13, 0.07)
  box(root, palette.plaster, -7.95, 0.66, -1, 0.24, 1.32, 18)
  box(root, palette.plaster, -7.95, 4.43, -1, 0.24, 0.95, 18)
  for (const z of [-9.65, -5.1, -0.55, 4, 7.85]) {
    box(root, palette.plaster, -7.95, 2.62, z, 0.24, 2.63, 0.5)
  }
  for (const z of [-7.4, -2.82, 1.74, 5.93]) {
    const width = z > 5 ? 3.35 : 4.05
    box(root, palette.dark, -7.82, 1.33, z, 0.21, 0.12, width)
    box(root, palette.dark, -7.82, 2.65, z, 0.12, 0.065, width)
    box(root, palette.dark, -7.82, 2.62, z, 0.12, 2.55, 0.072)
  }
  box(root, palette.plaster, 0, 4.82, -9.22, 16, 0.23, 1.5)
  box(root, palette.plaster, -7.22, 4.82, -0.83, 1.5, 0.23, 15.35)
  box(root, palette.plaster, 7.9, 2.3, -8.15, 0.22, 4.6, 3.55)
  box(root, palette.wood, 4.25, 1.42, -9.81, 1.85, 2.76, 0.11)
  box(root, palette.dark, 3.63, 1.38, -9.72, 0.085, 0.22, 0.09)
  sign(root, ['TOKO LOKAL', 'GROCERY & PANTRY'], -1.4, 3.88, -9.83, 6.0, 1.1)

  shelves(b, root, -1.9, -9.15, 6.7, 2.65, 4)
  shelves(b, root, -4.45, -3.25, 3.7, 1.52, 3, Math.PI / 2)
  shelves(b, root, 3.92, -3.46, 4.2, 1.68, 3, -Math.PI / 2)
  shelves(b, root, 4.65, 1.3, 3.4, 1.37, 2, -Math.PI / 2)
  box(root, palette.teal, -3.9, 0.55, 3.9, 2.85, 1.1, 1.35)
  box(root, palette.lightWood, -3.9, 1.13, 3.9, 3.04, 0.14, 1.49)
  box(root, palette.dark, -3.59, 1.3, 4.0, 0.56, 0.25, 0.38).rotation.x = -0.27
  box(root, palette.cream, -4.61, 1.24, 3.7, 0.38, 0.14, 0.34)
  for (let i = 0; i < 9; i++) {
    box(root, i % 2 ? palette.wood : palette.lightWood, -5.06 + i * 0.29, 0.55, 4.6, 0.17, 0.91, 0.025, false)
  }
  box(root, palette.red, 6.35, 0.055, 5.87, 2.6, 0.03, 2.1, false)
  for (let i = 0; i < 7; i++) {
    const x = 5.43 + i * 0.31
    box(root, palette.cream, x, 0.076, 5.87, 0.2, 0.009, 0.2, false).rotation.y = Math.PI / 4
  }
  b.mesh(root, 'cylinder', palette.red, 6.65, 0.28, -5.52, 0.72, 0.56, 0.72)
  tree(root, 6.65, -5.52, 1.65)
  // Exterior scenery is visible through the actual window openings in the CCTV feed.
  box(root, palette.ground, -10.1, -0.2, -1.2, 3.9, 0.26, 17.5, false)
  for (const z of [-6.3, -1.7, 4.3]) tree(root, -10.4, z, 1.9)
  box(root, palette.plaster, -6.97, 2.19, 7.25, 0.21, 4.4, 0.31)
  box(root, palette.dark, -6.32, 4.22, 7.2, 1.25, 0.16, 0.22)

  // Keep the complete room in the CCTV image and expose the interior in the orbit view.
  for (const mesh of [
    box(root, palette.plaster, 0, 4.98, -1, 16, 0.20, 18, false),
    box(root, palette.plaster, 7.95, 2.45, 0.78, 0.22, 4.9, 14.48, false),
    box(root, palette.plaster, 0, 2.45, 8, 16, 4.9, 0.24, false),
    box(root, palette.teal, 7.79, 0.58, 0.78, 0.07, 1.15, 14.48, false),
    box(root, palette.wood, 6.65, 1.43, 7.84, 1.85, 2.84, 0.11, false),
  ]) mesh.layers.set(3)
  return [[-3.8, 4.65, -4.1], [3.5, 4.65, 2.3]] as const
}

function car(b: Builder, root: T.Group, x: number, z: number, color: number, angle: number) {
  const group = new T.Group()
  group.position.set(x, 0, z)
  group.rotation.y = angle
  root.add(group)
  const { box, mesh, sign } = b
  box(group, color, 0, 0.56, 0, 1.85, 0.57, 3.75)
  box(group, color, 0, 0.84, -0.08, 1.72, 0.16, 3.43)
  box(group, palette.ink, 0, 1.06, -0.18, 1.53, 0.45, 1.88)
  box(group, color, 0, 1.31, -0.18, 1.49, 0.13, 1.48)
  box(group, palette.glass, 0, 1.06, 0.79, 1.37, 0.30, 0.058).rotation.x = -0.3
  for (const side of [-1, 1]) {
    box(group, palette.steel, side * 0.78, 1.066, -0.21, 0.028, 0.26, 1.52)
    box(group, color, side * 0.8, 1.065, -0.15, 0.04, 0.31, 0.11)
    for (const end of [-1, 1]) {
      mesh(group, 'cylinder', palette.ink, side * 0.91, 0.33, end * 1.15, 0.65, 0.23, 0.65).rotation.z = Math.PI / 2
      mesh(group, 'cylinder', palette.concrete, side * 1.04, 0.33, end * 1.15, 0.36, 0.035, 0.36).rotation.z = Math.PI / 2
    }
    box(group, palette.cream, side * 0.65, 0.65, 1.889, 0.29, 0.13, 0.027)
    box(group, palette.red, side * 0.65, 0.65, -1.889, 0.29, 0.14, 0.03)
  }
  sign(group, ['L 4218'], 0, 0.48, 1.892, 0.38, 0.13, '#252a26', '#dddacb')
}

function outdoor(b: Builder, root: T.Group) {
  const { box, sign, tree } = b
  box(root, palette.dark, 0, -0.4, 0, 24.2, 0.69, 31.7)
  box(root, palette.asphalt, 0, -0.064, 0, 24, 0.15, 31.5, false)
  box(root, palette.concrete, 0, 0.11, -11.95, 23.9, 0.22, 4.5)
  box(root, palette.plaster, 0, 2.65, -14, 23.9, 5.3, 2.4)
  box(root, palette.teal, 0, 3.75, -12.74, 23.8, 1.15, 0.11)
  box(root, palette.dark, 0, 5.32, -14, 24.1, 0.18, 2.65)
  box(root, palette.wood, -2.4, 2.77, -11.95, 10.1, 0.22, 2.0)
  sign(root, ['TOKO LOKAL', 'ENTRY  /  PARKING'], -2.5, 3.77, -12.66, 7.2, 0.76)
  for (const x of [-9.25, -6.7, -4.15, -1.6, 0.95, 3.5, 6.05, 8.6]) {
    box(root, palette.dark, x, 1.49, -12.75, 2.22, 2.53, 0.17)
    box(root, palette.glass, x, 1.56, -12.65, 1.95, 2.24, 0.075)
    box(root, palette.teal, x, 1.55, -12.6, 0.053, 2.23, 0.05)
    box(root, palette.cream, x, 2.25, -12.6, 1.93, 0.07, 0.045)
  }
  for (const side of [-1, 1]) {
    const x = side * 11
    box(root, palette.ground, x, 0.077, 1.6, 1.87, 0.19, 23.4)
    box(root, palette.concrete, x - side * 0.95, 0.085, 1.6, 0.13, 0.19, 23.4)
    for (const z of [-8.2, 0.3, 8.1]) tree(root, x, z, 3.1 + (z > 0 ? 0.4 : 0))
    for (const z of [-6.9, -3.75, -0.6, 2.55, 5.7, 8.85, 12]) {
      box(root, palette.cream, side * 7.75, 0.027, z, 4.45, 0.027, 0.105, false)
    }
    box(root, palette.cream, side * 5.52, 0.027, 2.55, 0.09, 0.027, 18.9, false)
  }
  for (let i = 0; i < 8; i++) box(root, palette.cream, -4.55 + i * 1.25, 0.027, -9.1, 0.64, 0.027, 2.2, false)
  for (let i = 0; i < 5; i++) box(root, palette.yellow, 0, 0.026, 1.5 + 2.75 * i, 0.105, 0.027, 1.31, false)
  car(b, root, 7.8, -5.35, 0x9b5542, -Math.PI / 2)
  car(b, root, 7.75, 1.0, 0x889b8e, -Math.PI / 2)
  car(b, root, -7.8, -5.4, 0xb1a46c, Math.PI / 2)
  for (const x of [-5.05, -3.9, 3.9, 5.05]) {
    b.mesh(root, 'cylinder', palette.yellow, x, 0.56, -8.0, 0.17, 1.1, 0.17)
    b.mesh(root, 'cylinder', palette.ink, x, 0.77, -8.0, 0.18, 0.14, 0.18)
  }
  b.mesh(root, 'cylinder', palette.dark, -8.3, 2.6, 13.12, 0.21, 5.2, 0.21)
  b.mesh(root, 'cylinder', palette.concrete, -8.3, 0.23, 13.12, 0.66, 0.46, 0.66)
  sign(root, ['P', 'PARKING'], 9.7, 2.2, -8.5, 0.86, 1.0).rotation.y = -0.25
  return [[-7, 4.65, -7.1], [7, 4.65, 5.5]] as const
}

function batchStaticMeshes(root: T.Group) {
  const batches = new Map<string, T.Mesh[]>()
  root.updateMatrixWorld(true)
  root.traverse((object) => {
    if (!(object instanceof T.Mesh) || object instanceof T.InstancedMesh || !(object.material instanceof T.MeshStandardMaterial) || object.material.map) return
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
