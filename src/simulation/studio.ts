import * as T from 'three'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import { cameraSpots, captureSize, clamp, daylightAt, fovForLens, imaging, rad, timeDelta, verticalFov, type CameraBody, type Scenario, type Settings } from './model.ts'
import { buildScenario, disposeScenario } from './scenes.ts'

const darkSky = new T.Color(0x121d29)
const eveningSky = new T.Color(0xdfa476)
const daySky = new T.Color(0xa5c1c1)
const board = new T.Color(0x20313d)
const warmSun = new T.Color(0xffa668)
const whiteSun = new T.Color(0xfff5de)
const coolLamp = new T.Color(0xd9edff)
const nightZenith = new T.Color(0x050a14)
const dayZenith = new T.Color(0x4f86c2)
const eveningZenith = new T.Color(0x3b4d7a)
const white = new T.Color(0xffffff)
const nightCloud = new T.Color(0x1b2431)

const skyShader = {
  uniforms: {
    zenith: { value: new T.Color() }, horizon: { value: new T.Color() }, ground: { value: new T.Color() },
    cloudColor: { value: new T.Color() }, sunColor: { value: new T.Color() },
    sunDirection: { value: new T.Vector3(0, 1, 0) }, night: { value: 0 }, sunGlow: { value: 0 },
  },
  vertexShader: `
    varying vec3 direction;
    void main() {
      direction = position;
      vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      gl_Position = clip.xyww;
    }`,
  fragmentShader: `
    varying vec3 direction;
    uniform vec3 zenith, horizon, ground, cloudColor, sunColor, sunDirection;
    uniform float night, sunGlow;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    float fbm(vec2 p) {
      float value = 0.0, amplitude = 0.5;
      for (int i = 0; i < 5; i++) { value += amplitude * noise(p); p *= 2.03; amplitude *= 0.5; }
      return value;
    }
    void main() {
      vec3 d = normalize(direction);
      float h = d.y;
      vec3 color = h > 0.0 ? mix(horizon, zenith, pow(clamp(h, 0.0, 1.0), 0.6)) : mix(horizon, ground, clamp(-h * 5.0, 0.0, 1.0));
      if (h > 0.0) {
        vec2 plane = d.xz / (h + 0.12);
        float cover = smoothstep(0.5, 0.82, fbm(plane * 0.55 + 4.1)) * clamp(h * 6.0, 0.0, 1.0);
        float sun = max(dot(d, normalize(sunDirection)), 0.0);
        color += sunColor * (pow(sun, 900.0) * 6.0 + pow(sun, 10.0) * 0.22) * sunGlow * (1.0 - cover);
        color = mix(color, cloudColor, cover * 0.88);
        vec2 cell = floor(plane * 60.0);
        float star = step(0.9965, hash(cell)) * night * (1.0 - cover) * clamp(h * 3.0, 0.0, 1.0);
        color += vec3(star * 0.8);
      }
      gl_FragColor = vec4(color, 1.0);
      #include <colorspace_fragment>
    }`,
}

const feedShader = {
  uniforms: {
    frame: { value: null as T.Texture | null }, trail: { value: null as T.Texture | null },
    blur: { value: 0 }, exposure: { value: 1 }, noise: { value: 0 }, wdr: { value: 0 },
    mono: { value: 0 }, seed: { value: 0 }, raster: { value: new T.Vector2() },
  },
  vertexShader: `
    varying vec2 texel;
    void main() {
      texel = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }`,
  fragmentShader: `
    varying vec2 texel;
    uniform sampler2D frame, trail;
    uniform float blur, exposure, noise, wdr, mono, seed;
    uniform vec2 raster;

    void main() {
      vec3 signal = mix(texture2D(frame, texel).rgb, texture2D(trail, texel).rgb, blur) * exposure;
      float light = dot(signal, vec3(0.2126, 0.7152, 0.0722));
      vec3 compressed = signal / (1.0 + 0.82 * light);
      compressed *= 1.0 + 1.15 / (1.0 + 7.0 * light);
      signal = mix(signal, compressed, wdr);
      signal = mix(signal, vec3(dot(signal, vec3(0.2126, 0.7152, 0.0722))), mono);
      vec2 pixel = floor(texel * raster);
      float grain = fract(sin(dot(pixel + seed, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      gl_FragColor = vec4(max(vec3(0.0), signal + grain * noise), 1.0);
      #include <colorspace_fragment>
    }`,
}

