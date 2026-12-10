import { writeFileSync } from 'node:fs';
import { DISPLAY_PRODUCTS, PRODUCTS } from '../products.js';

const EXTRA_DISPLAY_IDS = new Set(['ezviz-h1c', 'ezviz-h3c-color', 'hikvision-ds-2cd1121g0-i']);
const SHOWROOM_PRODUCTS = [
  ...DISPLAY_PRODUCTS,
  ...PRODUCTS.filter((product) => EXTRA_DISPLAY_IDS.has(product.id)),
];

const PRODUCT_COLUMNS = [
  'id',
  'merek',
  'nama',
  'penempatan',
  'megapiksel',
  'harga_idr',
  'etalase_3d',
  'lokasi_etalase',
  'deskripsi',
  'jenis_kamera',
  'bentuk_fisik',
  'varian',
  'resolusi',
  'sensor',
  'lensa',
  'pan_tilt',
  'video',
  'penglihatan_malam',
  'koneksi',
  'penyimpanan',
  'daya',
  'dimensi',
  'berat',
  'status',
  'catatan',
  'sumber_resmi',
];

const SHOWROOM_MAP_COLUMNS = [
  'zona',
  'posisi',
  'tipe_objek',
  'id_produk',
  'nama',
  'kategori',
  'keterangan',
];

function escapeCsvCell(value) {
  const text = value == null ? '' : String(value);
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function formatDimensions(product) {
  if (product.dimensions) {
    const { width, depth, height } = product.dimensions;
    const formatted = [width, depth, height].map((millimeters) => millimeters.toLocaleString('id-ID'));
    return `${formatted.join(' × ')} mm`;
  }
  return product.specs?.Dimensi || '';
}

function buildDisplayMap() {
  const locationByProductId = new Map();
  const displayEntries = [];

  const indoorProducts = SHOWROOM_PRODUCTS.filter((product) => product.category === 'Indoor');
  const outdoorProducts = SHOWROOM_PRODUCTS.filter((product) => product.category === 'Outdoor');
  const sideSlots = ['Depan', 'Tengah', 'Belakang'];

  indoorProducts.slice(0, 3).forEach((product, slotIndex) => {
    const slotLabel = sideSlots[slotIndex];
    locationByProductId.set(product.id, `Etalase kiri - ${slotLabel} (Kamera Indoor)`);
    displayEntries.push({
      zona: 'Etalase Kiri (Kamera Indoor)',
      posisi: slotLabel,
      product,
    });
  });

  outdoorProducts.slice(0, 3).forEach((product, slotIndex) => {
    const slotLabel = sideSlots[slotIndex];
    locationByProductId.set(product.id, `Etalase kanan - ${slotLabel} (Kamera Outdoor)`);
    displayEntries.push({
      zona: 'Etalase Kanan (Kamera Outdoor)',
      posisi: slotLabel,
      product,
    });
  });

  const backProducts = [...indoorProducts.slice(3), ...outdoorProducts.slice(3)];
  const backSlots = ['Tengah', 'Kiri', 'Kanan'];

  backProducts.slice(0, 3).forEach((product, slotIndex) => {
    const slotLabel = backSlots[slotIndex];
    locationByProductId.set(product.id, `Etalase belakang - ${slotLabel} (Kamera Demo)`);
    displayEntries.push({
      zona: 'Etalase Belakang (Kamera Demo)',
      posisi: slotLabel,
      product,
    });
  });

  return { locationByProductId, displayEntries };
}

function toCsvLine(cells) {
  return cells.map(escapeCsvCell).join(',');
}

const { locationByProductId, displayEntries } = buildDisplayMap();

const productRows = PRODUCTS.map((product) => {
  const specs = product.specs || {};
  const displayLocation = locationByProductId.get(product.id) || 'Hanya di katalog';

  return toCsvLine([
    product.id,
    product.brand,
    product.name,
    product.category,
    product.megapixels,
    product.price ?? '',
    locationByProductId.has(product.id) ? 'Ya' : 'Tidak',
    displayLocation,
    product.description || '',
    specs['Jenis kamera'] || '',
    specs['Bentuk fisik'] || '',
    specs.Varian || specs['Varian rujukan'] || '',
    specs.Resolusi || '',
    specs.Sensor || '',
    specs.Lensa || '',
    specs['Pan / tilt'] || '',
    specs.Video || '',
    specs['Penglihatan malam'] || '',
    specs.Koneksi || '',
    specs.Penyimpanan || '',
    specs.Daya || '',
    formatDimensions(product),
    specs.Berat || '',
    specs.Status || 'Terverifikasi',
    specs.Catatan || '',
    product.source || '',
  ]);
});

writeFileSync(
  new URL('./data/produk-katalog.csv', import.meta.url),
  `${PRODUCT_COLUMNS.join(',')}\n${productRows.join('\n')}\n`,
  'utf8',
);

const showroomMapRows = [
  ...displayEntries.map(({ zona, posisi, product }) => [
    zona,
    posisi,
    'Kamera pajangan 3D',
    product.id,
    `${product.brand} ${product.name}`,
    product.category,
    'Dapat dibidik dan diperiksa dengan tombol E atau tombol Lihat di toko',
  ]),
  [
    'Area Kasir dan Monitor',
    'Sudut kiri belakang',
    'Fasilitas toko',
    '',
    'Meja Kasir dan Monitor CCTV',
    'Indoor',
    'Dilengkapi meja kerja, kursi kasir, dan layar pantau 4 saluran (Depan, Pintu, Lorong, Kasir)',
  ],
  [
    'Halaman Depan Toko',
    'Luar pintu masuk',
    'Titik awal',
    '',
    'Tampak Depan Showroom',
    'Outdoor',
    'Titik spawn awal pengunjung menghadap fasad dan pintu masuk toko',
  ],
].map(toCsvLine);

writeFileSync(
  new URL('./data/peta-etalase.csv', import.meta.url),
  `${SHOWROOM_MAP_COLUMNS.join(',')}\n${showroomMapRows.join('\n')}\n`,
  'utf8',
);

console.log(`Exported ${PRODUCTS.length} products and ${showroomMapRows.length} showroom map entries.`);
