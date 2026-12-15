// Spotlight walkthrough for the CCTV simulation, modelled on the showroom tour in src/ui.js.
// It lives inside the simulation root because the simulation runs in a modal <dialog> (top layer),
// where the page-level #tutorial-spotlight cannot be seen.

const STORAGE_KEY = 'provision_sim_guide_hidden'
const MARGIN = 12
const GAP = 16

type Shape = 'pill' | 'circle' | 'rect'
type Tone = 'accent' | 'gold'

interface GuideStep {
  target: string
  shape: Shape
  tone: Tone
  placement: 'top' | 'bottom'
  title: string
  text: string
}

export const GUIDE_STEPS: readonly GuideStep[] = [
  {
    target: 'environment-toggle', shape: 'pill', tone: 'accent', placement: 'bottom',
    title: 'Pilih lingkungan simulasi',
    text: 'Ganti antara Indoor (di dalam toko) dan Outdoor (pintu masuk dan parkiran) untuk melihat hasil kamera di dua kondisi pemasangan yang paling umum.',
  },
  {
    target: 'room-map', shape: 'rect', tone: 'accent', placement: 'top',
    title: 'Pindahkan posisi kamera',
    text: 'Klik titik di peta untuk memasang kamera di sudut atau sisi lain. Garis kuning menunjukkan bidang pandang (FOV) kamera dari atas.',
  },
  {
    target: 'resize-map', shape: 'circle', tone: 'gold', placement: 'top',
    title: 'Perbesar peta',
    text: 'Klik tombol ini untuk memperbesar peta agar posisi pemasangan dan area yang terekam lebih mudah dibaca.',
  },
  {
    target: 'feed-info', shape: 'rect', tone: 'accent', placement: 'top',
    title: 'Baca info tayangan',
    text: 'Jam simulasi, mode gambar (COLOR, IR MONO, atau WHITE LIGHT), resolusi, FPS, dan sudut pandang horizontal kamera tampil di sini seperti pada rekaman CCTV asli.',
  },
  {
    target: 'open-settings', shape: 'circle', tone: 'gold', placement: 'bottom',
    title: 'Atur kamera dan lingkungan',
    text: 'Buka pengaturan untuk mengubah jam (siang atau malam), cahaya alami, lampu, jarak target, dan arah pan atau tilt. Lihat kerapatan piksel di bagian Detail target.',
  },
  {
    target: 'expand', shape: 'circle', tone: 'accent', placement: 'bottom',
    title: 'Tampilkan layar penuh',
    text: 'Lihat tayangan CCTV memenuhi layar untuk memeriksa detail gambar. Tekan tombol yang sama atau Esc untuk keluar.',
  },
  {
    target: 'open-guide', shape: 'circle', tone: 'gold', placement: 'bottom',
    title: 'Buka panduan lagi',
    text: 'Klik ikon tanda tanya kapan saja untuk mengulang panduan simulasi ini.',
  },
  {
    target: 'back-to-product', shape: 'circle', tone: 'accent', placement: 'bottom',
    title: 'Kembali ke detail kamera',
    text: 'Selesai mencoba? Klik tombol kembali untuk melihat spesifikasi kamera atau memilih kamera lain dari katalog.',
  },
]

export const guideMarkup = () => `
  <div id="sim-guide" class="tutorial-spotlight sim-guide" role="dialog" aria-modal="true" aria-labelledby="sim-guide-title" aria-describedby="sim-guide-text" hidden>
    <div class="spotlight-backdrop" data-guide="backdrop" aria-hidden="true"></div>
    <div class="spotlight-ring" data-guide="ring" aria-hidden="true"></div>
    <div class="spotlight-card" data-guide="card" data-placement="bottom">
      <div class="tutorial-progress">
        <div class="tutorial-dots" data-guide="dots" role="tablist" aria-label="Langkah panduan simulasi">
          ${GUIDE_STEPS.map((_, i) => `<button type="button" role="tab" data-step="${i}" aria-selected="${i === 0}" aria-label="Langkah ${i + 1}"></button>`).join('')}
        </div>
        <span class="tutorial-counter" data-guide="counter"></span>
      </div>
      <div class="tutorial-copy">
        <h3 id="sim-guide-title"></h3>
        <p id="sim-guide-text"></p>
      </div>
      <div class="spotlight-footer">
        <label class="tutorial-remember">
          <input data-guide="hide-next" type="checkbox">
          <span>Jangan tampilkan lagi</span>
        </label>
        <div class="tutorial-actions">
          <button data-guide="skip" class="text-button" type="button">Lewati</button>
          <button data-guide="prev" class="tutorial-secondary" type="button">Sebelumnya</button>
          <button data-guide="next" class="primary" type="button">Lanjut</button>
        </div>
      </div>
    </div>
  </div>`

