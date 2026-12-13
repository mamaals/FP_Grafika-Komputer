import { CATEGORY_ORDER, PRODUCTS } from './products.js';
import { ProductPreview } from './preview.js';
import { hasCameraModel } from './world/cameras.js';
import { cameras } from './simulation/cameras.ts';
import { mountCctvDemo } from './simulation/ui.ts';
import './simulation/style.css';

export const byId = (id) => document.getElementById(id);
const formatPrice = (price) => 'Rp' + price.toLocaleString('id-ID');
const normalize = (value) => value.toLowerCase().replace(/[^a-z0-9]/g, '');
const productPhoto = (product) => import.meta.env.BASE_URL + 'camera-images/' + product.id + '.webp';
const camerasById = new Map(cameras.map((camera) => [camera.id, camera]));
const productsById = new Map(PRODUCTS.map((product) => [product.id, product]));
const CHAT_API_BASE = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
const TUTORIAL_STORAGE_KEY = 'provision_tutorial_hidden';

function element(tag, content, className) {
  const node = document.createElement(tag);
  node.textContent = content;
  if (className) node.className = className;
  return node;
}

const CHAT_LINK_PATTERN = /(https?:\/\/[^\s<>()]+|\bwa\.me\/[^\s<>()]+)/gi;

function renderChatText(container, text) {
  let lastIndex = 0;
  for (const match of text.matchAll(CHAT_LINK_PATTERN)) {
    const rawUrl = match[0];
    const start = match.index;
    const cleanedUrl = rawUrl.replace(/[.,;:!?]+$/, '');
    const trailing = rawUrl.slice(cleanedUrl.length);

    if (start > lastIndex) {
      container.append(document.createTextNode(text.slice(lastIndex, start)));
    }

    const link = document.createElement('a');
    link.className = 'chat-link';
    link.href = /^https?:\/\//i.test(cleanedUrl) ? cleanedUrl : 'https://' + cleanedUrl;
    link.textContent = cleanedUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    container.append(link);

    if (trailing) {
      container.append(document.createTextNode(trailing));
    }
    lastIndex = start + rawUrl.length;
  }

  if (lastIndex < text.length) {
    container.append(document.createTextNode(text.slice(lastIndex)));
  }
}

