import {
  clamp, clockTextWithSeconds, createSettings, daylightAt, detailLevels, focalForFov, fovBounds, fovForLens, imaging,
  ezvizC6n, resolutions, resolveProfile, scenarios, sceneWidth, verticalFov,
  type ProfileOverrides, type Scenario, type Settings,
} from './model.ts'
import { cameras } from './cameras.ts'
import { layout } from './layout.ts'
import { Studio } from './studio.ts'
import { mountGuide } from './guide.ts'

const formats = new Intl.NumberFormat('en', { maximumFractionDigits: 1, minimumFractionDigits: 1 })
const integer = new Intl.NumberFormat('en', { maximumFractionDigits: 0 })

export function mountCctvDemo(root: HTMLElement, profileOverride: ProfileOverrides = ezvizC6n) {
  const preset = cameras.find((camera) => camera.id === profileOverride.id)
  const profile = resolveProfile(preset ?? profileOverride)
  const sizes: { width: number; height: number }[] = preset ? resolutions.filter(({ width, height }) =>
    width <= profile.resolution.width && height <= profile.resolution.height) : [...resolutions]
  if (preset && !sizes.some(({ width, height }) => width === profile.resolution.width && height === profile.resolution.height)) {
    sizes.push(profile.resolution)
  }
  const initialSettings = () => createSettings(profile, preset?.nightVision === 'White light', preset?.verticalFov)
  let state = initialSettings()
  root.innerHTML = layout(preset, sizes)
  const get = <E extends HTMLElement = HTMLElement>(id: string) => root.querySelector<E>(`#${id}`)!
  const text = (id: string, value: string) => { get(id).textContent = value }
  const control = (id: string) => get<HTMLInputElement | HTMLSelectElement>(id)
  const check = (id: string) => get<HTMLInputElement>(id)
  text('current-profile', profile.name)
  const spots = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-spot]'))
  const environments = ['indoor', 'outdoor'] as const satisfies readonly Scenario[]
  let studio: Studio
  try {
    studio = new Studio(get('scene'), get<HTMLCanvasElement>('feed'), state, spots, preset?.body)
  } catch (error) {
    console.error(error)
    root.innerHTML = '<section class="fallback"><h1>Simulasi CCTV</h1><p>Aktifkan akselerasi grafis dan WebGL 2 di browser untuk membuka simulasi.</p><button class="primary" type="button" data-back-to-product>Kembali ke detail kamera</button></section>'
    return () => { root.replaceChildren() }
  }

  const events = new AbortController()
  const options = { signal: events.signal }
  const on = (id: string, type: string, event: () => void) => get(id).addEventListener(type, event, options)
  if (preset?.secondaryLens) {
    const upperLens = preset.secondaryLens
    on('camera-lens', 'change', () => {
      state.upperLens = control('camera-lens').value === 'upper'
      const optics = state.upperLens ? upperLens : preset
      Object.assign(state, optics.lens, { verticalFov: optics.verticalFov, pan: 0, tilt: 0 })
      update()
    })
  }
  if (preset?.whiteLightRange !== undefined) {
    const whiteLightRange = preset.whiteLightRange ?? preset.imaging.irRange
    on('night-light', 'change', () => {
      state.whiteLight = control('night-light').value === 'white'
      state.irRange = state.whiteLight ? whiteLightRange : preset.imaging.irRange
      update()
    })
  }
  for (const scenario of environments) {
    on(`environment-${scenario}`, 'click', () => {
      if (state.scenario === scenario) return
      state.scenario = scenario
      state.distance = clamp(state.distance, scenarios[scenario].minDistance, scenarios[scenario].maxDistance)
      update()
    })
  }
  spots.forEach((button, index) => button.addEventListener('click', () => {
    state.spot = index
    update()
  }, options))
  const ranges = new Map<string, () => number>()
  const field = (id: string, read: () => number, set: (value: number) => void) => {
    ranges.set(id, read)
    on(id, 'input', () => {
      set(Number(control(id).value))
      update()
    })
  }
  const sliders = {
    ...(!preset ? { sensitivity: 'minLux', gain: 'gainDb', 'wdr-level': 'wdr', 'ir-range': 'irRange', 'ir-intensity': 'irIntensity' } as const : {}),
    daylight: 'daylight', 'artificial-level': 'artificialLevel', warmth: 'warmth', distance: 'distance', pan: 'pan', tilt: 'tilt',
  } as const
  for (const [id, key] of Object.entries(sliders)) field(id, () => state[key], (v) => { state[key] = v })

  const switches = {
    ...(!preset ? { infrared: 'irEnabled', wdr: 'wdrEnabled' } as const : {}),
    artificial: 'artificial', moving: 'moving', 'show-fov': 'showFov',
  } as const
  for (const [id, key] of Object.entries(switches)) {
    on(id, 'change', () => {
      state[key] = check(id).checked
      if (key === 'wdrEnabled' && state.wdrEnabled && state.wdr === 0) state.wdr = 65
      update()
    })
  }

  const numericSelect = (id: string, value: number, unit: (v: number) => string) => {
    const picker = get<HTMLSelectElement>(id)
    const old = picker.querySelector<HTMLOptionElement>('[data-custom]')
    if (old && old.value !== String(value)) old.remove()
    if (!Array.from(picker.options).some((item) => item.value === String(value))) {
      const custom = new Option(unit(value), String(value))
      custom.dataset.custom = ''
      picker.add(custom)
    }
    picker.value = String(value)
  }

  if (!preset) {
    field('fov', () => fovForLens(state.sensorWidthMm, state.focalLengthMm), (v) => { state.focalLengthMm = clamp(focalForFov(state.sensorWidthMm, v), 1.8, 18) })
    field('focal', () => state.focalLengthMm, (v) => { state.focalLengthMm = v })
    field('sensor', () => state.sensorWidthMm, (v) => { state.sensorWidthMm = v })
    for (const key of ['aperture', 'shutter', 'fps'] as const) {
      on(key, 'change', () => { state[key] = Number(control(key).value); update() })
    }
    on('lens-type', 'change', () => { state.type = control('lens-type').value as Settings['type']; update() })
    on('day-night', 'change', () => { state.mode = control('day-night').value as Settings['mode']; update() })
    on('output', 'change', () => { state.output = control('output').value as Settings['output']; update() })
  }
  on('resolution', 'change', () => {
    const size = sizes[Number(control('resolution').value)]
    if (size) Object.assign(state, size)
    update()
  })
  const millisecondsPerSimulatedSecond = 100
  let clockTick = performance.now()
  const setTime = (minutes: number) => {
    state.minutes = minutes
    clockTick = performance.now()
    update()
  }
  for (const id of ['hour', 'minute']) on(id, 'change', () => setTime(Number(control('hour').value) * 60 + Number(control('minute').value)))
  root.querySelectorAll<HTMLButtonElement>('[data-time]').forEach((item) => item.addEventListener('click', () => setTime(Number(item.dataset.time)), options))
  on('play', 'click', () => {
    state.playing = !state.playing
    clockTick = performance.now()
    update()
  })
  const clock = window.setInterval(() => {
    if (!state.playing) return
    const elapsedSeconds = Math.floor((performance.now() - clockTick) / millisecondsPerSimulatedSecond)
    if (elapsedSeconds < 1) return
    clockTick += elapsedSeconds * millisecondsPerSimulatedSecond
    const previousMinute = Math.floor(state.minutes)
    state.minutes = ((Math.round(state.minutes * 60) + elapsedSeconds) % 86400) / 60
    if (Math.floor(state.minutes) !== previousMinute) update()
    else updateClock()
  }, millisecondsPerSimulatedSecond)
  on('reset-cctv', 'click', () => { state.pan = 0; state.tilt = 0; update() })
  on('reset', 'click', () => {
    state = initialSettings()
    setTime(state.minutes)
  })

  const resizeMap = get<HTMLButtonElement>('resize-map')
  const roomMap = get('room-map')
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let mapAnimation: Animation | undefined
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) mapAnimation?.cancel()
  }, options)
  on('resize-map', 'click', () => {
    const before = reducedMotion.matches ? undefined : roomMap.getBoundingClientRect()
    mapAnimation?.cancel()
    const expanded = roomMap.classList.toggle('map-expanded')
    resizeMap.setAttribute('aria-expanded', String(expanded))
    resizeMap.setAttribute('aria-label', expanded ? 'Perkecil peta' : 'Perbesar peta')
    if (before) {
      // Apply the final layout once, then animate from the current on-screen size.
      const after = roomMap.getBoundingClientRect()
      const scaleX = before.width / after.width
      const scaleY = before.height / after.height
      if (scaleX !== 1 || scaleY !== 1) {
        mapAnimation = roomMap.animate(
          [{ transform: `scale(${scaleX}, ${scaleY})` }, { transform: 'none' }],
          { duration: 240, easing: 'cubic-bezier(.22, 1, .36, 1)' },
        )
      }
    }
  })

  const drawer = get<HTMLDialogElement>('settings')
  const openSettings = get<HTMLButtonElement>('open-settings')
  on('open-settings', 'click', () => {
    drawer.showModal()
    openSettings.setAttribute('aria-expanded', 'true')
  })
  on('close-settings', 'click', () => drawer.close())
  on('settings', 'close', () => {
    if (drawer.open) return
    openSettings.setAttribute('aria-expanded', 'false')
    openSettings.focus()
  })
  drawer.addEventListener('click', (event) => {
    if (event.target === drawer) drawer.close()
  }, options)

  const fullScreen = get<HTMLButtonElement>('expand')
  const feedPanel = get('feed-panel')
  function syncExpand() {
    const expanded = document.fullscreenElement === feedPanel || feedPanel.classList.contains('expanded')
    fullScreen.title = expanded ? 'Keluar dari layar penuh' : 'Tampilkan CCTV layar penuh'
    fullScreen.setAttribute('aria-label', fullScreen.title)
    fullScreen.setAttribute('aria-pressed', String(expanded))
  }
  function toggleExpanded() {
    feedPanel.classList.toggle('expanded')
    syncExpand()
  }
  on('expand', 'click', () => {
    if (document.fullscreenElement === feedPanel) void document.exitFullscreen()
    else if (feedPanel.classList.contains('expanded')) toggleExpanded()
    else if (feedPanel.requestFullscreen) void feedPanel.requestFullscreen().catch(toggleExpanded)
    else toggleExpanded()
  })
  document.addEventListener('fullscreenchange', syncExpand, options)
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !drawer.open && !guide.isOpen() && feedPanel.classList.contains('expanded')) toggleExpanded()
  }, options)
  syncExpand()

  function updateClock() {
    const time = clockTextWithSeconds(Math.round(state.minutes * 60))
    const display = get<HTMLTimeElement>('feed-time')
    display.textContent = time
    display.dateTime = time
    const image = imaging(state, daylightAt(state.minutes))
    text('feed-mode', image.infrared ? 'IR MONO' : image.whiteLight ? 'WHITE LIGHT' : image.mono ? 'MONOCHROME' : 'COLOR')
  }

  function update() {
    const site = scenarios[state.scenario]
    const mapTitle = state.scenario === 'indoor' ? 'Peta ruangan' : 'Peta area'
    if (get('map-title').textContent !== mapTitle) text('map-title', mapTitle)
    for (const scenario of environments) get(`environment-${scenario}`).setAttribute('aria-pressed', String(state.scenario === scenario))
    spots.forEach((button, index) => button.setAttribute('aria-pressed', String(index === state.spot)))
    const aspect = state.width / state.height
    const fov = fovForLens(state.sensorWidthMm, state.focalLengthMm)
    const width = sceneWidth(state.distance, fov)
    const ppm = state.width / width
    const current = detailLevels.filter((level) => ppm >= level.ppm).at(-1)
    const size = sizes.findIndex((item) => item.width === state.width && item.height === state.height)
    text('feed-res', `${state.width} × ${state.height}`)
    text('feed-fps', `${state.fps} FPS`)
    text('feed-fov', `${formats.format(fov)}° HFOV`)
    updateClock()
    text('play', state.playing ? 'Ⅱ Jeda' : '▶ Putar')
    get('play').setAttribute('aria-pressed', String(state.playing))
    control('hour').value = String(Math.floor(state.minutes / 60))
    control('minute').value = String(Math.floor(state.minutes) % 60)
    get('fov-legend').hidden = !state.showFov

    numericSelect('resolution', size, () => `${state.width} × ${state.height}`)
    if (preset) {
      text('preset-lens', `Fixed ${state.focalLengthMm} mm F/${state.aperture.toFixed(1)}`)
      text('preset-coverage', `${Number(fov.toFixed(1))}° horizontal · ${Number(state.verticalFov!.toFixed(1))}° vertikal`)
      if (preset.whiteLightRange !== undefined) control('night-light').value = state.whiteLight ? 'white' : 'ir'
      if (preset.secondaryLens) {
        control('camera-lens').value = state.upperLens ? 'upper' : 'lower'
        const optics = state.upperLens ? preset.secondaryLens : preset
        for (const key of ['pan', 'tilt'] as const) {
          const slider = check(key)
          const limits = optics[key]
          slider.disabled = !limits
          slider.min = String(limits?.[0] ?? 0)
          slider.max = String(limits?.[1] ?? 0)
        }
      }
    }
    if (!preset) {
      numericSelect('fps', state.fps, (v) => `${v} fps`)
      numericSelect('aperture', state.aperture, (v) => `F/${v}`)
      numericSelect('shutter', state.shutter, (v) => `1/${v} s`)
      control('lens-type').value = state.type
      control('day-night').value = state.mode
      control('output').value = state.output
      control('fov').disabled = state.type === 'fixed'
      control('wdr-level').disabled = !state.wdrEnabled
      control('ir-range').disabled = !state.irEnabled
      control('ir-intensity').disabled = !state.irEnabled
      const [minFov, maxFov] = fovBounds(state.sensorWidthMm)
      check('fov').min = String(minFov)
      check('fov').max = String(maxFov)
    }
    control('artificial-level').disabled = !state.artificial
    control('warmth').disabled = !state.artificial
    check('distance').min = String(site.minDistance)
    check('distance').max = String(site.maxDistance)
    for (const [id, read] of ranges) {
      const item = check(id)
      item.value = String(read())
      const span = Number(item.max) - Number(item.min)
      item.style.setProperty('--fill', span ? `${(Number(item.value) - Number(item.min)) / span * 100}%` : '0%')
    }
    for (const [id, key] of Object.entries(switches)) check(id).checked = state[key]

    if (!preset) {
      text('fov-value', `${formats.format(fov)}°`)
      text('vertical-fov', `Vertical FOV ${formats.format(verticalFov(fov, aspect))}°`)
      text('focal-value', `${state.focalLengthMm.toFixed(2)} mm`)
      text('sensor-value', `${state.sensorWidthMm.toFixed(2)} mm`)
      text('sensitivity-value', `${state.minLux.toFixed(3)} lx`)
      text('gain-value', `${state.gainDb} dB`)
      text('ir-range-value', `${state.irRange} m`)
      for (const id of ['wdr-level', 'ir-intensity']) text(`${id}-value`, `${control(id).value}%`)
    }
    text('warmth-value', `${state.warmth} K`)
    text('distance-value', `${formats.format(state.distance)} m`)
    text('pan-value', `${state.pan}°`)
    text('tilt-value', `${state.tilt}°`)
    for (const id of ['daylight', 'artificial-level']) text(`${id}-value`, `${control(id).value}%`)
    for (const id of ranges.keys()) control(id).setAttribute('aria-valuetext', get(`${id}-value`).textContent!)
    text('metric-depth', formats.format(state.distance))
    text('metric-width', formats.format(width))
    text('metric-density', integer.format(ppm))
    text('metric-ir', String(state.irRange))
    text('detail-result', current ? `Tingkat detail ${current.name}` : 'Di bawah tingkat detail Overview')
    studio.setSettings(state)
  }

  update()
  const guide = mountGuide(root, events.signal)
  guide.openIfFirstVisit()
  return () => {
    events.abort()
    mapAnimation?.cancel()
    window.clearInterval(clock)
    studio.dispose()
    root.replaceChildren()
  }
}
