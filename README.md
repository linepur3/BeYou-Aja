# BeYou Aja — PBAD

Sistem informasi penjualan BeYou Prestige Apparel dengan satu REST API dan tiga aplikasi client.

## Aplikasi

| Aplikasi | Teknologi | Pengguna dan fungsi |
|---|---|---|
| Web Admin | React, TypeScript, Vite | ADMIN mengelola produk, stok dan riwayat stok, pelanggan, pengguna, penjualan, dan laporan. |
| Mobile SPG | React Native, Expo, TypeScript | SPG mengelola katalog dan pelanggan, lalu membuat, mengubah, dan mengirim draft pesanan ke kasir. |
| Desktop Kasir | C# WinForms, .NET 10 | KASIR memeriksa antrean draft, memvalidasi harga/stok, memproses pembayaran, dan mencetak/menampilkan nota. |
| REST API | Node.js, Express, SQLite | Autentikasi, izin berbasis role, data bersama, dan alur transaksi. |

Client berkomunikasi dengan API melalui HTTP/JSON. Tidak ada client yang membuka SQLite secara langsung. Kata sandi disimpan sebagai hash; kredensial dan secret lokal berada di file konfigurasi yang tidak di-commit.

## Susunan Folder

```text
server/
  scripts/                 # pemeriksaan konfigurasi email
  src/
    auth/                  # token, password, dan layanan email
    config/                # koneksi serta inisialisasi SQLite
    controllers/           # handler endpoint
    helpers/               # helper query SQLite
    middlewares/            # autentikasi dan pemeriksaan role
    models/                # operasi data per entitas
    routes/                # endpoint per modul
    sql_scripts/            # schema dan inisialisasi database
web/src/
  api/                     # client HTTP dan API per modul
  components/              # komponen visual yang dipakai ulang
  screens/                 # halaman Web Admin
  utils/                   # format, laporan, dan ekspor CSV
mobile/src/
  api/                     # client HTTP dan API per modul
  components/              # komponen visual yang dipakai ulang
  screens/                 # login, katalog, pelanggan, draft, workspace
  theme/                   # gaya aplikasi
  utils/                   # format dan helper tampilan
desktop/
  Forms/                   # login dan workspace kasir
  Models/                  # model response API
  Services/                # client HTTP
docs/                      # kontrak API/database dan catatan proyek
```

## Prasyarat

- Node.js 22.13 atau lebih baru untuk server, Web, dan Expo SDK 58.
- .NET 10 SDK pada Windows untuk aplikasi Desktop.
- Android Emulator atau Expo Go untuk menguji Mobile.

## Jalankan di Komputer Lokal

### 1. Siapkan API

Di PowerShell, dari folder repositori:

```powershell
Copy-Item server/.env.example server/.env
```

Isi `JWT_SECRET` dan `ADMIN_BOOTSTRAP_TOKEN` dengan nilai acak berbeda (masing-masing minimal 32 byte), lalu mulai API:

```powershell
Set-Location server
npm install
npm run dev
```

`ADMIN_BOOTSTRAP_TOKEN` hanya dipakai sekali untuk membuat Admin pertama dari halaman login Web. Setelah Admin pertama terdaftar, akun Admin berikutnya dikelola dari Web. Jangan commit `server/.env`, token, atau database lokal.

### 2. Jalankan Web Admin

Di terminal kedua:

```powershell
Set-Location web
npm install
npm run dev
```

Buka alamat Vite yang ditampilkan (default `http://localhost:5173`). Buat Admin pertama jika database masih kosong.

### 3. Jalankan Mobile SPG

Di terminal ketiga:

```powershell
Set-Location mobile
Copy-Item .env.example .env
npm install
npm start
```

`10.0.2.2` pada `mobile/.env` digunakan Android Emulator untuk mengakses API di komputer host. Pada ponsel fisik, ubah `EXPO_PUBLIC_API_BASE_URL` menjadi `http://IP-KOMPUTER:3000/api`, sambungkan ponsel dan komputer ke jaringan yang sama, lalu buka QR Expo Go. Izinkan koneksi Node.js melalui firewall jika diminta.

### 4. Jalankan Desktop Kasir

Pada Windows, di terminal keempat:

```powershell
Set-Location desktop
Copy-Item appsettings.json.example appsettings.json
dotnet run --project BeYou.Kasir.csproj
```

Alamat API default adalah `http://localhost:3000/api/`; atur `ApiBaseUrl` pada `desktop/appsettings.json` bila API berjalan di alamat lain.

Admin membuat akun SPG dan KASIR melalui menu Pengguna. Mobile hanya menerima role `SPG`, Desktop hanya menerima role `KASIR`, dan Web dibatasi untuk role `ADMIN`. Login menerima nama pengguna atau email. Pengguna yang lupa kata sandi meminta tautan reset melalui email dan membuat kata sandi baru dari halaman Web. Pengiriman Gmail memerlukan Gmail App Password yang disimpan di konfigurasi API; lihat [panduan email server](server/readme.md).

## Alur Kerja

1. SPG memilih produk dan pelanggan, menyimpan pesanan sebagai draft, lalu mengirim draft ke antrean kasir.
2. Draft tidak mengurangi atau menahan stok.
3. Kasir membuka detail antrean, memvalidasi harga serta stok terkini, menerima pembayaran, dan menyelesaikan checkout.
4. API mencatat penjualan, detail transaksi, perubahan stok, dan riwayat stok secara konsisten.
5. Admin mengelola katalog serta melihat riwayat stok per produk dari Pengelolaan Produk; riwayat penjualan dan laporan tersedia di Web.

## Pembagian Tugas Proyek

| Anggota | Fokus |
|---|---|
| Kevin Federline | Koordinasi proyek, kontrak integrasi, API Produk, Web React/TypeScript, dan koordinasi Auth. |
| Jeffrey Kosasi | API Pelanggan, Mobile React Native/TypeScript, dan integrasi Auth Mobile. |
| Calvin Louis | API Penjualan, schema/database, Auth API, dan Desktop C# WinForms. |

Role di tabel ini adalah pembagian tugas developer. Role aplikasi adalah ADMIN, SPG, dan KASIR.

## Dokumentasi

- [Kontrak API](docs/api-contract.md)
- [Kontrak database](docs/database-contract.md)
- [Panduan API Server](server/readme.md)
