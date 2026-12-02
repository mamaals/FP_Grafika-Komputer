import { CATEGORY_ORDER, PRODUCTS } from './products.js';
import { ProductPreview } from './preview.js';
import { cameras } from './simulation/cameras.ts';
import { mountCctvDemo } from './simulation/ui.ts';
import './simulation/style.css';

export const byId = (id) => document.getElementById(id);
const formatPrice = (price) => 'Rp' + price.toLocaleString('id-ID');
const normalize = (value) => value.toLowerCase().replace(/[^a-z0-9]/g, '');
const camerasById = new Map(cameras.map((camera) => [camera.id, camera]));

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
  const locate = byId('locate');
  const simulate = byId('simulate');
  const simulation = byId('simulation');
  let filter = 'Semua';
  let selection;
  let preview;
  let unmountSimulation;

  function stopSimulation() {
    unmountSimulation?.();
    unmountSimulation = undefined;
  }

  function setView(view, label) {
    stopSimulation();
    title.textContent = label;
    for (const name of ['catalog', 'detail', 'help']) byId(name + '-view').hidden = name !== view;
    simulation.hidden = view !== 'simulation';
    panel.classList.toggle('simulating', !simulation.hidden);
    if (view !== 'detail') preview?.hide();
    if (!panel.open) {
      onPause(true);
      panel.showModal();
    }
    panel.scrollTop = 0;
  }

  function filterProducts() {
    for (const button of filters.children) {
      button.setAttribute('aria-pressed', String(button.textContent === filter));
    }
    const terms = search.value.split(/\s+/).map(normalize).filter(Boolean);
    let count = 0;
    for (const { product, button, searchText } of cards) {
      const matches = terms.every((term) => searchText.includes(term))
        && (!brand.value || product.brand === brand.value)
        && (filter === 'Semua' || product.category.split(' / ').includes(filter));
      button.hidden = !matches;
      count += Number(matches);
    }
    byId('camera-count').textContent = count + ' kamera';
    byId('empty-catalog').hidden = count > 0;
  }

  function showCatalog() {
    filterProducts();
    setView('catalog', 'Katalog CCTV');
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
    const hasModel = hasDisplay(product);
    simulate.hidden = !camerasById.has(product.id);
    locate.hidden = !hasModel;
    byId('product-stage').hidden = !hasModel;
    byId('detail-view').classList.toggle('catalog-only', !hasModel);
    setView('detail', 'Detail kamera');
    if (hasModel) {
      try {
        preview ??= new ProductPreview(byId('preview'));
        preview.show(product);
      } catch (error) {
        console.error(error);
        byId('preview-caption').textContent = 'Pratinjau 3D tidak tersedia di perangkat ini.';
      }
    } else {
      preview?.hide();
    }
    byId('back').focus();
  }

  const cards = PRODUCTS.map((product) => {
    const button = element('button', '', 'product-option');
    button.type = 'button';
    const image = element('img', '', 'product-image');
    image.src = import.meta.env.BASE_URL + 'camera-images/' + product.id + '.webp';
    image.alt = '';
    image.width = 384;
    image.height = 320;
    image.loading = 'lazy';
    image.decoding = 'async';
    const labels = element('span', '');
    labels.append(element('strong', product.name), element('small', product.brand + ' · ' + product.megapixels + ' · ' + product.category));
    if (product.price != null) labels.append(element('span', formatPrice(product.price), 'product-price'));
    const arrow = element('i', '→');
    arrow.setAttribute('aria-hidden', 'true');
    button.append(image, labels, arrow);
    button.addEventListener('click', () => showProduct(product));
    const searchText = normalize([product.brand, product.name, product.megapixels].join(' '));
    return { product, button, searchText };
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
  byId('clear-camera-filters').addEventListener('click', () => {
    search.value = brand.value = '';
    filter = 'Semua';
    filterProducts();
    search.focus();
  });
  byId('catalog').addEventListener('click', showCatalog);
  byId('help').addEventListener('click', () => setView('help', 'Panduan kontrol'));
  byId('close').addEventListener('click', () => panel.close());
  byId('back').addEventListener('click', showCatalog);
  simulate.addEventListener('click', () => {
    const camera = camerasById.get(selection.id);
    setView('simulation', 'Simulasi · ' + camera.name);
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
    simulation.hidden = true;
    panel.classList.remove('simulating');
    preview?.hide();
    onPause(false);
  });
  locate.addEventListener('click', () => {
    onLocate(selection);
    panel.close();
  });

  return { showProduct, showCatalog, renderPreview: (dt) => preview?.update(dt) };
}
