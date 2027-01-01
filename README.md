<div align="center">

# 👕 BeYou Aja — Sales Management System

**Sistem Informasi Penjualan BeYou Prestige Apparel**

Platform penjualan terintegrasi yang menghubungkan Admin, SPG, dan Kasir melalui aplikasi Web, Mobile, dan Desktop dalam satu REST API dan database terpusat.

![React](https://img.shields.io/badge/React-Frontend-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-Web%20%26%20Mobile-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![React Native](https://img.shields.io/badge/React_Native-Mobile-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Expo](https://img.shields.io/badge/Expo-Mobile%20Runtime-000020?style=for-the-badge&logo=expo&logoColor=white)
![C Sharp](https://img.shields.io/badge/C%23-Desktop-68217A?style=for-the-badge&logo=csharp&logoColor=white)
![.NET](https://img.shields.io/badge/.NET-10-512BD4?style=for-the-badge&logo=dotnet&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Backend-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-REST_API-000000?style=for-the-badge&logo=express&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-Database-003B57?style=for-the-badge&logo=sqlite&logoColor=white)

</div>

---

## 📖 Tentang Project

**BeYou Aja** merupakan sistem informasi penjualan yang dikembangkan untuk mendukung pengelolaan operasional penjualan produk pakaian jadi di BeYou Prestige Apparel.

Sistem ini dirancang dengan pendekatan multi-platform agar setiap bagian operasional dapat bekerja melalui aplikasi yang sesuai dengan perannya. Data produk, pelanggan, pesanan, transaksi, dan persediaan dikelola melalui satu backend sehingga seluruh platform menggunakan sumber data yang sama.

## 🧩 Platform Sistem

| Platform | Pengguna | Tanggung Jawab |
|---|---|---|
| 🖥️ **Web Admin** | ADMIN | Mengelola produk, pelanggan, akun pengguna, persediaan, penjualan, dan laporan. |
| 📱 **Mobile SPG** | SPG | Melihat katalog produk, mengelola pelanggan, serta membuat dan mengirim draft pesanan. |
| 🧾 **Desktop Kasir** | KASIR | Mengelola antrean draft pesanan, memvalidasi pesanan, dan menyelesaikan checkout. |
| ⚙️ **REST API** | Semua platform | Menangani autentikasi, proses bisnis, pertukaran data, dan akses database SQLite. |

## 🏗️ Arsitektur Sistem

Web Admin, Mobile SPG, dan Desktop Kasir terhubung ke REST API. API menerima permintaan dari aplikasi, membaca atau menyimpan data ke database SQLite, lalu mengirimkan hasilnya kembali ke aplikasi.

```mermaid
flowchart TD
    A["Web Admin"] <--> API["REST API<br/>Node.js + Express"]
    B["Mobile SPG"] <--> API
    C["Desktop Kasir"] <--> API
    API <--> DB[("SQLite Database")]
```

## ✨ Fitur Utama

### 🖥️ Web Admin
- Login dan autentikasi berdasarkan role aktif.
- Lupa kata sandi dan reset melalui tautan.
- Notifikasi aktivitas dan preferensi notifikasi Admin.
- Pengelolaan data produk.
- Pengelolaan data pelanggan.
- Pengelolaan akun pengguna dan role.
- Penyesuaian persediaan serta riwayat perubahan stok.
- Pemantauan riwayat penjualan.
- Dashboard dan laporan penjualan.

### 📱 Mobile SPG
- Login akun SPG.
- Melihat katalog produk.
- Mengelola data pelanggan.
- Membuat draft pesanan dan memilih pelanggan.
- Menambahkan produk ke draft, mengubah jumlah, dan mengirim draft ke antrean Kasir.
- Mengelola informasi akun.

### 🧾 Desktop Kasir
- Login akun Kasir.
- Melihat dan memuat ulang katalog produk serta data pelanggan dari API.
- Melihat antrean draft pesanan dari SPG.
- Mengklaim dan memproses draft pesanan.
- Mengembalikan draft ke antrean atau menolak draft.
- Membuat pesanan langsung dari katalog.
- Melakukan checkout dan mengelola informasi akun.

### ⚙️ REST API & Database
- Autentikasi dan pembatasan akses berdasarkan role aktif per sesi.
- Satu akun dapat memiliki satu atau beberapa role (ADMIN, SPG, KASIR).
- Reset kata sandi menggunakan token sekali pakai yang berlaku 30 menit.
- Notifikasi aktivitas untuk akun Admin.
- API terpusat untuk produk, pelanggan, pengguna, persediaan, penjualan, dan draft pesanan.
- Penyimpanan transaksi dan perubahan stok melalui server.
- Database SQLite yang diinisialisasi secara lokal oleh server.

## 🛠️ Tech Stack

| Bagian | Teknologi |
|---|---|
| Web Admin | React, TypeScript, Vite |
| Mobile SPG | React Native, TypeScript, Expo |
| Desktop Kasir | C#, Windows Forms, .NET 10 |
| Backend | Node.js, Express |
| Database | SQLite |
| HTTP Client | Axios |
| Version Control | Git & GitHub |

---

## 🚀 Installation & Setup

Panduan berikut menggunakan **Windows Command Prompt (CMD)**. Jalankan setiap platform pada jendela CMD yang berbeda agar seluruh proses dapat berjalan bersamaan.

### 1. Prerequisites

Pastikan perangkat sudah memiliki:

- Windows 10/11.
- [Git](https://git-scm.com/downloads).
- [Node.js 22.13 atau lebih baru](https://nodejs.org/).
- [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0) untuk Desktop Kasir.
- Android Studio/Android Emulator atau perangkat Android dengan Expo Go untuk Mobile SPG.

### 2. Clone Repository

Buka CMD pada folder tempat project ingin disimpan:

```cmd
git clone https://github.com/linepur3/BeYou-Aja.git
cd BeYou-Aja
```

Setelah proses clone selesai, struktur folder utama akan berisi `server`, `web`, `mobile`, `desktop`, dan `docs`.

### 3. Run Server API

Buka CMD pertama pada folder utama project:

```cmd
cd server
npm install
npm run dev
```

Server berjalan pada:

- API: `http://localhost:3000`
- Health check: `http://localhost:3000/api/health`

Biarkan jendela CMD server tetap terbuka selama platform lain digunakan. Pastikan health check dapat diakses sebelum melanjutkan.

### 4. Run Web Admin

Buka CMD kedua pada folder utama project:

```cmd
cd web
npm install
npm run dev
```

Buka alamat yang ditampilkan Vite, biasanya `http://localhost:5173`.

Untuk memeriksa build Web:

```cmd
npm run build
```

### 5. Run Mobile SPG

Buka CMD ketiga pada folder utama project:

```cmd
cd mobile
npm install
```

**Android Emulator**

Jika Server API berjalan di komputer yang sama, atur alamat API berikut sebelum menjalankan Expo:

```cmd
set "EXPO_PUBLIC_API_URL=http://10.0.2.2:3000/api"
npm start
```

**Perangkat Android Fisik**

1. Pastikan HP dan komputer yang menjalankan Server API terhubung ke jaringan Wi-Fi yang sama.
2. Di komputer server, jalankan `ipconfig` dan cari **IPv4 Address** dari adaptor jaringan yang digunakan.
3. Ganti alamat IP contoh di bawah dengan IPv4 komputer server:

```cmd
set "EXPO_PUBLIC_API_URL=http://192.168.1.20:3000/api"
npm start
```

Buka aplikasi melalui Expo Go atau perangkat/emulator yang didukung. Login menggunakan akun dengan role SPG.

> **Catatan:** Perintah `set` hanya berlaku pada jendela CMD yang sedang digunakan. Jalankan perintah pengaturan alamat API dan `npm start` pada jendela CMD yang sama. Jika IP server berubah, atur ulang alamat API dan mulai ulang Expo.

### 6. Run Desktop Kasir

Jalankan pada Windows yang sudah memasang .NET 10 SDK. Buka CMD ke folder utama project:

```cmd
cd desktop
dotnet run --project BeYou.Kasir.csproj
```

Jika Server API berjalan pada komputer yang sama, Desktop menggunakan `http://localhost:3000/api` secara otomatis.

Jika Server API berjalan pada komputer lain, atur alamat API sebelum menjalankan aplikasi:

```cmd
set "BEYOU_API_BASE_URL=http://192.168.1.20:3000/api"
dotnet run --project BeYou.Kasir.csproj
```

Ganti alamat IP contoh dengan IPv4 komputer server. Login menggunakan akun dengan role KASIR.

---

## 🔐 Login Awal

Jika database SQLite baru dibuat dan belum memiliki pengguna, server development akan membuat akun Admin awal:

| Informasi | Kredensial Awal |
|---|---|
| Username | `admin` |
| Password | `admin12345` |
| Role | `ADMIN` |

Pada login pertama, Admin wajib menyelesaikan pengaturan akun dengan mengisi username baru, email pemulihan, dan password baru. Setelah itu, Admin dapat membuat akun SPG dan KASIR melalui menu Pengguna.

**Penting:** akun default hanya dibuat ketika tabel pengguna masih kosong. Kredensial tersebut bukan akun online bersama dan tidak otomatis tersedia jika database sudah memiliki pengguna.

Lihat [Panduan Login dan Akun Pengguna](docs/login-guide.md) untuk langkah lengkap.

## 🌐 Konfigurasi Jaringan

- Web dan Desktop dapat menggunakan `localhost` jika berjalan pada komputer yang sama dengan server.
- Android Emulator mengakses host komputer melalui `10.0.2.2`.
- HP fisik menggunakan IPv4 komputer server dan harus berada pada jaringan yang sama.
- Jika client berada di perangkat lain, izinkan koneksi masuk TCP port `3000` pada Windows Firewall.
- Seluruh client harus diarahkan ke Server API yang sama agar menggunakan database yang sama.

## 🔄 Alur Operasional

1. **Admin** mengelola produk, pelanggan, pengguna, persediaan, dan memantau penjualan melalui Web Admin.
2. **SPG** memilih produk, mengelola pelanggan, lalu membuat dan mengirim draft pesanan melalui Mobile.
3. **Kasir** menerima draft pada antrean Desktop, memvalidasi pesanan, dan menyelesaikan checkout.
4. **Server API** menyimpan transaksi dan perubahan stok ke database SQLite.

## 📁 Project Structure

```text
BeYou-Aja/
├── server/       # REST API, autentikasi, dan SQLite
├── web/          # Web Admin (React + TypeScript)
├── mobile/       # Mobile SPG (React Native + Expo)
├── desktop/      # Desktop Kasir (C# Windows Forms)
└── docs/         # Kontrak API, database, dan panduan login
```

## 📚 Documentation

- [Panduan Login dan Akun Pengguna](docs/login-guide.md)
- [Kontrak API](docs/api-contract.md)
- [Kontrak Database](docs/database-contract.md)
- [Panduan Server](server/readme.md)

## 👥 Project Team

| Anggota | Tanggung Jawab |
|---|---|
| **Kevin Federline** | Project Manager, Web Admin, API Produk, koordinasi autentikasi |
| **Jeffrey Kosasi** | Mobile SPG, API Pelanggan, integrasi autentikasi Mobile |
| **Calvin Louis** | Desktop Kasir, API Penjualan, database, autentikasi API |

## 🔑 Autentikasi dan Pemulihan Kata Sandi

Satu akun dapat memiliki lebih dari satu role. Saat login, aplikasi mengirim role yang akan digunakan pada sesi tersebut: ADMIN untuk Web Admin, SPG untuk Mobile SPG, atau KASIR untuk Desktop Kasir. API memeriksa hak akses berdasarkan role aktif.

### Apa yang perlu disiapkan sebelum dan sesudah deployment

| Kondisi | `NODE_ENV` | Email reset | Yang perlu diatur |
|---|---|---|---|
| Development/lokal | `development` | Tidak dikirim; API mengembalikan `reset_url` dan `dev_otp` | Tidak perlu `GMAIL_APP_PASSWORD` |
| Production/deployment | `production` | Dikirim melalui Gmail | Isi `GMAIL_APP_PASSWORD` dan `WEB_APP_URL` |

**Jadi, jika aplikasi baru dijalankan di laptop atau jaringan lokal dan belum online/deploy, Anda tidak perlu membuat Gmail App Password.** Gunakan mode `NODE_ENV=development`. Template tersedia di `server/.env.example`; salin menjadi `server/.env` hanya jika ingin mengganti nilai default lokal.

Contoh konfigurasi development:

```env
NODE_ENV=development
GMAIL_APP_PASSWORD=
WEB_APP_URL=http://localhost:5173
```

Contoh konfigurasi production:

```env
NODE_ENV=production
GMAIL_APP_PASSWORD=abcdefghijklmnop
WEB_APP_URL=https://domain-web-admin-anda
```

Jangan commit `server/.env` atau nilai Gmail App Password. Setelah deployment production, buat Gmail App Password lalu isi variabel tersebut pada environment atau secret manager server production.

### Panduan membuat Gmail App Password

1. Pastikan akun Gmail pengirim sudah mengaktifkan **Verifikasi 2 Langkah** di Google Account.
2. Buka Google Account -> **Security** / **Keamanan** -> **2-Step Verification** / **Verifikasi 2 Langkah**.
3. Cari **App passwords** / **Sandi aplikasi**.
4. Pilih nama aplikasi, misalnya `BeYou Server`, lalu klik **Create** / **Buat**.
5. Google akan menampilkan password 16 karakter. Copy tanpa spasi ke variabel `GMAIL_APP_PASSWORD` pada `server/.env`.
6. Jangan gunakan password login Gmail biasa. Jangan menyimpan App Password di kode atau commit Git.

Contoh:

```env
NODE_ENV=production
GMAIL_APP_PASSWORD=abcdefghijklmnop
WEB_APP_URL=https://alamat-web-admin-anda
```

Pengirim email yang dipakai adalah email akun **ADMIN pertama yang aktif** pada database. Pastikan email tersebut benar dan aktif menerima email. Setelah mengubah `server/.env`, restart server Node.js agar konfigurasi baru dibaca.

### Cara menerima dan memeriksa kode verifikasi

1. Buka halaman lupa kata sandi dan masukkan email pemulihan akun.
2. Pesan berisi **kode OTP 6 digit** dan tautan reset dikirim ke alamat email pemulihan tersebut.
3. Masukkan kode OTP pada formulir reset. Kode berlaku **30 menit**, dapat digunakan sekali, dan akan terkunci setelah lima percobaan salah.
4. Jika email tidak muncul:
   - Tunggu beberapa menit karena pengiriman dapat tertunda.
   - Cek folder **Spam/Junk** dan folder **Promosi/Social**.
   - Cari subjek **`Kode Verifikasi Atur Ulang Kata Sandi BeYou`**.
   - Pastikan alamat email pemulihan pada akun sudah benar.
   - Tambahkan email pengirim ke daftar kontak jika pesan masuk ke Spam.
   - Minta kode baru jika kode lama sudah kedaluwarsa atau terlalu sering salah.

Di mode development, server tidak mengirim email. API mengembalikan `reset_url` dan `dev_otp` pada response untuk pengujian lokal. Nilai tersebut tidak boleh dikembalikan pada deployment production.

Formulir lupa/reset kata sandi saat ini tersedia pada Web Admin. API reset terpusat dapat digunakan Mobile SPG dan Desktop Kasir setelah UI pada kedua platform ditambahkan. UI reset Mobile dan Desktop belum tersedia.

## 🔔 Notifikasi

API menyimpan notifikasi aktivitas untuk akun yang memiliki role ADMIN. Web Admin menyediakan pusat notifikasi, status baca, hapus notifikasi, dan preferensi kategori. Ini merupakan notifikasi dalam aplikasi, bukan push notification ke perangkat Mobile.

## 🔒 Security Notes

- Jangan gunakan password awal Admin untuk deployment atau penggunaan online.
- Ganti kredensial Admin pada login pertama.
- Jangan commit file `.env`, database lokal, secret autentikasi, atau kredensial pribadi.
- Jangan mengembalikan token reset pada response production.
- Atur WEB_APP_URL agar tautan reset email mengarah ke Web Admin production.

---

<div align="center">

**BeYou Aja — PBAD Project**

Built with React, React Native, C#, Node.js, and SQLite.

</div>
