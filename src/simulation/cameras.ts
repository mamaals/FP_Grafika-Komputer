import { ezvizC6n, ezvizH8c, rad, verticalFov, type CameraBody, type CameraPreset, type Scenario } from './model.ts'

type Video = [width: number, height: number, fps: number]
type Optics = [focalLength: number, aperture: number, horizontalFov: number, verticalFov?: number]
type NightVision = [mode: string, range: number, whiteLightRange?: number | null]
type Specs = Partial<Pick<CameraPreset, 'pan' | 'tilt' | 'note' | 'previewFps' | 'secondaryLens'>> & { minLux?: number; wdr?: number }

const hd: Video = [1920, 1080, 30]
const mp3: Video = [2304, 1296, 30]
const mp5: Video = [2880, 1620, 30]
const analog3k: Video = [2960, 1665, 20]
const cmos = (size: string) => `${size}-inch progressive scan CMOS`
const ir = (range: number): NightVision => ['IR', range]
const hybrid = (range: number, whiteLightRange: number | null = range): NightVision => ['IR', range, whiteLightRange]
const outdoorPan = { pan: ezvizH8c.pan, tilt: ezvizH8c.tilt }

function lensSpecs([focalLengthMm, aperture, horizontal, vertical]: Optics, aspect = 16 / 9) {
  return {
    lens: { type: 'fixed' as const, focalLengthMm, aperture, sensorWidthMm: 2 * focalLengthMm * Math.tan(rad(horizontal / 2)) },
    verticalFov: vertical ?? verticalFov(horizontal, aspect),
  }
}

function preset(name: string, scenario: Scenario, body: CameraBody, video: Video, optics: Optics,
  sensor: string, [nightVision, irRange, whiteLightRange]: NightVision, specs: Specs = {}): CameraPreset {
  const [width, height, fps] = video
  const { minLux, wdr = 0, pan = [-55, 55], tilt = [-35, 25], ...labels } = specs
  return {
    id: name.toLowerCase().replaceAll(' ', '-'),
    name, scenario, body, resolution: { width, height, fps },
    ...lensSpecs(optics, width / height),
    imaging: { irRange, wdr, ...(minLux === undefined ? {} : { minLux }) },
    sensor, nightVision, whiteLightRange, pan, tilt, ...labels,
  }
}

const analog = { wdr: 45, minLux: 0.02 }
const lowLight = { wdr: 45, minLux: 0.01 }
const unverified = { previewFps: true, note: 'Hardware specs are unverified. This feed uses generic simulation settings.' }

