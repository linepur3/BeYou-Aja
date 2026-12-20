# BeYou Aja — PBAD

Sistem informasi penjualan BeYou Prestige Apparel dengan Web Admin, Mobile SPG, Desktop Kasir, dan satu REST API.

## Menjalankan aplikasi lokal

Prasyarat: Node.js 22.13 atau lebih baru. Buka **Command Prompt** pada folder proyek yang berisi folder `server`, `web`, `mobile`, dan `desktop`.

### 1. Jalankan Server API

Di Command Prompt pertama:

```cmd
cd server
npm install
npm run dev
```

Tidak perlu membuat atau menyalin file `.env`. Server membuat secret autentikasi lokal secara otomatis dan menyimpannya di `server/.local-auth-secret`. Database lokal dibuat di `server/database.sqlite`. Keduanya tidak masuk Git.

Saat database masih kosong, server membuat akun Admin development:

- Username: `admin`
- Kata sandi: `Admin12345`

Kata sandi disimpan sebagai hash. Akun ini untuk development lokal; jangan gunakan kata sandi default ini untuk aplikasi online.

Biarkan jendela server tetap terbuka. API berjalan di `http://localhost:3000`.

### 2. Jalankan Web Admin

Buka Command Prompt kedua pada folder proyek:

```cmd
cd web
npm install
npm run dev
```

Buka alamat yang ditampilkan, biasanya `http://localhost:5173`. Login memakai akun Admin development di atas. Admin mendaftarkan akun SPG dan KASIR melalui menu Pengguna.

### 3. Jalankan Mobile SPG

Buka Command Prompt ketiga pada folder proyek:

```cmd
cd mobile
npm install
npm start
```

Konfigurasi bawaan Mobile ditujukan untuk Android Emulator; tidak perlu membuat file `.env`. Login memakai akun ber-role SPG.

### 4. Jalankan Desktop Kasir

Pada Windows dengan .NET 10 SDK, buka Command Prompt ke folder proyek:

```cmd
cd desktop
dotnet run --project BeYou.Kasir.csproj
```

Desktop memakai API lokal secara otomatis. Login memakai akun ber-role KASIR.

## Susunan folder

```text
server/src/{auth,config,controllers,helpers,middlewares,models,routes,sql_scripts}
web/src/{api,components,screens,utils}
mobile/src/{api,components,screens,theme,utils}
desktop/{Forms,Models,Services}
docs/
```

Semua client memakai REST API; hanya server yang membuka SQLite.

## Alur kerja

1. Admin mengelola produk, pelanggan, akun, riwayat stok, penjualan, dan laporan lewat Web.
2. SPG mengelola katalog/pelanggan dan mengirim draft pesanan dari Mobile.
3. Kasir memvalidasi draft dan menyelesaikan checkout di Desktop.
4. API mencatat transaksi dan perubahan stok.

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

