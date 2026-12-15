import { guideMarkup } from './guide.ts'
import { clockText, frameRates, scenarios, spotLabels, twoDigits, type CameraPreset } from './model.ts'

export const option = (value: number | string, label = String(value)) => `<option value="${value}">${label}</option>`
const button = (id: string, label: string, css = 'button') => `<button type="button" id="${id}" class="${css}">${label}</button>`
const select = (id: string, label: string, options: string) => `<label class="select-field"><span>${label}</span><select id="${id}">${options}</select></label>`
const range = (id: string, label: string, min: number, max: number, step = 1) => `
  <div class="range-field">
    <label for="${id}">${label}</label><output id="${id}-value" for="${id}"></output>
    <input type="range" id="${id}" min="${min}" max="${max}" step="${step}">
  </div>`
const toggle = (id: string, label: string) => `
  <label class="switch-field"><span>${label}</span><input id="${id}" type="checkbox" role="switch"><span class="switch" aria-hidden="true"></span></label>`
const metric = (id: string, label: string, unit: string) => `
  <div class="metric"><dt>${label}</dt><dd><span id="${id}"></span> <small>${unit}</small></dd></div>`
const group = (title: string, body: string, open = false) => `
  <details class="control-group" ${open ? 'open' : ''}><summary>${title}</summary>
    <div class="fields">${body}</div>
  </details>`
const spec = (label: string, value: string) => `<div><dt>${label}</dt><dd>${value}</dd></div>`

const controls = (preset: CameraPreset | undefined, sizes: readonly { width: number; height: number }[]) => `
  ${group('Video dan optik', `
    ${select('resolution', preset ? 'Resolusi simulasi' : 'Resolution', sizes.map(({ width, height }, i) => option(i, `${width} × ${height}`)).join(''))}
    ${preset ? `
      ${preset.secondaryLens ? select('camera-lens', 'Lensa kamera',
        option('lower', 'Lensa bawah (pan-tilt)') + option('upper', 'Lensa atas (tetap)')) : ''}
      <dl class="camera-specs">
        ${spec('Laju bingkai', preset.previewFps ? `${preset.resolution.fps} fps simulation` : `Up to ${preset.resolution.fps} fps${preset.adaptiveFps ? ' Adaptive' : ''}`)}
        ${spec('Lensa', '<span id="preset-lens"></span>')}
        ${spec('Bidang pandang', '<span id="preset-coverage"></span>')}
        ${spec('Sensor', preset.sensor)}
      </dl>
      ${preset.note ? `<p class="hint">${preset.note}</p>` : ''}
    ` : `
    ${select('fps', 'Laju bingkai', frameRates.map((fps) => option(fps, `${fps} fps`)).join(''))}
    ${range('fov', 'Horizontal FOV', 18, 130, 0.1)}
    <p class="hint" id="vertical-fov"></p>
    ${select('lens-type', 'Lens type', option('varifocal', 'Varifocal') + option('fixed', 'Fixed'))}
    ${range('focal', 'Focal length', 1.8, 18, 0.01)}
    ${range('sensor', 'Effective sensor width', 3.2, 13.2, 0.01)}
    `}
  `, true)}
  ${group('Pengaturan gambar', preset ? `
    ${preset.whiteLightRange !== undefined ? select('night-light', 'Pencahayaan malam',
      option('ir', 'Inframerah monokrom') + option('white', 'Lampu putih berwarna')) : ''}
    <dl class="camera-specs">
      ${preset.adaptiveFps ? spec('Shutter', 'Adaptive') + spec('Day / night', 'Automatic IR-cut filter') : ''}
      ${spec('Penglihatan malam', `${preset.nightVision} Up to ${preset.imaging.irRange} m`)}
      ${preset.whiteLightRange !== undefined ? spec('Penglihatan malam berwarna', preset.whiteLightRange === null
        ? 'White light Range unspecified' : `White light Up to ${preset.whiteLightRange} m`) : ''}
      ${preset.imaging.minLux === undefined ? '' : spec('Pencahayaan minimum', `${preset.imaging.minLux} lx`)}
      ${preset.imaging.wdr ? spec('Rentang dinamis lebar', 'Digital WDR') : ''}
    </dl>
  ` : `
    ${range('sensitivity', 'Pencahayaan minimum', 0.001, 1, 0.001)}
    ${select('aperture', 'Aperture', [1, 1.2, 1.4, 1.8, 2, 2.8, 4, 5.6, 8].map((n) => option(n, `F/${n.toFixed(1)}`)).join(''))}
    ${select('shutter', 'Shutter speed', [25, 30, 50, 60, 100, 250, 500, 1000].map((n) => option(n, `1/${n} s`)).join(''))}
    ${range('gain', 'Gain', 0, 30)}
    ${toggle('wdr', 'Rentang dinamis lebar')}
    ${range('wdr-level', 'WDR strength', 0, 100)}
    ${select('day-night', 'Day / night mode', option('auto', 'Automatic') + option('day', 'Day') + option('night', 'Night'))}
    ${select('output', 'Image output', option('color', 'Color in day mode') + option('mono', 'Monochrome'))}
    ${toggle('infrared', 'IR illumination')}
    ${range('ir-range', 'Jangkauan IR', 2, 35)}
    ${range('ir-intensity', 'IR intensity', 0, 100)}
  `)}
  ${group('Simulasi lingkungan', `
    ${range('daylight', 'Cahaya alami', 0, 150)}
    ${toggle('artificial', 'Lampu buatan')}
    ${range('artificial-level', 'Intensitas lampu', 0, 100)}
    ${range('warmth', 'Suhu warna', 2700, 6500, 100)}
  `)}
  ${group('Waktu simulasi', `
    <div class="time-fields">
      ${select('hour', 'Jam', Array.from({ length: 24 }, (_, n) => option(n, twoDigits(n))).join(''))}
      ${select('minute', 'Menit', Array.from({ length: 60 }, (_, n) => option(n, twoDigits(n))).join(''))}
      ${button('play', '▶ Putar', 'button play')}
    </div>
    <div class="presets" aria-label="Pilihan waktu">
      ${[360, 720, 1080, 1320].map((minute) => `<button type="button" data-time="${minute}">${clockText(minute)}</button>`).join('')}
    </div>
  `, true)}
  ${group('Target dan jarak', `
    ${range('distance', 'Jarak target', 3, 15, 0.1)}
    ${toggle('moving', 'Troli bergerak')}
  `)}
  ${group('Orientasi kamera', `
    ${range('pan', preset && !['pan-tilt', 'dual'].includes(preset.body) ? 'Geser horizontal dudukan' : 'Geser horizontal', preset?.pan[0] ?? -55, preset?.pan[1] ?? 55)}
    ${range('tilt', preset && !['pan-tilt', 'dual'].includes(preset.body) ? 'Geser vertikal dudukan' : 'Geser vertikal', preset?.tilt[0] ?? -35, preset?.tilt[1] ?? 25)}
    ${toggle('show-fov', 'Tampilkan bidang pandang')}
    ${button('reset-cctv', 'Atur ulang orientasi kamera')}
  `)}
`