/** Clip path covering the viewport with a rounded-rectangle hole (even-odd fill). */
export function cutoutClipPath(left: number, top: number, width: number, height: number, radius: number) {
  const r = Math.min(radius, width / 2, height / 2)
  const corners = [
    [left + r, top + r, Math.PI], [left + width - r, top + r, Math.PI * 1.5],
    [left + width - r, top + height - r, 0], [left + r, top + height - r, Math.PI * 0.5],
  ] as const
  const points: string[] = []
  const segments = 8
  for (const [cx, cy, start] of corners) {
    for (let i = 0; i <= segments; i++) {
      const angle = start + (Math.PI / 2) * i / segments
      points.push(`${(cx + Math.cos(angle) * r).toFixed(1)}px ${(cy + Math.sin(angle) * r).toFixed(1)}px`)
    }
  }
  points.push(points[0])
  return `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${points.join(', ')})`
}

/** Ring geometry around a target rectangle for the given highlight shape. */
export function ringFor(rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>, shape: Shape) {
  if (shape === 'circle') {
    const size = Math.max(rect.width, rect.height) + 16
    return { left: rect.left + rect.width / 2 - size / 2, top: rect.top + rect.height / 2 - size / 2, width: size, height: size, radius: size / 2 }
  }
  const pad = shape === 'pill' ? 8 : 6
  const width = rect.width + pad * 2
  const height = rect.height + pad * 2
  return { left: rect.left - pad, top: rect.top - pad, width, height, radius: shape === 'pill' ? height / 2 : 14 }
}

function readHidden() {
  try { return localStorage.getItem(STORAGE_KEY) === '1' } catch { return false }
}

function writeHidden(hidden: boolean) {
  try {
    if (hidden) localStorage.setItem(STORAGE_KEY, '1')
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage can be unavailable in private or restricted modes; the guide still works.
  }
}

