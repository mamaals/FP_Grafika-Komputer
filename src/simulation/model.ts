export const resolutions = [
  { width: 1280, height: 720 }, { width: 1920, height: 1080 },
  { width: 2560, height: 1440 }, { width: 3840, height: 2160 },
] as const
export const frameRates = [10, 15, 20, 25, 30, 60] as const
export type Scenario = 'indoor' | 'outdoor'
export type DayNight = 'auto' | 'day' | 'night'
export type Output = 'color' | 'mono'
export type CameraBody = 'compact' | 'pan-tilt' | 'bullet' | 'dual' | 'turret' | 'dome'

export interface CameraDemoProfile {
  id: string
  name: string
  scenario?: Scenario
  resolution: { width: number; height: number; fps: number }
  lens: { focalLengthMm: number; sensorWidthMm: number; type: 'fixed' | 'varifocal'; aperture: number }
  imaging: { minLux: number; shutter: number; gainDb: number; wdr: number; irRange: number; irIntensity: number }
}

export type ProfileOverrides = Partial<Pick<CameraDemoProfile, 'id' | 'name' | 'scenario'>> & {
  [Key in 'resolution' | 'lens' | 'imaging']?: Partial<CameraDemoProfile[Key]>
}

export type CameraPreset = Pick<CameraDemoProfile, 'id' | 'name' | 'scenario' | 'resolution' | 'lens'> & {
  imaging: Pick<CameraDemoProfile['imaging'], 'irRange' | 'wdr'> & Partial<Pick<CameraDemoProfile['imaging'], 'minLux'>>
  body: CameraBody
  sensor: string
  verticalFov: number
  secondaryLens?: Pick<CameraPreset, 'lens' | 'verticalFov'> & Partial<Pick<CameraPreset, 'pan' | 'tilt'>>
  nightVision: string
  whiteLightRange?: number | null
  previewFps?: boolean
  adaptiveFps?: boolean
  note?: string
  pan: readonly [number, number]
  tilt: readonly [number, number]
}

export const profiles: CameraDemoProfile[] = [
  {
    id: 'standard', name: 'General purpose',
    resolution: { ...resolutions[1], fps: 30 },
    lens: { focalLengthMm: 3.6, sensorWidthMm: 5.76, type: 'varifocal', aperture: 2 },
    imaging: { minLux: 0.05, shutter: 60, gainDb: 3, wdr: 0, irRange: 12, irIntensity: 75 },
  },
  {
    id: 'wide', name: 'Wide area',
    resolution: { ...resolutions[2], fps: 25 },
    lens: { focalLengthMm: 2.4, sensorWidthMm: 6.4, type: 'varifocal', aperture: 2.8 },
    imaging: { minLux: 0.08, shutter: 100, gainDb: 6, wdr: 45, irRange: 16, irIntensity: 75 },
  },
  {
    id: 'low-light', name: 'Low light',
    resolution: { ...resolutions[1], fps: 25 },
    lens: { focalLengthMm: 4, sensorWidthMm: 7.2, type: 'fixed', aperture: 1.4 },
    imaging: { minLux: 0.01, shutter: 30, gainDb: 9, wdr: 25, irRange: 22, irIntensity: 90 },
  },
]

export const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, n))
const inRange = (n: number, fallback: number, min: number, max: number) =>
  Number.isFinite(n) ? clamp(n, min, max) : fallback

