import { CATEGORY_ORDER, PRODUCTS } from './products.js';
import { ProductPreview } from './preview.js';

export const byId = (id) => document.getElementById(id);
const formatPrice = (price) => 'Rp' + price.toLocaleString('id-ID');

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
  const locate = byId('locate');
  let filter = 'Semua';
  let selection;
  let preview;

  function setView(view, label) {
    title.textContent = label;
    for (const name of ['catalog', 'detail', 'help']) byId(name + '-view').hidden = name !== view;
    if (view !== 'detail') preview?.hide();
    if (!panel.open) {
      onPause(true);
      panel.showModal();
    }
    panel.scrollTop = 0;
  }

  function renderProducts() {
    for (const button of filters.children) {
      button.setAttribute('aria-pressed', String(button.textContent === filter));
    }
    const filtered = PRODUCTS.filter((product) => filter === 'Semua' || product.category.split(' / ').includes(filter));
    list.replaceChildren(...filtered.map((product) => {
      const button = element('button', '', 'product-option');
      button.type = 'button';
      button.style.setProperty('--product-color', product.color);
      const labels = element('span', '');
      labels.append(element('strong', product.name), element('small', product.brand + ' · ' + product.megapixels + ' · ' + product.category));
      if (product.price != null) labels.append(element('span', formatPrice(product.price), 'product-price'));
      const arrow = element('i', '→');
      arrow.setAttribute('aria-hidden', 'true');
      button.append(labels, arrow);
      button.addEventListener('click', () => showProduct(product));
      return button;
    }));
  }

  function showCatalog() {
    renderProducts();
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

  for (const category of CATEGORY_ORDER) {
    const button = element('button', category);
    button.type = 'button';
    button.addEventListener('click', () => {
      filter = category;
      renderProducts();
    });
    filters.append(button);
  }

  byId('catalog').addEventListener('click', showCatalog);
  byId('help').addEventListener('click', () => setView('help', 'Panduan kontrol'));
  byId('close').addEventListener('click', () => panel.close());
  byId('back').addEventListener('click', showCatalog);
  panel.addEventListener('close', () => {
    preview?.hide();
    onPause(false);
  });
  locate.addEventListener('click', () => {
    onLocate(selection);
    panel.close();
  });

  return { showProduct, showCatalog, renderPreview: (dt) => preview?.update(dt) };
}