export function createUI({ onPause, onLocate, hasDisplay }) {
  const panel = byId('panel');
  const list = byId('product-list');
  const title = byId('panel-title');
  const filters = byId('filters');
  const search = byId('camera-search');
  const brand = byId('camera-brand');
  const sort = byId('camera-sort');
  const appliedFilters = byId('applied-filters');
  const removeSearch = byId('remove-camera-search');
  const removeBrand = byId('remove-camera-brand');
  const removePlacement = byId('remove-camera-placement');
  const resultCount = byId('camera-count');
  const emptyCatalog = byId('empty-catalog');
  const detailImage = byId('detail-image');
  const previewContainer = byId('preview');
  const previewCaption = byId('preview-caption');
  const stageMode = byId('stage-mode');
  const stage3d = byId('stage-3d');
  const stagePhoto = byId('stage-photo');
  const locate = byId('locate');
  const simulate = byId('simulate');
  const simulation = byId('simulation');
  const chatMessages = byId('chat-messages');
  const chatSuggestions = byId('chat-suggestions');
  const chatForm = byId('chat-form');
  const chatInput = byId('chat-input');
  const chatSend = byId('chat-send');
  const tutorialDots = byId('tutorial-dots');
  const tutorialCounter = byId('tutorial-counter');
  const tutorialSlides = [...document.querySelectorAll('#tutorial-view .tutorial-slide')];
  const tutorialHideNext = byId('tutorial-hide-next');
  const tutorialSkip = byId('tutorial-skip');
  const tutorialPrev = byId('tutorial-prev');
  const tutorialNext = byId('tutorial-next');
  const spotlight = byId('tutorial-spotlight');
  const spotlightBackdrop = byId('spotlight-backdrop');
  const spotlightRing = byId('spotlight-ring');
  const spotlightCard = byId('spotlight-card');
  const spotlightDots = byId('spotlight-dots');
  const spotlightCounter = byId('spotlight-counter');
  const spotlightTitle = byId('spotlight-title');
  const spotlightText = byId('spotlight-text');
  const spotlightHideNext = byId('spotlight-hide-next');
  const spotlightSkip = byId('spotlight-skip');
  const spotlightPrev = byId('spotlight-prev');
  const spotlightNext = byId('spotlight-next');
  let filter = 'Semua';
  let selection;
  let catalogCard;
  let catalogScroll = 0;
  let preview;
  let unmountSimulation;
  let chatInitialized = false;
  let chatPending = false;
  let tutorialStep = 0;
  let tutorialTransitioning = false;
  const chatHistory = [];

  function stopSimulation() {
    unmountSimulation?.();
    unmountSimulation = undefined;
  }

  function setView(view, label) {
    stopSimulation();
    if (view !== 'tutorial') spotlight.hidden = true;
    panel.dataset.view = view;
    title.textContent = label;
    for (const name of ['catalog', 'detail', 'help', 'chat', 'tutorial']) byId(name + '-view').hidden = name !== view;
    simulation.hidden = view !== 'simulation';
    panel.classList.toggle('simulating', !simulation.hidden);
    if (view !== 'detail') preview?.hide();
    if (!panel.open) {
      onPause(true);
      panel.showModal();
    }
    panel.scrollTop = 0;
  }

  function compareCards(a, b) {
    const mode = sort.value;
    if (mode === 'price-asc') {
      const pa = a.product.price ?? Infinity;
      const pb = b.product.price ?? Infinity;
      if (pa !== pb) return pa - pb;
    } else if (mode === 'price-desc') {
      const pa = a.product.price ?? -Infinity;
      const pb = b.product.price ?? -Infinity;
      if (pa !== pb) return pb - pa;
    }
    const labelA = `${a.product.brand} ${a.product.name}`;
    const labelB = `${b.product.brand} ${b.product.name}`;
    const diff = labelA.localeCompare(labelB, 'id');
    return diff !== 0 ? diff : a.index - b.index;
  }

  function filterProducts() {
    for (const button of filters.children) {
      button.setAttribute('aria-pressed', String(button.textContent === filter));
    }
    const terms = search.value.split(/\s+/).map(normalize).filter(Boolean);
    const ordered = [...cards].sort(compareCards);
    list.append(...ordered.map(({ button }) => button));
    let count = 0;
    for (const { product, button, searchText } of ordered) {
      const matches = terms.every((term) => searchText.includes(term))
        && (!brand.value || product.brand === brand.value)
        && (filter === 'Semua' || product.category.split(' / ').includes(filter));
      button.hidden = !matches;
      count += Number(matches);
    }
    const hasSearch = terms.length > 0;
    const hasBrand = Boolean(brand.value);
    const hasPlacement = filter !== 'Semua';
    const hasFilters = hasSearch || hasBrand || hasPlacement;
    appliedFilters.hidden = !hasFilters;
    removeSearch.hidden = !hasSearch;
    removeBrand.hidden = !hasBrand;
    removePlacement.hidden = !hasPlacement;
    removeSearch.textContent = 'Pencarian: ' + search.value.trim() + ' ×';
    removeBrand.textContent = 'Merek: ' + brand.value + ' ×';
    removePlacement.textContent = 'Penempatan: ' + filter + ' ×';
    removeSearch.setAttribute('aria-label', 'Hapus pencarian ' + search.value.trim());
    removeBrand.setAttribute('aria-label', 'Hapus filter merek ' + brand.value);
    removePlacement.setAttribute('aria-label', 'Hapus filter penempatan ' + filter);
    resultCount.textContent = hasFilters ? `${count} dari ${PRODUCTS.length} kamera` : `${count} kamera`;
    emptyCatalog.hidden = count > 0;
  }

  function showCatalog(restorePosition = false) {
    filterProducts();
    setView('catalog', 'Katalog kamera');
    if (restorePosition && catalogCard) {
      panel.scrollTop = catalogScroll;
      catalogCard.focus({ preventScroll: true });
    } else {
      title.focus({ preventScroll: true });
    }
  }

  function setStageMode(mode) {
    const show3d = mode === '3d';
    stage3d.setAttribute('aria-pressed', String(show3d));
    stagePhoto.setAttribute('aria-pressed', String(!show3d));
    detailImage.hidden = show3d;
    previewContainer.hidden = !show3d;
    previewCaption.hidden = !show3d;
    if (show3d && selection && hasCameraModel(selection)) {
      try {
        preview ??= new ProductPreview(previewContainer);
        preview.show(selection);
      } catch (error) {
        console.error(error);
        preview?.hide();
        stageMode.hidden = true;
        previewContainer.hidden = true;
        previewCaption.hidden = true;
        detailImage.hidden = false;
      }
    } else {
      preview?.hide();
    }
  }

  function showProduct(product) {
    selection = product;
    byId('detail-brand').textContent = product.brand + ' / ' + product.category;
    byId('detail-name').textContent = product.name + ' (' + product.megapixels + ')';
    const price = byId('detail-price');
    price.hidden = product.price == null;
    price.textContent = price.hidden ? '' : formatPrice(product.price);
    const source = byId('detail-source');
    source.hidden = !product.source;
    if (product.source) source.href = product.source;
    else source.removeAttribute('href');
    byId('detail-description').textContent = product.description;
    const specs = { Penempatan: product.category, ...product.specs };
    if (product.dimensions) {
      const { width, depth, height } = product.dimensions;
      specs['Dimensi (L × D × T)'] = [width, depth, height].map((value) => value.toLocaleString('id-ID')).join(' × ') + ' mm';
    }
    byId('detail-specs').replaceChildren(...Object.entries(specs).map(([key, value]) => {
      const row = document.createElement('div');
      row.append(element('dt', key), element('dd', value));
      return row;
    }));
    const hasModel = hasCameraModel(product);
    simulate.hidden = !camerasById.has(product.id);
    locate.hidden = !hasDisplay(product);
    detailImage.src = productPhoto(product);
    detailImage.alt = product.brand + ' ' + product.name;
    stageMode.hidden = !hasModel;
    setView('detail', 'Detail kamera');
    setStageMode(hasModel ? '3d' : 'photo');
    byId('back').focus();
  }

  const cards = PRODUCTS.map((product, index) => {
    const button = element('button', '', 'product-option');
    button.type = 'button';
    const media = element('span', '', 'product-media');
    const image = element('img', '', 'product-image');
    image.src = productPhoto(product);
    image.alt = '';
    image.width = 384;
    image.height = 320;
    image.loading = 'lazy';
    image.decoding = 'async';
    media.append(image, element('span', product.megapixels, 'product-mp'));
    const labels = element('span', '', 'product-labels');
    const head = element('span', '', 'product-head');
    head.append(element('span', product.brand, 'product-make'));
    if (hasDisplay(product)) head.append(element('span', 'Etalase 3D', 'product-in-store'));
    const foot = element('span', '', 'product-foot');
    foot.append(element('small', product.category));
    if (product.price != null) foot.append(element('span', formatPrice(product.price), 'product-price'));
    labels.append(
      head,
      element('strong', product.name, 'product-title'),
      foot,
    );
    button.append(media, labels);
    button.addEventListener('click', () => {
      catalogCard = button;
      catalogScroll = panel.scrollTop;
      showProduct(product);
    });
    const searchText = normalize([product.brand, product.name, product.megapixels].join(' '));
    return { product, button, searchText, index };
  });
  list.replaceChildren(...cards.map(({ button }) => button));
  for (const name of [...new Set(PRODUCTS.map((product) => product.brand))].sort()) {
    brand.add(new Option(name));
  }

  for (const category of CATEGORY_ORDER) {
    const button = element('button', category);
    button.type = 'button';
    button.addEventListener('click', () => {
      filter = category;
      filterProducts();
    });
    filters.append(button);
  }

  search.addEventListener('input', filterProducts);
  brand.addEventListener('change', filterProducts);
  sort.addEventListener('change', filterProducts);
  removeSearch.addEventListener('click', () => {
    search.value = '';
    filterProducts();
    search.focus();
  });
  removeBrand.addEventListener('click', () => {
    brand.value = '';
    filterProducts();
    brand.focus();
  });
  removePlacement.addEventListener('click', () => {
    filter = 'Semua';
    filterProducts();
    filters.firstElementChild.focus();
  });
  byId('clear-camera-filters').addEventListener('click', () => {
    search.value = brand.value = '';
    filter = 'Semua';
    filterProducts();
    search.focus();
  });
  byId('catalog').addEventListener('click', () => showCatalog());
  byId('help').addEventListener('click', () => setView('help', 'Panduan kontrol'));
  byId('close').addEventListener('click', () => panel.close());
  byId('back').addEventListener('click', () => showCatalog(true));
  stage3d.addEventListener('click', () => setStageMode('3d'));
  stagePhoto.addEventListener('click', () => setStageMode('photo'));
  simulate.addEventListener('click', () => {
    const camera = camerasById.get(selection.id);
    setView('simulation', 'Simulasi: ' + camera.name);
    unmountSimulation = mountCctvDemo(simulation, camera);
    simulation.querySelector('[data-back-to-product]').focus();
  });
  function returnToProduct() {
    showProduct(selection);
    simulate.focus();
  }
  simulation.addEventListener('click', (event) => {
    if (event.target.closest('[data-back-to-product]')) returnToProduct();
  });
  panel.addEventListener('cancel', (event) => {
    if (event.target !== panel || simulation.hidden) return;
    event.preventDefault();
    returnToProduct();
  });
  panel.addEventListener('close', () => {
    if (panel.open) return;
    stopSimulation();
    catalogCard = undefined;
    simulation.hidden = true;
    panel.classList.remove('simulating');
    preview?.hide();
    if (!tutorialTransitioning) onPause(false);
  });
  function scrollChatToBottom() {
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  function appendChatMessage(role, text, options = {}) {
    const { recommendedIds = [], pending = false, error = false } = options;
    const item = document.createElement('article');
    item.className = 'chat-bubble chat-bubble-' + role + (pending ? ' is-pending' : '') + (error ? ' is-error' : '');

    const author = element('span', role === 'user' ? 'Anda' : 'William', 'chat-author');
    const body = document.createElement('p');
    body.className = 'chat-text';
    renderChatText(body, text);
    item.append(author, body);

    const validProducts = recommendedIds
      .map((id) => productsById.get(id))
      .filter(Boolean);

    if (validProducts.length) {
      const recs = document.createElement('div');
      recs.className = 'chat-recs';
      for (const product of validProducts) {
        const card = document.createElement('div');
        card.className = 'chat-rec-card';

        const thumb = document.createElement('img');
        thumb.src = productPhoto(product);
        thumb.alt = product.brand + ' ' + product.name;
        thumb.width = 64;
        thumb.height = 54;
        thumb.loading = 'lazy';

        const info = document.createElement('div');
        info.className = 'chat-rec-info';
        info.append(
          element('span', product.brand + ' / ' + product.megapixels, 'chat-rec-meta'),
          element('strong', product.name, 'chat-rec-name'),
          element('span', product.price != null ? formatPrice(product.price) : 'Harga belum terverifikasi', 'chat-rec-price'),
        );

        const actions = document.createElement('div');
        actions.className = 'chat-rec-actions';

        const detailBtn = element('button', 'Buka detail', 'chat-rec-detail');
        detailBtn.type = 'button';
        detailBtn.addEventListener('click', () => showProduct(product));
        actions.append(detailBtn);

        if (hasDisplay(product)) {
          const locateBtn = element('button', 'Lihat di toko', 'chat-rec-locate');
          locateBtn.type = 'button';
          locateBtn.addEventListener('click', () => {
            onLocate(product);
            panel.close();
          });
          actions.append(locateBtn);
        }

        card.append(thumb, info, actions);
        recs.append(card);
      }
      item.append(recs);
    }

    chatMessages.append(item);
    scrollChatToBottom();
    return item;
  }

  function showCashier() {
    if (!chatInitialized) {
      chatInitialized = true;
      appendChatMessage(
        'assistant',
        'Halo! Saya William, asisten Pro-Vision CCTV. Silakan tanyakan rekomendasi kamera sesuai budget, perbedaan tipe IP/Analog, kapasitas microSD, atau lokasi etalase di showroom 3D ini.',
      );
    }
    setView('chat', 'Asisten William');
    chatInput.focus({ preventScroll: true });
    scrollChatToBottom();
  }

  async function submitCashierQuestion(rawText) {
    const question = rawText.trim();
    if (!question || chatPending) return;

    chatPending = true;
    chatInput.value = '';
    chatInput.disabled = true;
    chatSend.disabled = true;
    chatSuggestions.hidden = true;

    appendChatMessage('user', question);
    const thinkingBubble = appendChatMessage('assistant', 'William sedang memeriksa katalog...', { pending: true });

    try {
      const response = await fetch(CHAT_API_BASE + '/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: question,
          history: chatHistory.slice(-4),
        }),
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const data = await response.json();
      thinkingBubble.remove();

      const answer = (data.answer || '').trim() || 'Maaf, saya belum menerima jawaban yang valid dari server asisten.';
      const recommendedIds = Array.isArray(data.recommended_product_ids) ? data.recommended_product_ids : [];
      appendChatMessage('assistant', answer, { recommendedIds });
      chatHistory.push({ role: 'user', content: question }, { role: 'assistant', content: answer });
    } catch (error) {
      console.error(error);
      thinkingBubble.remove();
      appendChatMessage(
        'assistant',
        'Tidak dapat terhubung ke server asisten. Pastikan backend API sedang berjalan di ' + CHAT_API_BASE + '.',
        { error: true },
      );
    } finally {
      chatPending = false;
      chatInput.disabled = false;
      chatSend.disabled = false;
      chatInput.focus();
    }
  }

  chatForm.addEventListener('submit', (event) => {
    event.preventDefault();
    submitCashierQuestion(chatInput.value);
  });

  chatSuggestions.addEventListener('click', (event) => {
    const button = event.target.closest('[data-prompt]');
    if (!button) return;
    submitCashierQuestion(button.dataset.prompt);
  });

  const SPOTLIGHT_STEPS = [
    {
      targetId: 'help',
      tone: 'accent',
      shape: 'pill',
      placement: 'bottom',
      title: 'Tombol Kontrol',
      text: 'Klik Kontrol di kanan atas kapan saja untuk melihat panduan gerak: W A S D untuk berjalan, Shift untuk bergerak lebih cepat, dan klik lalu geser layar untuk melihat sekeliling.',
    },
    {
      targetId: 'settings-toggle',
      tone: 'gold',
      shape: 'circle',
      placement: 'bottom',
      title: 'Pengaturan Sudut Pandang (Settings)',
      text: 'Klik ikon Settings untuk mengganti sudut pandang kamera antara First person dan Third person sesuai kenyamananmu saat berkeliling.',
    },
    {
      targetId: 'catalog',
      tone: 'accent',
      shape: 'pill',
      placement: 'bottom',
      title: 'Buka Katalog Kamera',
      text: 'Klik Katalog atau tekan C kapan saja untuk menelusuri seluruh produk CCTV, mencari model, menyaring merek dan penempatan, serta mengurutkan harga.',
    },
    {
      targetId: 'enter',
      fallbackId: 'return',
      tone: 'accent',
      shape: 'pill',
      placement: 'top',
      title: 'Masuk ke Showroom 3D',
      text: 'Klik Masuk toko di kiri bawah untuk langsung masuk ke dalam ruangan showroom 3D dan melihat etalase kamera secara dekat.',
      fallbackTitle: 'Tombol Tampak depan',
      fallbackText: 'Saat berada di dalam showroom, klik Tampak depan di kiri bawah kapan saja untuk kembali ke tampilan depan toko.',
    },
  ];
  const TOTAL_TUTORIAL_STEPS = SPOTLIGHT_STEPS.length + tutorialSlides.length;

  function buildPillCutoutClipPath(left, top, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    const arcPoints = [];
    const corners = [
      { cx: left + r, cy: top + r, start: Math.PI, end: Math.PI * 1.5 },
      { cx: left + width - r, cy: top + r, start: Math.PI * 1.5, end: Math.PI * 2 },
      { cx: left + width - r, cy: top + height - r, start: 0, end: Math.PI * 0.5 },
      { cx: left + r, cy: top + height - r, start: Math.PI * 0.5, end: Math.PI },
    ];
    const segments = 8;
    for (const corner of corners) {
      for (let i = 0; i <= segments; i += 1) {
        const angle = corner.start + ((corner.end - corner.start) * i) / segments;
        const x = (corner.cx + Math.cos(angle) * r).toFixed(1);
        const y = (corner.cy + Math.sin(angle) * r).toFixed(1);
        arcPoints.push(`${x}px ${y}px`);
      }
    }
    arcPoints.push(arcPoints[0]);
    return `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${arcPoints.join(', ')})`;
  }

  function resolveSpotlightTarget(config) {
    const primary = byId(config.targetId);
    if (primary && !primary.hidden && primary.offsetParent !== null) {
      return { element: primary, usedFallback: false };
    }
    if (config.fallbackId) {
      const fallback = byId(config.fallbackId);
      if (fallback && !fallback.hidden && fallback.offsetParent !== null) {
        return { element: fallback, usedFallback: true };
      }
    }
    return { element: null, usedFallback: false };
  }

  function positionSpotlight(config) {
    const { element: targetEl, usedFallback } = resolveSpotlightTarget(config);
    spotlightTitle.textContent = usedFallback && config.fallbackTitle ? config.fallbackTitle : config.title;
    spotlightText.textContent = usedFallback && config.fallbackText ? config.fallbackText : config.text;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cardWidth = spotlightCard.offsetWidth || Math.min(400, vw - 24);
    const cardHeight = spotlightCard.offsetHeight || 200;

    if (!targetEl) {
      spotlightBackdrop.style.clipPath = '';
      spotlightRing.hidden = true;
      spotlightCard.dataset.placement = 'bottom';
      spotlightCard.style.left = `${Math.max(12, (vw - cardWidth) / 2)}px`;
      spotlightCard.style.top = `${Math.max(12, (vh - cardHeight) / 2)}px`;
      spotlightCard.style.setProperty('--arrow-x', '50%');
      return;
    }

    const rect = targetEl.getBoundingClientRect();
    let ringLeft;
    let ringTop;
    let ringWidth;
    let ringHeight;
    let radius;

    if (config.shape === 'circle') {
      const diameter = Math.max(rect.width, rect.height) + 18;
      ringWidth = diameter;
      ringHeight = diameter;
      ringLeft = rect.left + rect.width / 2 - diameter / 2;
      ringTop = rect.top + rect.height / 2 - diameter / 2;
      radius = diameter / 2;
    } else {
      const padX = 12;
      const padY = 8;
      ringLeft = rect.left - padX;
      ringTop = rect.top - padY;
      ringWidth = rect.width + padX * 2;
      ringHeight = rect.height + padY * 2;
      radius = ringHeight / 2;
    }

    spotlightRing.hidden = false;
    spotlightRing.dataset.tone = config.tone || 'accent';
    spotlightRing.style.left = `${ringLeft}px`;
    spotlightRing.style.top = `${ringTop}px`;
    spotlightRing.style.width = `${ringWidth}px`;
    spotlightRing.style.height = `${ringHeight}px`;
    spotlightBackdrop.style.clipPath = buildPillCutoutClipPath(ringLeft, ringTop, ringWidth, ringHeight, radius);

    const targetCenterX = ringLeft + ringWidth / 2;
    const margin = 12;
    const gap = 16;
    let placement = config.placement || 'bottom';
    let cardTop = placement === 'top' ? ringTop - cardHeight - gap : ringTop + ringHeight + gap;

    if (placement === 'bottom' && cardTop + cardHeight > vh - margin) {
      placement = 'top';
      cardTop = ringTop - cardHeight - gap;
    } else if (placement === 'top' && cardTop < margin) {
      placement = 'bottom';
      cardTop = ringTop + ringHeight + gap;
    }

    const cardLeft = Math.max(margin, Math.min(targetCenterX - cardWidth / 2, vw - cardWidth - margin));
    cardTop = Math.max(margin, Math.min(cardTop, vh - cardHeight - margin));
    const arrowX = Math.max(24, Math.min(targetCenterX - cardLeft, cardWidth - 24));

    spotlightCard.dataset.placement = placement;
    spotlightCard.style.left = `${cardLeft}px`;
    spotlightCard.style.top = `${cardTop}px`;
    spotlightCard.style.setProperty('--arrow-x', `${arrowX}px`);
  }

  function syncTutorialDots(container, step) {
    for (const dot of container.children) {
      const active = Number(dot.dataset.step) === step;
      dot.setAttribute('aria-selected', String(active));
    }
  }

  function syncTutorialPreferenceCheckboxes(checked) {
    tutorialHideNext.checked = checked;
    spotlightHideNext.checked = checked;
  }

  function setTutorialStep(step) {
    tutorialStep = Math.max(0, Math.min(step, TOTAL_TUTORIAL_STEPS - 1));
    const isSpotlight = tutorialStep < SPOTLIGHT_STEPS.length;

    if (isSpotlight) {
      if (panel.open) {
        tutorialTransitioning = true;
        panel.close();
        tutorialTransitioning = false;
      }
      onPause(true);
      spotlight.hidden = false;
      syncTutorialDots(spotlightDots, tutorialStep);
      spotlightCounter.textContent = `Langkah ${tutorialStep + 1} dari ${TOTAL_TUTORIAL_STEPS}`;
      spotlightPrev.hidden = tutorialStep === 0;
      spotlightSkip.hidden = false;
      spotlightNext.textContent = 'Lanjut';
      positionSpotlight(SPOTLIGHT_STEPS[tutorialStep]);
      spotlightNext.focus({ preventScroll: true });
      return;
    }

    spotlight.hidden = true;
    const activeSlide = String(tutorialStep);
    for (const slide of tutorialSlides) {
      slide.hidden = slide.dataset.slide !== activeSlide;
    }
    syncTutorialDots(tutorialDots, tutorialStep);
    tutorialCounter.textContent = `Langkah ${tutorialStep + 1} dari ${TOTAL_TUTORIAL_STEPS}`;
    tutorialPrev.hidden = false;
    tutorialSkip.hidden = tutorialStep === TOTAL_TUTORIAL_STEPS - 1;
    tutorialNext.textContent = tutorialStep === TOTAL_TUTORIAL_STEPS - 1 ? 'Mulai jelajah' : 'Lanjut';
    if (!panel.open || panel.dataset.view !== 'tutorial') {
      setView('tutorial', 'Panduan Showroom 3D');
    }
    tutorialNext.focus({ preventScroll: true });
  }

  function saveTutorialPreference() {
    try {
      if (tutorialHideNext.checked) localStorage.setItem(TUTORIAL_STORAGE_KEY, '1');
      else localStorage.removeItem(TUTORIAL_STORAGE_KEY);
    } catch {
      // Ignore storage errors in restricted browser modes.
    }
  }

  function isTutorialHidden() {
    try {
      return localStorage.getItem(TUTORIAL_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  function showTutorial(force = false) {
    if (!force && isTutorialHidden()) return false;
    syncTutorialPreferenceCheckboxes(isTutorialHidden());
    setTutorialStep(0);
    return true;
  }

  function finishTutorial() {
    saveTutorialPreference();
    spotlight.hidden = true;
    if (panel.open) {
      panel.close();
    } else {
      onPause(false);
    }
  }

  function handleDotClick(event) {
    const dot = event.target.closest('[data-step]');
    if (!dot) return;
    setTutorialStep(Number(dot.dataset.step));
  }

  tutorialDots.addEventListener('click', handleDotClick);
  spotlightDots.addEventListener('click', handleDotClick);
  tutorialPrev.addEventListener('click', () => setTutorialStep(tutorialStep - 1));
  spotlightPrev.addEventListener('click', () => setTutorialStep(tutorialStep - 1));
  tutorialSkip.addEventListener('click', finishTutorial);
  spotlightSkip.addEventListener('click', finishTutorial);
  tutorialNext.addEventListener('click', () => {
    if (tutorialStep < TOTAL_TUTORIAL_STEPS - 1) setTutorialStep(tutorialStep + 1);
    else finishTutorial();
  });
  spotlightNext.addEventListener('click', () => setTutorialStep(tutorialStep + 1));
  tutorialHideNext.addEventListener('change', () => {
    syncTutorialPreferenceCheckboxes(tutorialHideNext.checked);
    saveTutorialPreference();
  });
  spotlightHideNext.addEventListener('change', () => {
    syncTutorialPreferenceCheckboxes(spotlightHideNext.checked);
    saveTutorialPreference();
  });
  byId('replay-tutorial').addEventListener('click', () => showTutorial(true));

  window.addEventListener('resize', () => {
    if (!spotlight.hidden && tutorialStep < SPOTLIGHT_STEPS.length) {
      positionSpotlight(SPOTLIGHT_STEPS[tutorialStep]);
    }
  });

  window.addEventListener('keydown', (event) => {
    if (spotlight.hidden) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      finishTutorial();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      setTutorialStep(tutorialStep + 1);
    } else if (event.key === 'ArrowLeft' && tutorialStep > 0) {
      event.preventDefault();
      setTutorialStep(tutorialStep - 1);
    }
  });

  panel.addEventListener('keydown', (event) => {
    if (panel.dataset.view !== 'tutorial') return;
    if (event.key === 'ArrowRight' && tutorialStep < TOTAL_TUTORIAL_STEPS - 1) {
      event.preventDefault();
      setTutorialStep(tutorialStep + 1);
    } else if (event.key === 'ArrowLeft' && tutorialStep > 0) {
      event.preventDefault();
      setTutorialStep(tutorialStep - 1);
    }
  });

  locate.addEventListener('click', () => {
    onLocate(selection);
    panel.close();
  });

  return { showProduct, showCatalog, showCashier, showTutorial, renderPreview: (dt) => preview?.update(dt) };
}