export class Studio {
  readonly world = new T.Scene()
  private readonly overview = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 80)
  readonly cctv = new T.PerspectiveCamera(48, 16 / 9, 0.16, 80)
  readonly renderer: T.WebGLRenderer
  private readonly feedRenderer: T.WebGLRenderer
  private readonly warmth = new T.Color()
  private readonly ambient = new T.HemisphereLight(0xd9eaf5, 0x867665, 1)
  private readonly sun = new T.DirectionalLight(0xfff3d7, 2)
  private readonly ir = new T.SpotLight(0xf4faff, 0, 12, 0.62, 0.47, 2)
  private readonly windowFill = new T.HemisphereLight(0xfff9ef, 0x7c705c, 0)
  private readonly currentFrame = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType })
  private readonly previousFrame = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType })
  private readonly output = new T.Scene()
  private readonly outputCamera = new T.Camera()
  private readonly outputQuad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ ...feedShader, uniforms: T.UniformsUtils.clone(feedShader.uniforms) }))
  private readonly frustumPoints = new Float32Array(16 * 3)
  private readonly frustumGeometry = new LineSegmentsGeometry().setPositions(this.frustumPoints)
  private readonly frustum = new LineSegments2(this.frustumGeometry, new LineMaterial({ color: 0xf5c878, linewidth: 3, transparent: true, opacity: 0.86, depthTest: false, depthWrite: false }))
  private readonly sky = new T.Mesh(new T.SphereGeometry(40, 32, 16), new T.ShaderMaterial({
    ...skyShader, uniforms: T.UniformsUtils.clone(skyShader.uniforms), side: T.BackSide, depthWrite: false,
  }))
  private readonly haze = new T.Fog(0xa5c1c1, 30, 110)
  private readonly grid = new T.GridHelper(100, 100, 0x526774, 0x3b4b55)
  private readonly mainBackground = new T.Color()
  private readonly feedBackground = new T.Color()
  private readonly direction = new T.Vector3()
  private readonly targetDirection = new T.Vector3()
  private readonly cameraHome = new T.Vector3()
  private readonly opticalEuler = new T.Euler(0, 0, 0, 'YXZ')
  private readonly observer: ResizeObserver
  private site?: ReturnType<typeof buildScenario>
  private mounts = cameraSpots('indoor')
  private scenario?: Scenario
  private shownMinutes: number
  private lastFrame = 0
  private nextCapture = -Infinity
  private mapNeedsResize = true
  private dirty = true
  private request = 0
  private seed = 0
  private nextShadow = 0
  private feedShadowsDirty = true
  private projectionKey = ''
  private motionTime = 0
  private settings: Settings
  private disposed = false

  constructor(private readonly view: HTMLElement, feed: HTMLCanvasElement, settings: Settings,
    private readonly spotButtons: readonly HTMLButtonElement[], private readonly body?: CameraBody) {
    this.settings = settings
    this.shownMinutes = settings.minutes
    this.renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    try {
      this.feedRenderer = new T.WebGLRenderer({ canvas: feed, powerPreference: 'high-performance' })
    } catch (error) {
      this.renderer.dispose()
      this.renderer.forceContextLoss()
      throw error
    }
    if (!this.feedRenderer.extensions.has('EXT_color_buffer_float')) {
      this.currentFrame.texture.type = T.UnsignedByteType
      this.previousFrame.texture.type = T.UnsignedByteType
    }
    this.feedRenderer.shadowMap.enabled = true
    this.feedRenderer.shadowMap.type = T.PCFShadowMap
    this.feedRenderer.shadowMap.autoUpdate = false
    this.renderer.domElement.setAttribute('aria-hidden', 'true')
    view.prepend(this.renderer.domElement)
    this.overview.up.set(0, 0, -1)
    this.overview.layers.enable(1)
    this.cctv.layers.enable(2)
    this.cctv.layers.enable(3)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(1024, 1024)
    Object.assign(this.sun.shadow.camera, { left: -23, right: 23, bottom: -21, top: 21, near: 0.5, far: 86 })
    this.sun.shadow.bias = -0.00028
    this.sun.shadow.normalBias = 0.035
    this.ir.layers.set(2)
    this.grid.position.y = -0.75
    this.grid.layers.set(1)
    Object.assign(this.grid.material, { transparent: true, opacity: 0.30, depthWrite: false })
    this.frustum.frustumCulled = false
    this.frustum.renderOrder = 1
    this.frustum.layers.set(1)
    this.outputQuad.frustumCulled = false
    // The sky only exists in the CCTV feed (layer 3), never on the top-down map.
    this.sky.layers.set(3)
    this.sky.frustumCulled = false
    this.sky.renderOrder = -1
    this.output.add(this.outputQuad)
    this.world.add(this.ambient, this.sun, this.sun.target, this.windowFill, this.ir, this.ir.target, this.grid, this.frustum, this.sky)
    this.observer = new ResizeObserver(() => { this.mapNeedsResize = true })
    this.observer.observe(view)
    this.setSettings(settings)
    this.request = requestAnimationFrame(this.render)
  }

  setSettings(settings: Settings) {
    this.settings = settings
    if (this.scenario !== settings.scenario) {
      if (this.site) {
        this.world.remove(this.site.root)
        this.site.bulbs.forEach(({ lamp }) => lamp.dispose())
        disposeScenario(this.site.root)
      }
      this.site = buildScenario(settings.scenario, this.body)
      this.world.add(this.site.root)
      this.scenario = settings.scenario
      this.mounts = cameraSpots(settings.scenario)
      this.mapNeedsResize = true
    }
    this.dirty = true
  }

  private resizeMap() {
    this.mapNeedsResize = false
    const width = Math.max(1, this.view.clientWidth)
    const height = Math.max(1, this.view.clientHeight)
    const scale = Math.min(devicePixelRatio || 1, 1.5)
    this.renderer.setSize(Math.round(width * scale), Math.round(height * scale), false)
    this.frustum.material.linewidth = 3 * scale
    const outdoor = this.scenario === 'outdoor'
    const center = outdoor ? 0 : -1
    const span = Math.max(outdoor ? 17 : 10, (outdoor ? 13 : 9) * height / width)
    this.overview.position.set(0, 34, center)
    this.overview.lookAt(0, 0, center)
    Object.assign(this.overview, { left: -span * width / height, right: span * width / height, top: span, bottom: -span })
    this.overview.updateProjectionMatrix()
    const marker = new T.Vector3()
    this.mounts.forEach(({ x, y, z }, index) => {
      marker.set(x, y, z).project(this.overview)
      this.spotButtons[index].style.setProperty('--spot-x', `${(1 + marker.x) * 50}%`)
      this.spotButtons[index].style.setProperty('--spot-y', `${(1 - marker.y) * 50}%`)
    })
  }

  private updateCamera(s: Settings) {
    const location = this.mounts[s.spot]
    const { rig, target } = this.site!
    this.cameraHome.set(location.x, location.y + (s.upperLens ? 0.41 : 0), location.z)
    this.cctv.position.copy(this.cameraHome)
    rig.position.set(location.x, location.y, location.z)
    const horizontal = fovForLens(s.sensorWidthMm, s.focalLengthMm)
    this.opticalEuler.set(rad(location.pitch + s.tilt), -rad(location.yaw + s.pan), 0)
    this.cctv.quaternion.setFromEuler(this.opticalEuler)
    this.cctv.getWorldDirection(this.direction)
    rig.quaternion.copy(this.cctv.quaternion)
    this.frustum.position.copy(this.cctv.position)
    this.frustum.quaternion.copy(this.cctv.quaternion)
    this.frustum.visible = s.showFov

    const baseYaw = rad(location.yaw)
    const basePitch = rad(location.pitch)
    this.targetDirection.set(Math.sin(baseYaw), 0, -Math.cos(baseYaw))
    const horizontalDistance = (s.distance - (this.cameraHome.y - 1.43) * -Math.sin(basePitch)) / Math.cos(basePitch)
    target.position.copy(this.cameraHome).addScaledVector(this.targetDirection, horizontalDistance)
    target.position.y = 0
    target.rotation.y = -baseYaw

    this.ir.position.copy(this.cctv.position)
    this.ir.target.position.copy(this.cctv.position).add(this.direction)
    this.ir.angle = Math.min(1.35, rad(horizontal / 2 + 5))
    this.ir.distance = s.irRange
    const vertical = s.verticalFov ?? verticalFov(horizontal, s.width / s.height)
    const key = `${s.width}/${s.height}/${horizontal}/${vertical}/${s.scenario}`
    if (key === this.projectionKey) return
    this.projectionKey = key
    const horizontalSlope = Math.tan(rad(horizontal / 2))
    const verticalSlope = Math.tan(rad(vertical / 2))
    this.cctv.aspect = horizontalSlope / verticalSlope
    this.cctv.fov = vertical
    this.cctv.updateProjectionMatrix()
    const [width, height] = captureSize(s.width, s.height, this.feedRenderer.capabilities.maxTextureSize)
    if (this.currentFrame.width !== width || this.currentFrame.height !== height) {
      this.currentFrame.setSize(width, height)
      this.previousFrame.setSize(width, height)
      this.feedRenderer.setSize(width, height, false)
      this.outputQuad.material.uniforms.raster.value.set(width, height)
    }
    const length = s.scenario === 'indoor' ? 8 : 13
    const x = length * horizontalSlope
    const y = length * verticalSlope
    const origin = [0, 0, 0]
    const points = [[-x, -y, -length], [x, -y, -length], [x, y, -length], [-x, y, -length]]
    for (let i = 0; i < 4; i++) {
      this.frustumPoints.set([...origin, ...points[i], ...points[i], ...points[(i + 1) % 4]], i * 12)
    }
    const start = this.frustumGeometry.attributes.instanceStart as T.InterleavedBufferAttribute
    start.data.needsUpdate = true
  }

  private updateLighting(s: Settings, light: ReturnType<typeof daylightAt>) {
    const outdoor = s.scenario === 'outdoor'
    const level = s.daylight / 100
    const natural = light.sun * level
    const sky = light.twilight * level
    const artificial = s.artificial ? s.artificialLevel / 100 : 0
    const lampPower = artificial * (outdoor ? 1 - light.sun * 0.98 : 1)
    this.feedBackground.copy(darkSky).lerp(eveningSky, sky * (1 - light.sun)).lerp(daySky, natural)
    this.mainBackground.copy(board).lerp(this.feedBackground, outdoor ? 0.53 : 0.12)
    this.updateSky(light, natural, sky, outdoor)
    this.ambient.intensity = outdoor ? 0.10 + sky * 1.15 : 0.05 + sky * 0.19
    this.sun.color.copy(whiteSun).lerp(warmSun, light.warm * 0.84)
    this.sun.intensity = natural * (outdoor ? 2.45 : 1.85)
    this.sun.position.set(
      outdoor ? -28 * Math.cos(light.phase) - 4 : -27,
      2.5 + 30 * Math.max(0, light.altitude),
      outdoor ? 13 + 14 * Math.sin(light.phase) : 14 * Math.cos(light.phase),
    )
    this.windowFill.intensity = outdoor ? 0.045 + lampPower * 0.1 : sky * 0.33 + lampPower * 0.31
    const warmth = this.warmth.setHex(0xffc086).lerp(coolLamp, (s.warmth - 2700) / 3800)
    this.windowFill.color.copy(warmth).lerp(whiteSun, 0.45)
    for (const { lamp, lens } of this.site!.bulbs) {
      lamp.intensity = lampPower * (outdoor ? 65 : 48)
      lamp.color.copy(warmth)
      lens.material.emissive.copy(warmth)
      lens.material.emissiveIntensity = lampPower * 1.7
    }
  }

  private updateSky(light: ReturnType<typeof daylightAt>, natural: number, twilight: number, outdoor: boolean) {
    const u = this.sky.material.uniforms
    const evening = twilight * (1 - light.sun)
    u.horizon.value.copy(this.feedBackground).lerp(white, natural * 0.18)
    u.zenith.value.copy(nightZenith).lerp(eveningZenith, evening).lerp(dayZenith, natural)
    u.ground.value.copy(u.horizon.value).multiplyScalar(0.55)
    u.cloudColor.value.copy(nightCloud).lerp(eveningSky, evening * 0.8).lerp(white, natural * 0.92)
    u.sunColor.value.copy(this.sun.color)
    u.sunDirection.value.copy(this.sun.position).normalize()
    u.sunGlow.value = clamp(natural + evening * 0.6)
    u.night.value = clamp(1 - twilight * 1.6)
    this.haze.color.copy(u.horizon.value)
    this.haze.near = outdoor ? 26 : 16
    this.haze.far = outdoor ? 120 : 90
  }

  private move(t: number) {
    const { mover } = this.site!
    const outdoor = this.scenario === 'outdoor'
    mover.position.set(Math.sin(t * 1.53) * (outdoor ? 4.3 : 2.85) + (outdoor ? -0.6 : -0.8), 0, outdoor ? 2.15 : -2.05)
  }

  private capture(look: ReturnType<typeof imaging>) {
    const r = this.feedRenderer
    this.world.background = this.feedBackground
    this.world.fog = this.haze
    this.sky.position.copy(this.cctv.position)
    this.ir.intensity = look.infrared || look.whiteLight ? this.settings.irIntensity * 1.75 : 0
    this.ir.color.setHex(look.whiteLight ? 0xffefce : 0xf4faff)
    r.shadowMap.needsUpdate = this.feedShadowsDirty
    this.feedShadowsDirty = false
    r.setRenderTarget(this.currentFrame)
    r.render(this.world, this.cctv)

    const blur = this.settings.moving ? 0.48 * clamp((100 / this.settings.shutter - 1) / 2) : 0
    if (blur > 0.02) {
      // Sample the moving prop earlier in the shutter interval while keeping the rest of the scene still.
      // shortcut: two temporal samples with shared shadows, use per-object velocity for many animated props.
      this.move(this.motionTime - 2.3 / this.settings.shutter)
      r.setRenderTarget(this.previousFrame)
      r.render(this.world, this.cctv)
      this.move(this.motionTime)
    }
    const u = this.outputQuad.material.uniforms
    u.frame.value = this.currentFrame.texture
    u.trail.value = blur > 0.02 ? this.previousFrame.texture : this.currentFrame.texture
    u.blur.value = blur
    u.exposure.value = look.exposure
    u.wdr.value = this.settings.wdrEnabled ? this.settings.wdr / 100 : 0
    u.mono.value = look.mono ? 1 : 0
    u.noise.value = look.noise
    u.seed.value = this.seed++ % 491
    r.setRenderTarget(null)
    r.render(this.output, this.outputCamera)
    this.world.fog = null
    this.ir.intensity = 0
  }

  private render = (now: number) => {
    if (this.disposed) return
    this.request = requestAnimationFrame(this.render)
    const s = this.settings
    const delta = this.lastFrame ? Math.min(0.1, (now - this.lastFrame) / 1000) : 0
    this.lastFrame = now
    if (s.moving) this.motionTime += delta
    const previousMinutes = this.shownMinutes
    const change = timeDelta(previousMinutes, s.minutes)
    const transitioning = Math.abs(change) > 0.05
    this.shownMinutes = transitioning ? (this.shownMinutes + change * (1 - Math.exp(-delta * 8)) + 1440) % 1440 : s.minutes
    const light = daylightAt(this.shownMinutes)
    const mapResized = this.mapNeedsResize
    if (mapResized) this.resizeMap()
    if (this.dirty) this.updateCamera(s)
    if (s.moving || this.dirty) this.move(this.motionTime)
    const timeChanged = this.shownMinutes !== previousMinutes
    if (this.dirty || timeChanged) this.updateLighting(s, light)
    if (this.dirty || ((timeChanged || s.moving) && now >= this.nextShadow)) {
      this.feedShadowsDirty = true
      this.nextShadow = now + 72
    }
    if (this.dirty || mapResized) {
      this.world.background = this.mainBackground
      const ambient = this.ambient.intensity
      this.ambient.intensity = 1.6
      this.renderer.render(this.world, this.overview)
      this.ambient.intensity = ambient
    }
    const interval = 1000 / s.fps
    if (this.dirty || now >= this.nextCapture - 0.75) {
      this.capture(imaging(s, light))
      this.nextCapture = this.dirty || now - this.nextCapture > interval * 2 ? now + interval : this.nextCapture + interval
      this.dirty = false
    }
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.request)
    this.observer.disconnect()
    this.renderer.domElement.remove()
    if (this.site) {
      this.site.bulbs.forEach(({ lamp }) => lamp.dispose())
      disposeScenario(this.site.root)
    }
    this.sun.dispose()
    this.ir.dispose()
    this.frustumGeometry.dispose()
    this.frustum.material.dispose()
    this.grid.dispose()
    this.sky.geometry.dispose()
    this.sky.material.dispose()
    this.currentFrame.dispose()
    this.previousFrame.dispose()
    this.outputQuad.geometry.dispose()
    this.outputQuad.material.dispose()
    for (const renderer of [this.renderer, this.feedRenderer]) {
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }
}
