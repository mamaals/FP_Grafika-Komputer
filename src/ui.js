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
  let filter = 'Semua';
  let selection;
  let catalogCard;
  let catalogScroll = 0;
  let preview;
  let unmountSimulation;
  let chatInitialized = false;
  let chatPending = false;
  let tutorialStep = 0;
  const chatHistory = [];

  function stopSimulation() {
    unmountSimulation?.();
    unmountSimulation = undefined;
  }

  function setView(view, label) {
    stopSimulation();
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
    onPause(false);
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
    body.textContent = text;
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
        'Halo! Saya William, staf kasir Pro-Vision CCTV. Silakan tanyakan rekomendasi kamera sesuai budget, perbedaan tipe IP/Analog, kapasitas microSD, atau lokasi etalase di showroom 3D ini.',
      );
    }
    setView('chat', 'Kasir Pro-Vision');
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

      const answer = (data.answer || '').trim() || 'Maaf, saya belum menerima jawaban yang valid dari server kasir.';
      const recommendedIds = Array.isArray(data.recommended_product_ids) ? data.recommended_product_ids : [];
      appendChatMessage('assistant', answer, { recommendedIds });
      chatHistory.push({ role: 'user', content: question }, { role: 'assistant', content: answer });
    } catch (error) {
      console.error(error);
      thinkingBubble.remove();
      appendChatMessage(
        'assistant',
        'Tidak dapat terhubung ke server kasir. Pastikan backend API sedang berjalan di ' + CHAT_API_BASE + '.',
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

  function setTutorialStep(step) {
    const total = tutorialSlides.length;
    tutorialStep = Math.max(0, Math.min(step, total - 1));
    tutorialSlides.forEach((slide, index) => {
      slide.hidden = index !== tutorialStep;
    });
    for (const dot of tutorialDots.children) {
      const active = Number(dot.dataset.step) === tutorialStep;
      dot.setAttribute('aria-selected', String(active));
    }
    tutorialCounter.textContent = `Langkah ${tutorialStep + 1} dari ${total}`;
    tutorialPrev.hidden = tutorialStep === 0;
    tutorialSkip.hidden = tutorialStep === total - 1;
    tutorialNext.textContent = tutorialStep === total - 1 ? 'Mulai jelajah' : 'Lanjut';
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
    tutorialHideNext.checked = isTutorialHidden();
    setTutorialStep(0);
    setView('tutorial', 'Panduan Showroom 3D');
    tutorialNext.focus({ preventScroll: true });
    return true;
  }

  function finishTutorial() {
    saveTutorialPreference();
    panel.close();
  }

  tutorialDots.addEventListener('click', (event) => {
    const dot = event.target.closest('[data-step]');
    if (!dot) return;
    setTutorialStep(Number(dot.dataset.step));
  });
  tutorialPrev.addEventListener('click', () => setTutorialStep(tutorialStep - 1));
  tutorialSkip.addEventListener('click', finishTutorial);
  tutorialNext.addEventListener('click', () => {
    if (tutorialStep < tutorialSlides.length - 1) setTutorialStep(tutorialStep + 1);
    else finishTutorial();
  });
  tutorialHideNext.addEventListener('change', saveTutorialPreference);
  byId('replay-tutorial').addEventListener('click', () => showTutorial(true));

  panel.addEventListener('keydown', (event) => {
    if (panel.dataset.view !== 'tutorial') return;
    if (event.key === 'ArrowRight' && tutorialStep < tutorialSlides.length - 1) {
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
