# BeYou API Server

REST API terpusat BeYou menggunakan Node.js, Express, dan SQLite. Web Admin, Mobile SPG, dan Desktop Kasir memakai API ini untuk autentikasi dan data bersama.

## Struktur

```text
server/
  scripts/                 # pemeriksaan koneksi email
  src/
    auth/                  # hashing/token dan layanan email
    config/                 # koneksi dan inisialisasi database
    controllers/            # validasi request dan response
    helpers/                # query SQLite reusable
    middlewares/            # autentikasi JWT dan role
    models/                 # operasi database
    routes/                 # endpoint per modul
    sql_scripts/            # schema SQLite
  server.js                # konfigurasi Express dan pemasangan routes
  .env.example             # template konfigurasi lokal
```

## Konfigurasi dan Menjalankan

```powershell
Copy-Item .env.example .env
npm install
npm run dev
```

Isi `JWT_SECRET` dan `ADMIN_BOOTSTRAP_TOKEN` di `.env` dengan nilai acak berbeda, minimal 32 byte. Token bootstrap hanya dipakai satu kali untuk membuat Admin pertama dari Web. Database dibuat otomatis di `server/database.sqlite` atau lokasi yang diatur lewat `DATABASE_PATH`.

Untuk pemulihan kata sandi lewat Gmail, isi `GMAIL_USER` dan `GMAIL_APP_PASSWORD` menggunakan Gmail App Password. Periksa koneksinya dengan `npm run verify:email`. Jangan memakai kata sandi Gmail utama dan jangan commit `.env` maupun database lokal.

API default berjalan di `http://localhost:3000`. Pemeriksaan koneksi server dan SQLite tersedia pada `GET /api/health`.

## Endpoint Utama

| Modul | Prefix | Fungsi |
|---|---|---|
| Auth | `/api/auth` | Bootstrap Admin pertama, login/logout, session, lupa/reset kata sandi. |
| Pengguna | `/api/pengguna` | Daftar akun, atur email reset, kirim ulang reset, aktif/nonaktifkan akun (Admin). |
| Produk | `/api/produk` | Katalog, detail, CRUD, dan status aktif. |
| Persediaan | `/api/persediaan` | Penyesuaian stok dan riwayat stok global/per produk. |
| Pelanggan | `/api/pelanggan` | Daftar, detail, CRUD pelanggan. |
| Penjualan | `/api/penjualan` | Riwayat/detail transaksi dan pembatalan sesuai role. |
| Draft pesanan | `/api/pesanan-sementara` | Draft milik SPG, antrean kasir, validasi, klaim, dan checkout. |

Endpoint dan payload rinci dijelaskan di [kontrak API](../docs/api-contract.md). Skema tabel dan relasi tercatat di [kontrak database](../docs/database-contract.md).

## Alur Request

```text
Client → routes → controllers → models → helpers → SQLite
```

Endpoint privat memerlukan JWT dan pemeriksaan role di middleware. Server menghitung harga/total checkout dari data terkini di database; client tidak mengakses database SQLite secara langsung.