export function mountGuide(root: HTMLElement, signal: AbortSignal) {
  const guide = root.querySelector<HTMLElement>('#sim-guide')!
  const liveView = root.querySelector<HTMLElement>('#feed-panel')!
  const part = <E extends HTMLElement = HTMLElement>(name: string) => guide.querySelector<E>(`[data-guide="${name}"]`)!
  const backdrop = part('backdrop')
  const ring = part('ring')
  const card = part('card')
  const dots = part('dots')
  const counter = part('counter')
  const hideNext = part<HTMLInputElement>('hide-next')
  const skip = part<HTMLButtonElement>('skip')
  const prev = part<HTMLButtonElement>('prev')
  const next = part<HTMLButtonElement>('next')
  const title = guide.querySelector<HTMLElement>('#sim-guide-title')!
  const text = guide.querySelector<HTMLElement>('#sim-guide-text')!
  const opener = root.querySelector<HTMLButtonElement>('#open-guide')
  const options = { signal }
  let step = 0
  let frame = 0

  const isOpen = () => !guide.hidden

  function targetFor(config: GuideStep) {
    const element = root.querySelector<HTMLElement>(`#${config.target}`)
    if (!element || element.offsetParent === null) return null
    const rect = element.getBoundingClientRect()
    return rect.width && rect.height ? rect : null
  }

  function position() {
    const config = GUIDE_STEPS[step]
    const vw = window.innerWidth
    const vh = window.innerHeight
    const cardWidth = card.offsetWidth || Math.min(400, vw - MARGIN * 2)
    const cardHeight = card.offsetHeight || 220
    const rect = targetFor(config)
    if (!rect) {
      backdrop.style.clipPath = ''
      ring.hidden = true
      card.dataset.placement = 'center'
      card.style.left = `${Math.max(MARGIN, (vw - cardWidth) / 2)}px`
      card.style.top = `${Math.max(MARGIN, (vh - cardHeight) / 2)}px`
      return
    }
    const box = ringFor(rect, config.shape)
    ring.hidden = false
    ring.dataset.tone = config.tone
    Object.assign(ring.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, borderRadius: `${box.radius}px` })
    backdrop.style.clipPath = cutoutClipPath(box.left, box.top, box.width, box.height, box.radius)

    let placement = config.placement
    let top = placement === 'top' ? box.top - cardHeight - GAP : box.top + box.height + GAP
    if (placement === 'bottom' && top + cardHeight > vh - MARGIN) {
      placement = 'top'
      top = box.top - cardHeight - GAP
    } else if (placement === 'top' && top < MARGIN) {
      placement = 'bottom'
      top = box.top + box.height + GAP
    }
    const centerX = box.left + box.width / 2
    const left = Math.max(MARGIN, Math.min(centerX - cardWidth / 2, vw - cardWidth - MARGIN))
    card.dataset.placement = placement
    card.style.left = `${left}px`
    card.style.top = `${Math.max(MARGIN, Math.min(top, vh - cardHeight - MARGIN))}px`
    card.style.setProperty('--arrow-x', `${Math.max(24, Math.min(centerX - left, cardWidth - 24))}px`)
  }

  function schedulePosition() {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(position)
  }

  function setStep(value: number) {
    step = Math.max(0, Math.min(value, GUIDE_STEPS.length - 1))
    const config = GUIDE_STEPS[step]
    const last = step === GUIDE_STEPS.length - 1
    title.textContent = config.title
    text.textContent = config.text
    for (const dot of dots.querySelectorAll<HTMLButtonElement>('[data-step]')) {
      dot.setAttribute('aria-selected', String(Number(dot.dataset.step) === step))
    }
    counter.textContent = `Langkah ${step + 1} dari ${GUIDE_STEPS.length}`
    prev.hidden = step === 0
    skip.hidden = last
    next.textContent = last ? 'Mulai simulasi' : 'Lanjut'
    position()
    schedulePosition()
    next.focus({ preventScroll: true })
  }

  function open() {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
    liveView.classList.remove('expanded')
    hideNext.checked = readHidden()
    guide.hidden = false
    liveView.inert = true
    opener?.setAttribute('aria-expanded', 'true')
    setStep(0)
  }

  function close() {
    if (!isOpen()) return
    writeHidden(hideNext.checked)
    guide.hidden = true
    liveView.inert = false
    cancelAnimationFrame(frame)
    opener?.setAttribute('aria-expanded', 'false')
    opener?.focus({ preventScroll: true })
  }

  dots.addEventListener('click', (event) => {
    const dot = (event.target as HTMLElement).closest<HTMLElement>('[data-step]')
    if (dot) setStep(Number(dot.dataset.step))
  }, options)
  prev.addEventListener('click', () => setStep(step - 1), options)
  next.addEventListener('click', () => (step < GUIDE_STEPS.length - 1 ? setStep(step + 1) : close()), options)
  skip.addEventListener('click', close, options)
  hideNext.addEventListener('change', () => writeHidden(hideNext.checked), options)
  opener?.addEventListener('click', open, options)
  window.addEventListener('resize', () => { if (isOpen()) schedulePosition() }, options)
  // Escape closes the guide only, not the simulation dialog that hosts it.
  window.addEventListener('keydown', (event) => {
    if (!isOpen()) return
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopImmediatePropagation()
      close()
    } else if (event.key === 'ArrowRight' && step < GUIDE_STEPS.length - 1) {
      event.preventDefault()
      setStep(step + 1)
    } else if (event.key === 'ArrowLeft' && step > 0) {
      event.preventDefault()
      setStep(step - 1)
    }
  }, { signal, capture: true })
  window.addEventListener('cancel', (event) => {
    if (!isOpen()) return
    event.preventDefault()
    event.stopImmediatePropagation()
  }, { signal, capture: true })
  signal.addEventListener('abort', () => cancelAnimationFrame(frame))

  return {
    open,
    close,
    isOpen,
    /** Opens the guide unless the visitor chose not to see it again. */
    openIfFirstVisit() {
      if (readHidden()) return false
      requestAnimationFrame(() => { if (!signal.aborted) open() })
      return true
    },
  }
}
