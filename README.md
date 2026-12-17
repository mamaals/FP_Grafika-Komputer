# Pro-Vision CCTV

Showroom interaktif untuk FP Grafika Komputer, dibuat dengan Three.js dan Vite. Fasad, pagar, genteng, dan etalase mengacu pada foto toko. Pintu dan lorong dibuat lebih lebar supaya mudah dijelajahi.

## Live Web

[Live Web](https://provision.munglabs.com/)

## Jalankan

```bash
npm install
npm run dev
```

Buka URL yang tampil di terminal. Halaman toko ada di `/`, showroom 3D di `/showroom/`, dan `/showroom/?view=catalog` langsung membuka katalog. Untuk menguji build produksi, jalankan `npm run build` lalu `npm run preview`.

## Kontrol

| Kontrol | Fungsi |
| --- | --- |
| WASD atau tombol panah layar sentuh | Jalan |
| Panah ↑ ↓ ← → di keyboard | Lihat ke atas, bawah, kiri, dan kanan |
| Klik lalu geser | Lihat sekeliling |
| Shift | Bergerak lebih cepat |
| V | Ganti first person dan third person |
| E atau klik tanda + | Periksa kamera dari dekat |
| C | Buka katalog |

Klik **Masuk toko** untuk langsung ke dalam. Di detail katalog, **Lihat di toko** menempatkan pemain di depan kamera pilihan. Seret model produk untuk memutar dan gulir atau cubit untuk zoom.

Katalog berisi 34 kamera dan dapat dicari berdasarkan merek atau model serta disaring berdasarkan merek dan penempatan. Pilih **Simulasi kamera** di detail produk untuk mencoba tayangan CCTV, posisi pemasangan, pencahayaan, dan pengaturan kamera di lingkungan virtual. Tombol kembali di simulasi membuka detail produk yang sama.

## Ubah proyek

| File | Bagian yang bisa diubah |
| --- | --- |
| `index.html`, `src/landing.css`, dan `public/brand/` | Profil toko, kontak, tampilan homepage, logo, dan gambar showroom |
| `src/config.js` | Dimensi utama toko dan titik awal pemain |
| `src/products.js` | Kamera, varian, dimensi, dan rujukan spek resmi. Harga opsional lewat atribut `price`. |
| `src/world/store.js` | Fasad, kaca, atap, pagar, dan kanopi |
| `src/world/interior.js` | Posisi etalase, rak, meja, dan monitor |
| `src/world/exterior.js` | Jalan, pohon, rumah sekitar, dan langit |
| `src/world/cameras.js` | Bentuk model kamera 3D |
| `src/world/materials.js` dan `signage.js` | Tekstur, warna, dan papan nama |
| `src/player.js` | Gerak, tinggi kamera, dan collision pemain |
| `src/ui.js`, `src/preview.js`, dan `src/style.css` | Katalog, tampilan 3D produk, dan antarmuka |

Model dan tekstur dibuat dari kode. Geometri kamera mengikuti bentuk serta dimensi varian rujukan. Tautan spesifikasi produsen tersedia di detail produk.
