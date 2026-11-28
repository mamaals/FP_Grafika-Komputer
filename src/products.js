const entries = [
  ['hilook-bullet', 'HiLook', 'Bullet IP', 'IP', 'bullet', '#087eae', '4 MP', 'PoE / Ethernet', 'Inframerah', 'Outdoor', 'Bodi memanjang dengan pelindung lensa untuk pantauan terarah di pintu masuk dan parkiran.'],
  ['hilook-dome', 'HiLook', 'Dome IP', 'IP', 'dome', '#087eae', '4 MP', 'PoE / Ethernet', 'Inframerah', 'Indoor', 'Unit lensa terlindung di balik kubah, cocok dipasang di plafon toko.'],
  ['hikvision-bullet', 'Hikvision', 'Color Bullet', 'Analog', 'bullet', '#bc2837', '2 MP', 'Koaksial / BNC', 'Lampu putih', 'Outdoor', 'Kamera analog berlampu putih untuk mempertahankan warna di area yang gelap.'],
  ['imou-ranger', 'Imou', 'Ranger', 'Wi-Fi', 'indoor', '#dc7923', '3 MP', 'Wi-Fi 2,4 GHz', 'Inframerah', 'Indoor', 'Bodi putar membantu memantau beberapa sudut ruangan dari satu titik.'],
  ['ezviz-indoor', 'EZVIZ', 'Home View', 'Wi-Fi', 'compact', '#508da3', '2 MP', 'Wi-Fi 2,4 GHz', 'Inframerah', 'Indoor', 'Desain mungil dengan kaki meja untuk memantau ruang keluarga atau kasir.'],
  ['imou-cruiser', 'Imou', 'Cruiser', 'Wi-Fi', 'ptzWifi', '#dc7923', '5 MP', 'Wi-Fi / Ethernet', 'Inframerah + lampu putih', 'Outdoor', 'Kepala berputar dan dua antena untuk memantau halaman dari pemasangan dinding.'],
  ['hikvision-turret', 'Hikvision', 'Turbo Turret', 'Analog', 'turret', '#bc2837', '5 MP', 'Koaksial / BNC', 'Inframerah', 'Indoor / outdoor', 'Bodi turret mudah diarahkan saat pemasangan. Lensa dan pemancar IR punya jendela terpisah.'],
  ['hikvision-ptz', 'Hikvision', 'Speed Dome PTZ', 'IP', 'ptz', '#bc2837', '4 MP', 'PoE / Ethernet', 'Inframerah', 'Outdoor', 'Kepala pan-tilt dan lensa zoom membantu mengamati area yang luas.'],
  ['hilook-turret', 'HiLook', 'Turret IP', 'IP', 'turret', '#087eae', '4 MP', 'PoE / Ethernet', 'Inframerah', 'Outdoor', 'Kamera PoE berbodi turret. Satu kabel Ethernet membawa daya dan data.'],
  ['hikvision-dome', 'Hikvision', 'Dome Analog', 'Analog', 'dome', '#bc2837', '2 MP', 'Koaksial / BNC', 'Inframerah', 'Indoor', 'Bentuk kubah yang ringkas untuk pemantauan area pelayanan atau lorong.'],
];

// Data simulasi untuk showroom. Bebas ubah atau tambah tanpa mengedit UI.
export const PRODUCTS = entries.map(([id, brand, name, category, model, color, resolution, connection, night, area, description]) => ({
  id, brand, name, category, model, color, description,
  specs: { Resolusi: resolution, Koneksi: connection, 'Penglihatan malam': night, Penempatan: area },
}));

export const CATEGORY_ORDER = ['Semua', 'IP', 'Analog', 'Wi-Fi'];