export const layout = (preset: CameraPreset | undefined, sizes: readonly { width: number; height: number }[]) => `
  <section class="live-view" id="feed-panel" aria-labelledby="current-profile">
    <div class="monitor">
      <canvas id="feed" role="img" aria-label="Simulasi tayangan kamera CCTV"></canvas>
    </div>
    <header class="view-header">
      <div class="view-camera">
        <button type="button" id="back-to-product" class="icon-button" data-back-to-product aria-label="Kembali ke detail kamera"><span class="back-icon" aria-hidden="true"></span></button>
        <div id="environment-toggle" class="environment-toggle" role="group" aria-label="Lingkungan simulasi">
          ${Object.entries(scenarios).map(([id, site]) => `<button type="button" id="environment-${id}" aria-pressed="false">${site.label}</button>`).join('')}
        </div>
        <h1 id="current-profile"></h1>
      </div>
      <div class="view-actions">
        <button id="open-guide" class="icon-button" type="button" aria-label="Buka panduan simulasi" title="Panduan simulasi" aria-controls="sim-guide" aria-haspopup="dialog" aria-expanded="false"><span class="guide-icon" aria-hidden="true">?</span></button>
        <button id="expand" class="icon-button" type="button"><span aria-hidden="true" class="fullscreen-icon"></span></button>
        <button id="open-settings" class="icon-button" type="button" aria-label="Buka pengaturan kamera" aria-controls="settings" aria-haspopup="dialog" aria-expanded="false"><span class="menu-icon" aria-hidden="true"></span></button>
      </div>
    </header>
    <figure class="room-map" id="room-map">
      <figcaption>
        <span id="map-title"></span>
        <button id="resize-map" class="icon-button" type="button" aria-label="Perbesar peta" aria-controls="scene" aria-expanded="false"><span class="map-size-icon" aria-hidden="true"></span></button>
      </figcaption>
      <div id="scene" class="scene" role="group" aria-label="Posisi pemasangan kamera">
        ${spotLabels.map((label, index) => `<button type="button" class="mount-spot" data-spot="${index}" aria-label="${label}" aria-pressed="false" title="${label}"></button>`).join('')}
      </div>
      <div class="map-legend"><span class="map-dot" aria-hidden="true"></span><span id="camera-marker">Kamera</span><abbr id="fov-legend" title="Bidang pandang">FOV</abbr></div>
    </figure>
    <div id="feed-info" class="feed-info" aria-label="Informasi tayangan">
      <div class="feed-time"><time id="feed-time"></time><span id="feed-mode"></span></div>
      <div class="feed-specs"><span id="feed-res"></span><span id="feed-fps"></span><span id="feed-fov"></span></div>
    </div>
    <dialog id="settings" class="settings" aria-labelledby="settings-title">
      <header class="settings-header">
        <h2 id="settings-title">Pengaturan kamera</h2>
        <button id="close-settings" class="icon-button" type="button" aria-label="Tutup pengaturan kamera" autofocus>×</button>
      </header>
      <div class="settings-body">
        ${controls(preset, sizes)}
        ${group('Detail target', `
          <dl class="metrics">
            ${metric('metric-depth', 'Jarak target', 'm')}
            ${metric('metric-width', 'Lebar area', 'm')}
            ${metric('metric-density', 'Kerapatan piksel', 'px/m')}
            ${metric('metric-ir', preset?.nightVision === 'White light' || preset?.whiteLightRange !== undefined ? 'Jangkauan lampu malam' : 'Jangkauan IR', 'm')}
          </dl>
          <p class="detail-result" id="detail-result"></p>
        `)}
      </div>
      <footer class="settings-footer">${button('reset', 'Atur ulang pengaturan')}</footer>
    </dialog>
  </section>
  ${guideMarkup()}`
