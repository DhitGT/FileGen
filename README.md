# FileGen Office

Generator file dummy lokal dengan Nuxt 4, Vue 3, Nuxt UI, dan Tailwind CSS 4. Berawal dari MVP [PRD v1.4](PRD-Dummy-File-Generator-v1.4.md) dan mendukung format tambahan serta output berukuran besar.

## Menjalankan

Gunakan Node.js 22.19+ atau 24 LTS.

```sh
npm ci
npm run dev
```

Buka alamat localhost yang dicetak Nuxt. Jika disajikan dari host lain, gunakan HTTPS untuk mengakses penyimpanan browser. `npm run build` membuat build Nitro dan `npm run generate` menghasilkan situs statis di `.output/public`. Jalankan `npm run preview:static` untuk membuka hasil statis secara lokal.

## Format

| Kategori | Format | Pengaturan |
| --- | --- | --- |
| Biner | BIN, DAT, RAW, IMG, DMP, BLOB, PAD, ekstensi data kustom | Ukuran presisi, zero-fill, byte acak dengan seed, pola berulang, hex kustom |
| Audio | WAV, RF64 (.wav), AIFF, AU | Durasi dalam detik, menit, atau jam, hingga 32-bit PCM, kanal, sample rate, frekuensi, volume, judul, gelombang dan noise |
| Video | WebM (VP8), MP4 (H.264) jika encoder tersedia | Durasi 0,1–30 detik, resolusi genap hingga 1920 × 1080, 15/24/30 FPS, bilah warna, kotak bergerak, atau warna solid |
| Gambar | PNG, JPEG, WebP, GIF, BMP, SVG, AVIF jika encoder tersedia | Resolusi, pola, warna, teks, kualitas kompresi dan transparansi sesuai format |
| Dokumen | TXT, MD, RTF, HTML, PDF, DOCX | Lorem ipsum, teks kustom, atau dokumen kosong |
| Dataset | CSV, TSV, JSON, JSONL, XML, SQL | Hingga 20 kolom, seed, sel kosong dan baris duplikat |

Biner menerima ukuran dari 0 B, termasuk satuan GB, GiB, TB, dan TiB. Biner, audio PCM, dokumen teks, serta dataset yang melampaui ambang memori ditulis bertahap ke Origin Private File System (OPFS). Kapasitas efektif mengikuti kuota browser, ruang disk, dan batas kontainer. File temporer pekerjaan yang dibatalkan dihapus. File besar yang sudah diminta untuk diunduh dipertahankan agar unduhan bisa selesai. Entri lama dapat dibersihkan saat pekerjaan besar berikutnya dimulai.

Untuk audio 50 menit, pilih WAV dan masukkan `3000` detik atau `50` menit. Stereo 44,1 kHz 16-bit menghasilkan 529.200.044 byte tanpa judul metadata. Pilih RF64 untuk audio yang melampaui batas kontainer WAV klasik sekitar 4 GiB. Toleransi durasi mengikuti pembulatan satu frame PCM. Ketersediaan pemutar pratinjau mengikuti dukungan browser.

PDF dan DOCX menerima hingga 100.000 karakter. Font standar PDF memiliki cakupan karakter terbatas. DOCX atau TXT dapat menyimpan karakter Unicode tambahan.

Kantor Canvas 2D mengikuti tahap pekerjaan aktual. Saat menunggu pekerjaan, staf memilih aktivitas sendiri dan mencari jalur ke lokasi yang tersedia. Animasi bisa dijeda dan mengikuti pengaturan pengurangan gerak sistem.

Video dibuat tanpa suara. Durasi dibulatkan ke frame terdekat. Hasil dapat diputar dari Storage dan diunduh. Ketersediaan format mengikuti dukungan encoder WebCodecs di browser.

Arsip, mode corrupt, batch, preset, dan target ukuran untuk format valid berada di fase lanjutan.

## Verifikasi

```sh
npm run typecheck
npm test
npx playwright install chromium
npm run test:browser
```

`FILEGEN_CHROMIUM` dapat menunjuk ke executable Chromium lokal. Setel `FILEGEN_TEST_PREVIEW=1` setelah `npm run generate` untuk menjalankan pengujian browser pada build statis. Tes WAV 50 menit memerlukan sekitar 1,1 GB ruang disk untuk file sementara dan salinan unduhan.
# FileGen
