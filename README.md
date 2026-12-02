# Lintas ✎

Papan gambar online bergaya gambar tangan. Tanpa login, semua tersimpan otomatis di browser, dan bisa dipakai offline.

Dibangun dari nol dengan **Vite + React + HTML5 Canvas** tanpa library papan gambar siap pakai. Mesin render sketsa, binding panah, dan riwayat undo/redo semuanya ditulis sendiri. Hasilnya website statis murni (tanpa backend dan database) yang bisa di-hosting gratis di **Cloudflare Pages**.

## Fitur

- Langsung menggambar tanpa daftar akun. Layar sambutan hilang setelah objek pertama digambar.
- Kotak, belah ketupat, elips, panah, garis, pensil bebas, teks, gambar, dan penghapus. Semua punya shortcut keyboard.
- Gaya gambar tangan dengan 3 tingkat kekasaran, isian arsir / arsir silang / penuh, garis putus-putus atau titik-titik.
- Panah dan garis dengan titik belok. Ujung panah menempel ke bentuk dan ikut bergerak saat bentuknya dipindah.
- Teks di dalam bentuk dan label di tengah panah.
- Pilih, pindah (dengan garis bantu sejajar), ubah ukuran, putar, grup, lapisan, copy/paste, duplikat.
- Undo/redo per gambar.
- Simpan otomatis ke IndexedDB, plus banyak gambar di sidebar **My Drawings**.
- Simpan/buka file `.lintas` (gambar sisipan ikut tersimpan), ekspor PNG/SVG, salin PNG ke clipboard.
- Mode gelap, bahasa English / Bahasa Indonesia, tampilan responsif untuk HP, bisa di-install sebagai PWA, dan jalan offline.

## Menjalankan di komputer sendiri

Butuh **Node.js 22** atau lebih baru.

```bash
npm install
npm run dev
```

Buka alamat yang muncul di terminal (biasanya http://localhost:5173).

Perintah lain:

| Perintah | Fungsi |
| --- | --- |
| `npm run build` | Membuat versi produksi di folder `dist/` |
| `npm run preview` | Menjalankan hasil build secara lokal (untuk cek PWA/offline) |
| `npm run icons` | Membuat ulang ikon PWA di `public/icons/` |

Tips: buka aplikasi dengan `?debug` di URL (misalnya `http://localhost:5173/?debug`) untuk mengaktifkan `window.__lintasDebug()` di console browser.

## Struktur folder

```
lintas/
├── public/
│   ├── fonts/        # font tulisan tangan Kalam (self-hosted, lisensi OFL)
│   ├── icons/        # ikon PWA
│   ├── favicon.svg
│   └── _headers      # aturan cache & keamanan Cloudflare
├── scripts/          # pembuat ikon PWA
├── src/
│   ├── components/   # Toolbar, PropertiesPanel, MainMenu, Sidebar, dialog, dll.
│   ├── tools/        # logika tiap alat + pengendali pointer (mouse, sentuh, pena)
│   ├── renderer/     # mesin render sketsa, seed RNG, culling, overlay seleksi
│   ├── scene/        # model elemen, geometri, seleksi, binding, history, store
│   ├── storage/      # IndexedDB, autosave, file .lintas, ekspor PNG/SVG
│   ├── i18n/         # en.json, id.json, helper t()
│   ├── hooks/        # useKeyboard
│   ├── styles/
│   ├── App.jsx
│   └── main.jsx
├── index.html
└── vite.config.js
```

**Menambah bahasa baru:** salin `src/i18n/en.json` menjadi misalnya `src/i18n/ms.json`, terjemahkan isinya, lalu daftarkan di objek `LANGUAGES` dalam `src/i18n/index.js`. Kunci yang belum diterjemahkan otomatis memakai teks English.

**Mengganti warna utama:** ubah `--color-primary` di bagian atas `src/styles/app.css`.

## Upload ke GitHub

1. Buat repositori baru di https://github.com/new (publik atau privat). Jangan centang "Add a README".
2. Di folder proyek, jalankan:

   ```bash
   git init
   git add .
   git commit -m "Lintas v1.0"
   git branch -M main
   git remote add origin https://github.com/USERNAME/lintas.git
   git push -u origin main
   ```

`node_modules/` dan `dist/` tidak ikut di-upload karena sudah ada di `.gitignore`.

## Deploy ke Cloudflare Pages (otomatis dari GitHub)

1. Masuk ke dashboard Cloudflare, lalu buka **Workers & Pages → Create → Pages → Connect to Git**.
2. Pilih repositori `lintas`.
3. Isi pengaturan build:

   | Pengaturan | Nilai |
   | --- | --- |
   | Framework preset | Vite |
   | Build command | `npm run build` |
   | Build output directory | `dist` |
   | Environment variable | `NODE_VERSION` = `22` |

4. Klik **Save and Deploy**. Situs akan tersedia di `namaproyek.pages.dev`.

Setelah itu, setiap `git push` ke branch `main` otomatis di-build dan dipasang ke produksi. Branch lain mendapat URL preview sendiri.

### Alternatif: upload manual (Direct Upload)

1. Jalankan `npm run build`.
2. Di Cloudflare: **Workers & Pages → Create → Pages → Upload assets**.
3. Seret folder `dist` ke halaman upload.

## Memasang domain sendiri

1. Buka proyek Pages, lalu tab **Custom domains → Set up a custom domain**.
2. Masukkan domainnya, misalnya `lintas.domainkamu.com`.
   - **DNS sudah dikelola Cloudflare:** record dibuat otomatis.
   - **DNS di registrar lain:** tambahkan record **CNAME** dari subdomain (mis. `lintas`) ke `namaproyek.pages.dev`. Untuk domain utama (apex, mis. `domainkamu.com`), pindahkan nameserver domain ke Cloudflare.
3. HTTPS aktif otomatis setelah domain terverifikasi (biasanya beberapa menit).

## Cache dan update (`public/_headers`)

- `/assets/*` dan `/fonts/*` di-cache 1 tahun (`immutable`) karena nama filenya selalu berubah setiap build.
- `index.html`, `sw.js`, dan manifest tidak di-cache lama, jadi versi baru cepat sampai ke pengguna.
- Saat ada versi baru, aplikasi menampilkan pesan **"Update available, Reload"**.

## Statistik pengunjung (opsional)

Lintas tidak memasang tracking apa pun. Kalau ingin melihat jumlah pengunjung, aktifkan **Cloudflare Web Analytics** di dashboard (Workers & Pages → proyek → **Metrics → Web Analytics → Enable**). Tidak perlu mengubah kode dan tidak memakai cookie.

## Data pengguna

- Semua gambar disimpan di **IndexedDB** browser pengguna (store `drawings` dan `files`). Preferensi disimpan di `localStorage` (`lintas:lang`, `lintas:theme`, `lintas:lastDrawingId`, `lintas:defaults`).
- Tidak ada data yang dikirim ke server.
- Menghapus data browser berarti menghapus gambar, jadi pengguna diingatkan untuk rutin memakai **Save to file**.

## Lisensi font

Font tulisan tangan memakai **Kalam** dari Indian Type Foundry, berlisensi SIL Open Font License 1.1 (lihat `public/fonts/OFL-Kalam.txt`).
