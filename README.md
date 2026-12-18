# Dashboard Keuangan Manufaktur Tempe

React + Tailwind CSS + Recharts. Data awal: `src/data/dataset.json` (dari Excel dummy Januari 2026, seluruhnya **DATA SIMULASI**).

## Menjalankan sebagai website mandiri
```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # hasil statis di dist/ (upload ke hosting statis mana pun)
npm test           # uji mesin hitung (angka Excel) dan konektor Google Sheets (respons tiruan)
```
Unduhan Excel/PDF dan penyimpanan lokal hanya berfungsi penuh saat dijalankan mandiri (pratinjau Claude memblokir unduhan).

## Memperbarui dataset dari Excel
`npm run dataset -- /path/file.xlsx` atau pakai menu **Data dan Pengaturan › Impor / Ekspor** di aplikasi.

## Menghubungkan beberapa Google Sheets
1. Buat satu spreadsheet per unit usaha dengan tab bernama sama seperti template (`01_Master_Unit`, `02_Penjualan_Harian`, … `10_Target`; tab 01 dan 02 wajib; baris 1 = nama kolom). Cara termudah: menu **Data dan Pengaturan › Impor / Ekspor › Ekspor seluruh dataset**, unggah hasilnya ke Google Sheets, lalu isi dengan data unit.
2. Bagikan: **Siapa saja yang memiliki link → Pelihat**.
3. Di aplikasi: **Data dan Pengaturan › Sumber Spreadsheet** → Tambah spreadsheet → tempel tautan → **Sinkronkan sekarang**. Beberapa spreadsheet otomatis dikonsolidasi.
4. Agar pengunjung website otomatis terhubung, salin `config.json` dari tab tersebut ke `public/config.json` lalu build ulang.

Catatan: data dibaca langsung dari peramban lewat endpoint Google Visualization; nilai angka/tanggal dibaca mentah sehingga tidak bergantung pada lokal spreadsheet. Bila satu spreadsheet gagal, data sebelumnya dipertahankan.

## Publikasi website
- **Netlify**: hubungkan repo (atau drag-drop folder `dist` setelah `npm run build`); `netlify.toml` sudah ada. Untuk membatasi akses aktifkan Site password / Identity.
- **GitHub Pages**: push ke repo, aktifkan Settings › Pages › Source: *GitHub Actions* (`.github/workflows/pages.yml`).
- **Vercel / Cloudflare Pages**: build command `npm run build`, output `dist`.

> **Keamanan**: website statis tidak punya login sungguhan. Siapa pun yang membuka alamat situs dapat melihat data, dan spreadsheet “siapa saja dengan link” dapat dibaca siapa pun yang tahu tautannya. Peran di aplikasi hanya simulasi tampilan. Untuk data keuangan nyata, lindungi situs (password/Cloudflare Access) atau lanjutkan ke Supabase Auth + RLS.

## Struktur
- `src/lib/calc.js` mesin hitung murni (omzet, HPP, BOP, laba rugi, neraca, validasi)
- `src/data/schemas.js` skema tabel bersama (Excel, formulir, database)
- `src/services/` antarmuka data: `localAdapter` (aktif) dan `supabaseAdapter` (kerangka)
- `src/pages/` 11 menu · `src/components/` komponen bersama
- `supabase/schema.sql` tabel + Row Level Security per peran/unit

## Integrasi Supabase
1. Buat proyek Supabase, jalankan `supabase/schema.sql`, buat pengguna dan isi `profiles` (role, unit_kode).
2. `npm i @supabase/supabase-js`; buat client dengan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`.
3. Di `src/services/dataService.js` ganti adapter dengan `createSupabaseAdapter(client)`; ubah `store.jsx` agar memuat data via `await load()` (saat ini sinkron untuk adapter lokal) dan tambahkan layar login (Supabase Auth) yang mengisi peran dari `profiles`.
4. Impor dataset awal lewat menu Impor (atau `insert` massal).

## Integrasi Manager.io
Rencana: job sinkronisasi terjadwal (Edge Function/ETL) yang membaca data Manager.io dan menulis ke tabel Supabase sesuai pemetaan di menu **Data dan Pengaturan › Arsitektur & Integrasi**. Dashboard tidak perlu diubah.

## Aturan perhitungan penting
Lihat menu **Pengaturan › Definisi dan Rumus**. Nilai yang tidak ada di sumber ditampilkan **DATA BELUM TERSEDIA**, bukan diperkirakan.
