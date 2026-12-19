# BeYou Aja — PBAD

Sistem informasi penjualan BeYou Prestige Apparel dengan Web Admin, Mobile SPG, Desktop Kasir, dan satu REST API.

## Menjalankan secara lokal

Prasyarat: Node.js 22.13 atau lebih baru. Buka PowerShell pada folder proyek yang berisi folder `server`, `web`, `mobile`, dan `desktop`.

### Server API

```powershell
cd server
npm install
npm run dev
```

Tidak perlu membuat `.env` untuk menjalankan server lokal. Saat pertama kali dijalankan, server membuat secret autentikasi lokal di `server/.local-auth-secret` dan database di `server/database.sqlite`. File rahasia dan database tidak masuk Git.

Saat database masih kosong, server membuat akun Admin development:

- Username: `admin`
- Kata sandi: `Admin12345`

Kata sandi disimpan sebagai hash. Akun ini hanya untuk development lokal; ganti sebelum aplikasi digunakan sungguhan atau dipasang online. Saat login pertama, Admin bisa mengisi email aktifnya melalui menu Pengguna untuk pemulihan kata sandi.

Biarkan jendela server tetap hidup. Periksa API dengan membuka `http://localhost:3000/api/health`; respons sukses menampilkan status server dan database `ok`.

### Web Admin

Buka PowerShell kedua dari folder proyek:

```powershell
cd web
npm install
npm run dev
```

Buka alamat yang ditampilkan Vite, biasanya `http://localhost:5173`. Login memakai akun Admin development di atas. Admin mendaftarkan akun SPG dan KASIR melalui menu Pengguna.

### Mobile SPG

Buka PowerShell ketiga:

```powershell
cd mobile
npm install
npm start
```

Android Emulator memakai alamat API bawaan `10.0.2.2`. Untuk HP fisik, buat `mobile/.env` dari `mobile/.env.example`, lalu ganti `EXPO_PUBLIC_API_BASE_URL` dengan `http://IP-KOMPUTER:3000/api`. HP dan komputer harus tersambung ke Wi-Fi yang sama. Login memakai akun ber-role SPG.

### Desktop Kasir

Pada Windows dengan .NET 10 SDK, buka PowerShell ke folder proyek:

```powershell
cd desktop
dotnet run --project BeYou.Kasir.csproj
```

Desktop memakai API lokal `http://localhost:3000/api` secara default. Login memakai akun ber-role KASIR.

## Reset kata sandi

Reset lewat email memerlukan Gmail App Password. Khusus fitur ini, salin `server/.env.example` menjadi `server/.env`, lalu isi `GMAIL_USER`, `GMAIL_APP_PASSWORD`, dan `WEB_APP_URL`. Jangan gunakan kata sandi utama Gmail dan jangan commit `.env`. JWT tidak perlu diisi di file tersebut. Lihat [panduan Server](server/readme.md).

## Struktur folder

```text
server/src/{auth,config,controllers,helpers,middlewares,models,routes,sql_scripts}
web/src/{api,components,screens,utils}
mobile/src/{api,components,screens,theme,utils}
desktop/{Forms,Models,Services}
docs/
```

Semua client menggunakan REST API; tidak ada client yang membuka SQLite langsung.

## Alur kerja

1. Admin mengelola produk, pelanggan, akun, riwayat stok, penjualan, dan laporan lewat Web.
2. SPG mengelola katalog/pelanggan dan mengirim draft pesanan dari Mobile.
3. Kasir memvalidasi draft dan menyelesaikan checkout di Desktop.
4. API menyimpan transaksi dan perubahan stok.

## Pembagian tugas proyek

| Anggota | Fokus |
|---|---|
| Kevin Federline | Koordinasi, API Produk, Web, dan koordinasi Auth |
| Jeffrey Kosasi | API Pelanggan, Mobile, dan integrasi Auth Mobile |
| Calvin Louis | API Penjualan, database, Auth API, dan Desktop |

Role developer tersebut berbeda dari role pengguna aplikasi: ADMIN, SPG, dan KASIR.

## Dokumentasi

- [Kontrak API](docs/api-contract.md)
- [Kontrak database](docs/database-contract.md)
- [Panduan Server](server/readme.md)

