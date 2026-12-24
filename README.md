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
Saat database masih kosong, server membuat akun Admin development:

- Username: `admin`
- Kata sandi: `admin12345`

Kata sandi disimpan sebagai hash. Setelah login pertama, buka menu Pengguna > Atur akun untuk mengganti kata sandi dan mengisi email pemulihan. Jangan gunakan kata sandi awal ini untuk penggunaan online.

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

Mobile diarahkan ke API server lokal. Login memakai akun ber-role SPG.

#### Alamat API untuk Mobile

Semua client harus menunjuk ke server API yang sama agar memakai data produk dan pelanggan yang sama.

- Android Emulator: sebelum `npm start`, atur `$env:EXPO_PUBLIC_API_URL = "http://10.0.2.2:3000/api"` di PowerShell.
- HP fisik: pastikan HP dan komputer server berada di Wi-Fi yang sama. Cari **IPv4 Address** komputer server dengan `ipconfig`, lalu atur `$env:EXPO_PUBLIC_API_URL = "http://192.168.1.20:3000/api"` di PowerShell sebelum `npm start` (ganti contoh IP dengan IP server).
- Desktop pada komputer server memakai `localhost` otomatis. Jika Desktop berjalan di komputer lain, atur `$env:BEYOU_API_BASE_URL = "http://192.168.1.20:3000/api"` sebelum menjalankannya.

Web tetap memakai `localhost` bila dibuka di komputer server. Pastikan firewall Windows mengizinkan koneksi masuk TCP port 3000. Jika alamat IP server berubah, perbarui nilai environment dan mulai ulang aplikasi.

### 4. Jalankan Desktop Kasir

Pada Windows dengan .NET 10 SDK, buka Command Prompt ke folder proyek:

```cmd
cd desktop
dotnet run --project BeYou.Kasir.csproj
```

Desktop memakai API lokal secara otomatis (`localhost`) saat API berjalan pada komputer yang sama. Jika server berjalan di komputer lain, atur `BEYOU_API_BASE_URL` ke alamat API server sebelum menjalankan aplikasi. Katalog produk aktif dan pelanggan dimuat dari API tersebut, termasuk halaman berikutnya; masuk kembali ke tab **Pesanan langsung** atau tekan **Muat ulang katalog** untuk mengambil data terbaru. Login memakai akun ber-role KASIR.

Di Desktop, kasir dapat menyelesaikan draft dari antrean atau membuat pesanan langsung dari katalog. Pesanan langsung dapat memakai pelanggan yang sudah ada atau membuat pelanggan baru; item dapat diubah atau dihapus sebelum pembayaran. Aksi **Kembalikan ke antrean** melepas klaim tanpa menghapus draft, sedangkan **Tolak draft** menandainya sebagai dibatalkan.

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

## Pengaturan akun dan pemulihan

Pada Web Admin, email pemulihan dan kata sandi dikelola dari menu Pengguna melalui aksi Atur akun. Untuk akun sendiri, perubahan kata sandi memerlukan kata sandi saat ini. Admin dapat mengatur kata sandi baru akun lain dari menu yang sama; sesi lama akun tersebut akan dicabut. Pada Mobile dan Desktop, pengaturan akun tersedia dari area akun masing-masing. Login pertama Admin seed meminta username, email pemulihan, dan kata sandi baru sebelum masuk workspace. Email reset dikirim oleh server menggunakan App Password Gmail dari `server/.env`; alamat pengirim menggunakan email pemulihan Admin utama. Jangan pernah commit file `.env`.