export function resolveProfile(override: ProfileOverrides = {}): CameraDemoProfile {
  const base = profiles[0]
  const r = { ...base.resolution, ...override.resolution }
  const l = { ...base.lens, ...override.lens }
  const i = { ...base.imaging, ...override.imaging }
  return {
    id: override.id || 'custom', name: override.name || 'Configured camera',
    scenario: override.scenario === 'outdoor' ? 'outdoor' : 'indoor',
    resolution: {
      width: Math.round(inRange(r.width, base.resolution.width, 160, 7680)),
      height: Math.round(inRange(r.height, base.resolution.height, 90, 4320)),
      fps: Math.round(inRange(r.fps, base.resolution.fps, 1, 60)),
    },
    lens: {
      type: l.type === 'fixed' ? 'fixed' : 'varifocal',
      sensorWidthMm: inRange(l.sensorWidthMm, base.lens.sensorWidthMm, 3.2, 13.2),
      focalLengthMm: inRange(l.focalLengthMm, base.lens.focalLengthMm, 1.8, 18),
      aperture: inRange(l.aperture, base.lens.aperture, 1, 8),
    },
    imaging: {
      minLux: inRange(i.minLux, base.imaging.minLux, 0.001, 1),
      shutter: Math.round(inRange(i.shutter, base.imaging.shutter, 25, 1000)),
      gainDb: inRange(i.gainDb, base.imaging.gainDb, 0, 30),
      wdr: inRange(i.wdr, base.imaging.wdr, 0, 100),
      irRange: inRange(i.irRange, base.imaging.irRange, 2, 35),
      irIntensity: inRange(i.irIntensity, base.imaging.irIntensity, 0, 100),
    },
  }
}

export function createSettings(profile: CameraDemoProfile, whiteLight = false, verticalFov?: number) {
  const scenario = profile.scenario ?? 'indoor'
  return {
    width: profile.resolution.width, height: profile.resolution.height, fps: profile.resolution.fps,
    ...profile.lens, ...profile.imaging, verticalFov, upperLens: false,
    scenario, spot: 0, minutes: 865, playing: true,
    daylight: 100, artificial: true, artificialLevel: 65, warmth: 4000,
    mode: 'auto' as DayNight, output: 'color' as Output, irEnabled: true, whiteLight, wdrEnabled: profile.imaging.wdr > 0,
    pan: 0, tilt: 0, showFov: true, distance: scenarios[scenario].distance, moving: true,
  }
}

export type Settings = ReturnType<typeof createSettings>
export const scenarios = {
  indoor: { label: 'Indoor', name: 'Neighborhood shop', minDistance: 5, maxDistance: 15, distance: 8, mount: [-5.7, 4.2, 7] as const, north: -8.8, yaw: 26, pitch: -18 },
  outdoor: { label: 'Outdoor', name: 'Entrance & parking', minDistance: 7, maxDistance: 28, distance: 15, mount: [-8.3, 5.3, 13] as const, north: -11.2, yaw: 24, pitch: -13 },
}

export const spotLabels = ['Southwest corner', 'South midpoint', 'Southeast corner', 'East midpoint', 'Northeast corner', 'North midpoint', 'Northwest corner', 'West midpoint']

export function cameraSpots(scenario: Scenario) {
  const { mount: [west, y, south], north, yaw, pitch } = scenarios[scenario]
  const east = -west
  const middle = (north + south) / 2
  return [
    [west, south, yaw], [0, south, 0], [east, south, -yaw],
    [east, middle, -90], [east, north, yaw - 180], [0, north, 180],
    [west, north, 180 - yaw], [west, middle, 90],
  ].map(([x, z, yaw]) => ({ x, y, z, yaw, pitch }))
}

export const rad = (degrees: number) => degrees * Math.PI / 180
const deg = (radians: number) => radians * 180 / Math.PI
export const fovForLens = (sensor: number, focal: number) => deg(2 * Math.atan(sensor / (2 * focal)))
export const ezvizC6n = {
  id: 'ezviz-c6n',
  name: 'EZVIZ C6N',
  scenario: 'indoor',
  body: 'pan-tilt',
  adaptiveFps: true,
  resolution: { ...resolutions[1], fps: 15 },
  // The simulator derives an effective width from the published 75° horizontal FOV.
  lens: { type: 'fixed', focalLengthMm: 4, aperture: 2.4, sensorWidthMm: 8 * Math.tan(rad(75 / 2)) },
  imaging: { irRange: 10, wdr: 45 },
  sensor: '1/4-inch progressive scan CMOS',
  verticalFov: 45,
  nightVision: 'Smart IR',
  pan: [-170, 170],
  tilt: [-27, 28],
} satisfies CameraPreset

