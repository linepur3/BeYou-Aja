# BeYou Aja — PBAD

Sistem informasi penjualan BeYou Prestige Apparel. Repositori ini berisi prototipe Web Admin, skema awal SQLite, dan dokumen kontrak untuk pengembangan tim.

## Web Admin

Web Admin dibuat dengan React, TypeScript, dan Vite. Dashboard, katalog produk, penjualan, dan laporan menggunakan data demo yang dikelola di browser. Aplikasi web saat ini tidak terhubung ke API atau backend; perubahan data demo tidak disimpan setelah halaman dimuat ulang.

### Menjalankan web

Pastikan Node.js dan npm tersedia, lalu jalankan dari PowerShell:

```powershell
cd web
npm install
npm run dev
```

Untuk memeriksa build produksi:

```powershell
npm run build
```

### Flow yang tersedia

- Dashboard dengan ringkasan penjualan demo dan perhatian stok.
- Pengelolaan produk demo: pencarian, filter, tambah, ubah, dan status produk.
- Penjualan demo: transaksi selesai atau tertunda, pembayaran lanjutan, pembatalan, detail transaksi, dan nota.
- Laporan demo: filter periode, pengelompokan, ringkasan penjualan, dan refund.

## Struktur repositori

```text
docs/
  api-contract.md
  database-contract.md
server/
  database/
init.sql
web/
  src/
```

- [`web/`](web/) — prototipe Web Admin.
- [`init.sql`](init.sql) — skema awal database SQLite.
- [`docs/database-contract.md`](docs/database-contract.md) — atribut dan aturan data yang disepakati sebagai acuan.
- [`docs/api-contract.md`](docs/api-contract.md) — rancangan kontrak REST API.
- `server/` — disiapkan untuk pengembangan backend; API belum diimplementasikan.

Dokumen kontrak merupakan acuan pengembangan, bukan bukti endpoint backend telah tersedia. Perubahan data penjualan dan stok pada web demo hanya berada di memori halaman.
