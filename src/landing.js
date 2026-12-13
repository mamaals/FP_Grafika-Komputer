import { formatPrice, productPhoto } from './catalog-display.js';
import { PRODUCTS } from './products.js';

const featuredIds = [
  'ezviz-c6n',
  'ezviz-h8c-4mp',
  'imou-ranger-2-3mp',
  'imou-cruiser-sc-3mp',
  'ezviz-h6c-3mp',
  'hilook-thc-t120-pc',
];
const track = document.querySelector('#featured-products');
const previous = document.querySelector('#products-prev');
const next = document.querySelector('#products-next');

function productCard(product) {
  const item = document.createElement('li');
  const link = document.createElement('a');
  const params = new URLSearchParams({ view: 'catalog', product: product.id });
  link.href = `${import.meta.env.BASE_URL}showroom/?${params}`;

  const image = document.createElement('img');
  image.src = productPhoto(product);
  image.alt = '';
  image.width = 384;
  image.height = 320;
  image.loading = 'lazy';
  image.decoding = 'async';

  const name = document.createElement('h3');
  name.textContent = `${product.brand} ${product.name}`;
  const info = document.createElement('p');
  info.className = 'camera-info';
  info.textContent = `${product.category} · ${product.megapixels}`;
  link.append(image, info, name);

  if (product.price != null) {
    const price = document.createElement('p');
    price.className = 'camera-price';
    price.textContent = formatPrice(product.price);
    link.append(price);
  }
  item.append(link);
  return item;
}

const featured = featuredIds.map((id) => PRODUCTS.find((product) => product.id === id)).filter(Boolean);
track.append(...featured.map(productCard));
previous.parentElement.hidden = false;

function updateControls() {
  previous.setAttribute('aria-disabled', String(track.scrollLeft <= 1));
  next.setAttribute('aria-disabled', String(track.scrollLeft + track.clientWidth >= track.scrollWidth - 1));
}

function slide(direction) {
  const { width } = track.firstElementChild.getBoundingClientRect();
  const gap = Number.parseFloat(getComputedStyle(track).columnGap);
  track.scrollBy({ left: direction * (width + gap) });
}

previous.addEventListener('click', () => {
  if (previous.getAttribute('aria-disabled') === 'false') slide(-1);
});
next.addEventListener('click', () => {
  if (next.getAttribute('aria-disabled') === 'false') slide(1);
});
track.addEventListener('keydown', (event) => {
  if (event.target !== track || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  slide(event.key === 'ArrowLeft' ? -1 : 1);
});
track.addEventListener('scroll', updateControls, { passive: true });
new ResizeObserver(updateControls).observe(track);
updateControls();