// Source: Spesifikasi_Lengkap_34_Kamera_CCTV.xlsx, Kamera and Detail spek.
export const cameras: readonly CameraPreset[] = [
  preset('EZVIZ H1C', 'indoor', 'compact', hd, [2.8, 2.2, 91, 50], cmos('1/3'), ir(10), { minLux: 0.5, previewFps: true }),
  ezvizC6n,
  preset('EZVIZ H6C 3MP', 'indoor', 'pan-tilt', mp3, [4, 1.6, 82, 48], cmos('1/2.7'), ir(10), {
    pan: ezvizC6n.pan, tilt: ezvizC6n.tilt, wdr: 45, previewFps: true, note: 'Uses the H6c Pro 2K reference. The exact SKU is unconfirmed.',
  }),
  preset('EZVIZ H6C 5MP', 'indoor', 'pan-tilt', mp5, [4, 1.6, 88, 46], cmos('1/3'), ir(10), {
    pan: ezvizC6n.pan, tilt: ezvizC6n.tilt, wdr: 45, previewFps: true, note: 'Uses the H6c G1 3K reference. The exact SKU is unconfirmed.',
  }),
  preset('EZVIZ H3C Color', 'outdoor', 'bullet', hd, [4, 2, 82], cmos('1/2.7'), hybrid(30, 15), lowLight),
  ezvizH8c,
  preset('EZVIZ H8C 4MP', 'outdoor', 'pan-tilt', [2560, 1440, 30], [4, 1.6, 89, 46], cmos('1/3'), hybrid(30), {
    ...outdoorPan, minLux: 0.5, wdr: 45,
  }),
  preset('EZVIZ H8C 4G', 'outdoor', 'pan-tilt', mp3, [4, 1.6, 86, 46], cmos('1/2.8'), hybrid(30, null), {
    ...outdoorPan, minLux: 0.5, wdr: 45,
  }),
  preset('EZVIZ H9C Dual 3+3MP', 'outdoor', 'dual', [2304, 1296, 15], [6, 1.6, 55, 28], cmos('1/2.7'), hybrid(30), {
    ...outdoorPan, minLux: 0.5, wdr: 45, secondaryLens: lensSpecs([2.8, 1.6, 108, 56]),
  }),
  preset('EZVIZ H9C Dual 5+5MP', 'outdoor', 'dual', [2880, 1620, 15], [6, 1.6, 56, 29], cmos('1/2.7'), hybrid(30), {
    ...outdoorPan, minLux: 0.5, wdr: 45, secondaryLens: lensSpecs([2.8, 1.6, 110, 58]),
  }),
  preset('IMOU Ranger 2 3MP', 'indoor', 'pan-tilt', mp3, [3.6, 2, 83, 46], cmos('1/2.8'), ir(10), {
    pan: [-177, 178], tilt: [-5, 80], note: 'The simulator estimates the aperture at F/2.0.',
  }),
  preset('IMOU Bullet 3MP', 'indoor', 'bullet', [2304, 1296, 20], [2.8, 2, 100, 54], cmos('1/3.2'), ir(30), {
    note: 'Uses the outdoor Bullet 2C reference with an estimated F/2.0 aperture. The exact SKU is unconfirmed.',
  }),
  preset('IMOU Cruiser SC 3MP', 'outdoor', 'pan-tilt', [2304, 1296, 20], [3.6, 1.6, 78, 41], cmos('1/3'), hybrid(30), {
    pan: [-177, 178], tilt: [0, 90],
  }),
  // Use the lens-specific FOV in IMOU's 6 MP datasheet instead of the spliced FOV.
  preset('IMOU Cruiser Dual 2 3+3MP', 'outdoor', 'dual', [2304, 1296, 15], [3.6, 1.6, 80, 43], cmos('1/3'), hybrid(30), {
    pan: [-177, 178], tilt: [0, 90], secondaryLens: { ...lensSpecs([3.6, 1.6, 80, 43]), pan: [-130, 130], tilt: [0, 25] },
  }),
  preset('Hikvision DS-2CE16D0T-EXLPF', 'outdoor', 'bullet', hd, [2.8, 2.2, 97, 54], '2 MP CMOS', hybrid(20), analog),
  preset('Hikvision DS-2CE76D0T-EXLPF', 'indoor', 'turret', hd, [2.8, 2.2, 97, 54], '2 MP CMOS', hybrid(20), analog),
  preset('Hikvision DS-2CE16K0T-EXLPF', 'outdoor', 'bullet', analog3k, [2.8, 2.2, 101, 64], '3K CMOS', hybrid(20), analog),
  preset('Hikvision DS-2CE76K0T-EXLPF', 'indoor', 'turret', analog3k, [2.8, 2.2, 101, 64], '3K CMOS', hybrid(20), analog),
  preset('Hikvision DS-2CE16K0T-LPTS', 'outdoor', 'bullet', [2960, 1665, 25], [2.8, 1.6, 105, 62], '3K CMOS', hybrid(25, 20), lowLight),
  preset('Hikvision DS-2CE72KF0T-LPTS', 'indoor', 'turret', [2960, 1664, 25], [2.8, 1, 105, 62.5], '3K CMOS', hybrid(30, 20), {
    minLux: 0.001, wdr: 45, note: 'Rated for both environments. Defaults to the original Indoor listing.',
  }),
  preset('Hikvision DS-2CE10KF0T-LPFS', 'outdoor', 'bullet', analog3k, [2.8, 1, 105, 60], '3K CMOS', hybrid(20), { minLux: 0.001, wdr: 45 }),
  preset('Hikvision DS-2CE70KF0T-LPFS', 'indoor', 'turret', analog3k, [2.8, 1, 105, 60], '3K CMOS', hybrid(20), { minLux: 0.001, wdr: 45 }),
  preset('Hikvision DS-2CD1021G0-I', 'outdoor', 'bullet', hd, [2.8, 2.2, 94, 51], cmos('1/2.9'), ir(20), lowLight),
  preset('Hikvision DS-2CD1121G0-I', 'indoor', 'dome', hd, [2.8, 2.2, 101, 56], cmos('1/2.9'), ir(20), lowLight),
  preset('HiLook THC-T120-PC', 'indoor', 'turret', hd, [2.8, 2, 96.5, 48.9], '2 MP CMOS', ir(20), analog),
  preset('HiLook THC-B120-PC', 'outdoor', 'bullet', hd, [2.8, 2, 96.5, 48.9], '2 MP CMOS', ir(20), analog),
  preset('HiLook THC-T120-PS', 'indoor', 'turret', hd, [2.8, 2, 106.4, 57.9], '2 MP CMOS', ir(20), lowLight),
  preset('HiLook THC-B120-PS', 'outdoor', 'bullet', hd, [2.8, 2, 106.4, 57.9], '2 MP CMOS', ir(25), lowLight),
  preset('HiLook THC-T127-P', 'indoor', 'turret', hd, [2.8, 1.6, 109, 57], '2 MP CMOS', ['White light', 20], lowLight),
  preset('HiLook THC-B127-P', 'outdoor', 'bullet', hd, [2.8, 1.6, 109, 57], '2 MP CMOS', ['White light', 20], lowLight),
  preset('Dahua DH-HAC-B1A21-U', 'outdoor', 'bullet', hd, [2.8, 2, 100, 54], '2 MP CMOS', ['Smart IR', 30], analog),
  preset('Dahua DH-HAC-T1A21-U', 'indoor', 'turret', hd, [2.8, 2, 100, 54], '2 MP CMOS', ['Smart IR', 25], analog),
  preset('AHD CAM A018 L', 'outdoor', 'bullet', hd, [3.6, 2, 77], 'Unverified', ir(12), unverified),
  preset('AHD CAM A016 L', 'indoor', 'turret', hd, [3.6, 2, 77], 'Unverified', ir(12), unverified),
]