export const ezvizH8c = {
  id: 'ezviz-h8c',
  name: 'EZVIZ H8C',
  scenario: 'outdoor',
  body: 'pan-tilt',
  adaptiveFps: true,
  resolution: { ...resolutions[1], fps: 30 },
  lens: { type: 'fixed', focalLengthMm: 4, aperture: 2, sensorWidthMm: 8 * Math.tan(rad(89 / 2)) },
  imaging: { irRange: 30, wdr: 45, minLux: 0.5 },
  sensor: '1/3-inch progressive scan CMOS',
  verticalFov: 46,
  nightVision: 'IR',
  whiteLightRange: 30,
  pan: [-175, 175],
  tilt: [-40, 40],
} satisfies CameraPreset
export const focalForFov = (sensor: number, fov: number) => sensor / (2 * Math.tan(rad(fov) / 2))
export const verticalFov = (horizontal: number, aspect: number) => deg(2 * Math.atan(Math.tan(rad(horizontal) / 2) / aspect))
export const sceneWidth = (distance: number, fov: number) => 2 * distance * Math.tan(rad(fov) / 2)

export function fovBounds(sensor: number) {
  return [Math.floor(fovForLens(sensor, 18)), Math.ceil(fovForLens(sensor, 1.8))]
}

export const detailLevels = [
  { name: 'Overview', ppm: 20, explanation: 'Tell whether something is moving.' },
  { name: 'Outline', ppm: 40, explanation: 'See an object’s shape and direction of travel.' },
  { name: 'Discern', ppm: 80, explanation: 'Distinguish people, vehicles and animals.' },
  { name: 'Perceive', ppm: 125, explanation: 'See objects and follow their movements.' },
  { name: 'Characterize', ppm: 250, explanation: 'Describe gait, behavior or vehicle class.' },
  { name: 'Validate', ppm: 500, explanation: 'Verify a known person or read a plate.' },
  { name: 'Scrutinize', ppm: 1500, explanation: 'Inspect fine features for higher-confidence identification.' },
] as const

export function daylightAt(minutes: number) {
  const phase = (minutes - 360) / 1440 * Math.PI * 2
  const altitude = Math.sin(phase)
  return {
    phase, altitude,
    sun: clamp(altitude / 0.78),
    twilight: clamp((altitude + 0.16) / 0.30),
    warm: 1 - clamp(altitude / 0.42),
  }
}

export const timeDelta = (current: number, target: number) => ((target - current + 2160) % 1440) - 720
export const twoDigits = (n: number) => String(n).padStart(2, '0')
export const clockText = (minutes: number) => `${twoDigits(Math.floor(minutes / 60))}:${twoDigits(minutes % 60)}`
export const clockTextWithSeconds = (elapsedSeconds: number) =>
  `${clockText(Math.floor(elapsedSeconds / 60))}:${twoDigits(elapsedSeconds % 60)}`

export function imaging(settings: Settings, light: ReturnType<typeof daylightAt>) {
  const natural = (light.sun * 0.82 + light.twilight * 0.16) * settings.daylight / 100
  const artificial = settings.artificial ? settings.artificialLevel / 100 : 0
  const visible = settings.scenario === 'indoor' ? natural * 0.56 + artificial * 0.7 : natural + artificial * (1 - light.sun) * 0.22
  const night = settings.mode === 'night' || (settings.mode === 'auto' && visible < 0.13)
  const illuminator = night && settings.irEnabled && settings.irIntensity > 0
  const infrared = illuminator && !settings.whiteLight
  const whiteLight = illuminator && settings.whiteLight
  const exposure = (2 / settings.aperture) ** 2 * (60 / settings.shutter) * 10 ** (settings.gainDb / 20)
  const estimatedLux = visible ** 2 * 25 + (settings.scenario === 'outdoor' ? 0.013 : 0.003)
  const response = illuminator ? 1 : (estimatedLux / (estimatedLux + settings.minLux)) ** 0.65
  return {
    night, infrared, whiteLight, exposure: exposure * response * 0.95,
    noise: (settings.gainDb / 30) * (0.027 + 0.11 * (1 - clamp(visible))) + (1 - response) * 0.024,
    mono: (night && !whiteLight) || settings.output === 'mono',
  }
}

export function captureSize(width: number, height: number, textureLimit = 3840) {
  const scale = Math.min(1, Math.min(3840, textureLimit) / width, Math.min(2160, textureLimit) / height)
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))] as const
}
