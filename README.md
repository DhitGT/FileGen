# FileGen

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
| Audio | WAV, RF64 (.wav), AIFF, AU, MP3, M4A (AAC), AMR (AMR-NB), OGG (Opus) | Durasi, kanal, frekuensi, volume, gelombang, dan noise. Sample rate dan bit depth dapat diatur untuk PCM. |
| Video | WebM dan MKV (VP8), MP4 dan MOV (H.264), AVI (Motion JPEG) | Durasi 0,1–30 detik, resolusi genap hingga 1920 × 1080, 15/24/30 FPS, bilah warna, kotak bergerak, atau warna solid |
| Gambar | JPG, JPEG, PNG, BMP, GIF, HEIC, SVG, TIFF, WebP, AVIF | Resolusi, pola, warna, teks, kualitas kompresi dan transparansi sesuai format |
| Dokumen | TXT, MD, RTF, HTML, PDF, DOCX | Lorem ipsum, teks kustom, atau dokumen kosong |
| Dataset | CSV, TSV, JSON, JSONL, XML, SQL | Hingga 20 kolom, seed, sel kosong dan baris duplikat |

Biner menerima ukuran dari 0 B, termasuk satuan GB, GiB, TB, dan TiB. Biner, audio PCM, dokumen teks, serta dataset yang melampaui ambang memori ditulis bertahap ke Origin Private File System (OPFS). Kapasitas efektif mengikuti kuota browser, ruang disk, dan batas kontainer. File temporer pekerjaan yang dibatalkan dihapus. File besar yang sudah diminta untuk diunduh dipertahankan agar unduhan bisa selesai. Entri lama dapat dibersihkan saat pekerjaan besar berikutnya dimulai.

Untuk audio 50 menit, pilih WAV dan masukkan `3000` detik atau `50` menit. Stereo 44,1 kHz 16-bit menghasilkan 529.200.044 byte tanpa judul metadata. Pilih RF64 untuk audio yang melampaui batas kontainer WAV klasik sekitar 4 GiB. Toleransi durasi mengikuti pembulatan satu frame PCM. Ketersediaan pemutar pratinjau mengikuti dukungan browser.

PDF dan DOCX menerima hingga 100.000 karakter. Font standar PDF memiliki cakupan karakter terbatas. DOCX atau TXT dapat menyimpan karakter Unicode tambahan.

Gunakan File tunggal untuk mengatur satu file atau Paket ZIP untuk menggabungkan beberapa file. Pilih format dan konten lewat kartu. Geser slider untuk mengatur nilai dengan cepat, atau edit angkanya secara langsung untuk nilai presisi. Panel status menampilkan tahap pembuatan dan tombol unduh. Buka Hasil untuk melihat metadata, SHA-256, dan pratinjau.

Video dibuat tanpa suara. Durasi dibulatkan ke frame terdekat. Video dapat diputar di halaman Hasil. Ketersediaan format mengikuti dukungan encoder WebCodecs di browser.

Audio terkompresi dibatasi 300 detik. AMR-NB menggunakan satu kanal pada 8 kHz dengan durasi dibulatkan ke frame 20 ms. OGG memerlukan dukungan encoding Opus. Pratinjau gambar dan pemutaran mengikuti dukungan format pada browser, termasuk untuk HEIC, TIFF, AVI, dan AMR.

Paket ZIP mendukung campuran format dan template kategori, dengan ukuran arsip maksimum 64 MiB. Isi arsip diurutkan menurut kategori dan format. Buka kartu folder di halaman Hasil untuk melihat file dan ukurannya.

## Verifikasi

```sh
npm run typecheck
npm test
npx playwright install chromium
npm run test:browser
```

`FILEGEN_CHROMIUM` dapat menunjuk ke executable Chromium lokal. Setel `FILEGEN_TEST_PREVIEW=1` setelah `npm run generate` untuk menjalankan pengujian browser pada build statis. Tes WAV 50 menit memerlukan sekitar 1,1 GB ruang disk untuk file sementara dan salinan unduhan.
# FileGen
