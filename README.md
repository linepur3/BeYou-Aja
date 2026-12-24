# BeYou Aja — PBAD

## Tentang Project

**BeYou Aja** adalah sistem informasi penjualan yang dikembangkan untuk BeYou Prestige Apparel. Project ini dirancang untuk membantu proses operasional penjualan pakaian jadi dan layanan kustomisasi/sablon melalui tiga aplikasi yang saling terhubung ke satu server API dan database terpusat.

Sistem terdiri dari empat bagian utama:

| Komponen | Pengguna | Fungsi utama |
|---|---|---|
| Web Admin | ADMIN | Mengelola produk, pelanggan, pengguna, persediaan, penjualan, dan laporan. |
| Mobile SPG | SPG | Melihat katalog, mengelola data pelanggan, dan mengirim draft pesanan. |
| Desktop Kasir | KASIR | Memvalidasi draft pesanan dan menyelesaikan checkout. |
| REST API + SQLite | Seluruh aplikasi | Menyediakan layanan data, autentikasi, pencatatan transaksi, dan perubahan stok. |

Seluruh aplikasi client menggunakan REST API yang sama. Database SQLite hanya diakses oleh server agar data yang digunakan Web, Mobile, dan Desktop tetap terpusat.

## Teknologi yang Digunakan

- **Web Admin:** React, TypeScript, Vite.
- **Mobile SPG:** React Native, Expo, TypeScript.
- **Desktop Kasir:** C# Windows Forms dan .NET 10.
- **Backend:** Node.js dan Express.
- **Database:** SQLite.

## Clone Repository

Pastikan Git sudah terpasang di komputer. Buka terminal pada folder tempat project ingin disimpan, kemudian jalankan:

```cmd
git clone https://github.com/linepur3/BeYou-Aja---PBAD.git
```

Masuk ke folder project:

```bash
cd BeYou-Aja---PBAD
```

Setelah proses clone selesai, pastikan folder `server`, `web`, `mobile`, `desktop`, dan `docs` tersedia di dalam folder project.

## Prasyarat

- Windows 10/11.
- Git.
- Node.js 22.13 atau lebih baru.
- .NET 10 SDK untuk menjalankan Desktop Kasir.
- Android Studio/Android Emulator atau perangkat Android dengan Expo Go untuk menjalankan Mobile SPG.

Jalankan setiap aplikasi dari terminal terpisah. Semua perintah di bawah menggunakan **Command Prompt (CMD)**. Buka setiap CMD pada folder utama project, kecuali jika diarahkan ke folder tertentu.

## Menjalankan Semua Platform

### 1. Server API

Buka Command Prompt (CMD) pertama dari folder utama project:

```cmd
cd server
npm install
npm run dev
```

Server berjalan di `http://localhost:3000`. Biarkan terminal ini tetap terbuka selama Web, Mobile, dan Desktop digunakan.

Periksa server melalui `http://localhost:3000/api/health`. Pastikan server dan database siap sebelum menjalankan client.

Jika database belum memiliki pengguna, server development membuat akun Admin awal. Lihat [Panduan Login](docs/login-guide.md) untuk kredensial dan proses login pertama.

### 2. Web Admin

Buka Command Prompt (CMD) kedua dari folder utama project:

```cmd
cd web
npm install
npm run dev
```

Buka alamat yang ditampilkan Vite, biasanya `http://localhost:5173`. Login menggunakan akun ADMIN. Admin awal harus menyelesaikan pengaturan akun terlebih dahulu. Selanjutnya Admin dapat membuat akun SPG dan KASIR melalui menu Pengguna.

Untuk memeriksa hasil build Web:

```cmd
npm run build
```

### 3. Mobile SPG

Buka Command Prompt (CMD) ketiga dari folder utama project:

```cmd
cd mobile
npm install
```

Atur alamat API sebelum menjalankan Expo.

**Android Emulator** (server berjalan di komputer yang sama):

```cmd
set "EXPO_PUBLIC_API_URL=http://10.0.2.2:3000/api"
npm start
```

**Perangkat Android fisik:**

1. Sambungkan HP dan komputer server ke jaringan Wi-Fi yang sama.
2. Jalankan `ipconfig` di komputer server dan cari alamat **IPv4 Address** pada adaptor jaringan yang digunakan.
3. Ganti alamat contoh berikut dengan IPv4 komputer server:

```cmd
set "EXPO_PUBLIC_API_URL=http://192.168.1.20:3000/api"
npm start
```

Buka aplikasi melalui Expo Go atau perangkat/emulator yang didukung, lalu login menggunakan akun ber-role SPG. Jalankan perintah pengaturan alamat API dan `npm start` pada jendela CMD yang sama. Variabel tersebut hanya berlaku selama jendela CMD itu masih digunakan. Jika IP server berubah, atur ulang alamat API pada jendela CMD dan mulai ulang Expo.

### 4. Desktop Kasir

Jalankan pada Windows yang sudah memasang .NET 10 SDK. Buka Command Prompt (CMD) pada folder utama project:

```cmd
cd desktop
dotnet run --project BeYou.Kasir.csproj
```

Jika API berjalan pada komputer yang sama, Desktop menggunakan `http://localhost:3000/api` secara otomatis.

Jika API berjalan pada komputer lain, atur alamat server sebelum menjalankan aplikasi:

```cmd
set "BEYOU_API_BASE_URL=http://192.168.1.20:3000/api"
dotnet run --project BeYou.Kasir.csproj
```

Ganti IP contoh dengan IPv4 komputer server. Login menggunakan akun ber-role KASIR.

Kasir dapat memproses draft dari antrean atau membuat pesanan langsung dari katalog. Aksi **Kembalikan ke antrean** melepas klaim tanpa menghapus draft, sedangkan **Tolak draft** membatalkan draft.

## Konfigurasi Jaringan

- Web yang dibuka pada komputer server menggunakan API lokal.
- Android Emulator mengakses komputer host melalui `10.0.2.2`.
- Perangkat fisik dan komputer server harus berada di jaringan yang sama dan menggunakan IPv4 komputer server sebagai alamat API.
- Jika client berada di komputer/perangkat lain, pastikan Windows Firewall mengizinkan koneksi masuk TCP port 3000.
- Semua client harus terhubung ke server API yang sama agar membaca data yang sama.

## Susunan Folder

```text
server/src/{auth,config,controllers,helpers,middlewares,models,routes,sql_scripts}
web/src/{api,components,screens,utils}
mobile/src/{api,components,screens,theme,utils}
desktop/{Forms,Models,Services}
docs/
```

Semua client mengakses REST API; hanya server yang mengakses database SQLite.

## Alur Penggunaan

1. ADMIN mengelola produk, pelanggan, akun pengguna, persediaan, penjualan, dan laporan melalui Web Admin.
2. SPG melihat katalog, mengelola pelanggan, dan mengirim draft pesanan melalui Mobile.
3. KASIR memvalidasi draft dan menyelesaikan checkout melalui Desktop.
4. Server API menyimpan transaksi dan perubahan stok ke database.

## Pembagian Tugas Project

| Anggota | Fokus |
|---|---|
| Kevin Federline | Koordinasi, API Produk, Web, dan koordinasi Auth |
| Jeffrey Kosasi | API Pelanggan, Mobile, dan integrasi Auth Mobile |
| Calvin Louis | API Penjualan, database, Auth API, dan Desktop |

Pembagian tugas developer berbeda dari role pengguna aplikasi, yaitu ADMIN, SPG, dan KASIR.

## Dokumentasi

- [Panduan Login dan Akun Pengguna](docs/login-guide.md)
- [Kontrak API](docs/api-contract.md)
- [Kontrak Database](docs/database-contract.md)
- [Panduan Server](server/readme.md)

## Email Pemulihan Akun

Fitur pengiriman email reset password memerlukan konfigurasi Gmail App Password pada environment server. Konfigurasi ini hanya diperlukan jika fitur reset melalui email akan digunakan; aplikasi tetap dapat dijalankan tanpa menyiapkan email. Jangan pernah commit file `.env` atau membagikan App Password.
