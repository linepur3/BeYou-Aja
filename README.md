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

Server membuat secret sesi lokal secara otomatis dan menyimpannya di `server/.local-auth-secret`. Database dibuat otomatis di `server/database.sqlite`. Keduanya tidak masuk Git. Tidak diperlukan file `.env` atau `.env.example`.

Saat database masih kosong, server membuat akun Admin development:

- Username: `admin`
- Kata sandi: `admin12345`

Kata sandi disimpan sebagai hash. Setelah login pertama, buka Pengaturan Akun untuk mengganti kata sandi dan mengisi email pemulihan. Jangan gunakan kata sandi awal ini untuk penggunaan online.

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

Mobile sudah diarahkan ke API lokal untuk Android Emulator (`10.0.2.2` mengarah ke komputer yang menjalankan emulator). Login memakai akun ber-role SPG.

#### Jika Mobile dijalankan di HP fisik atau server di komputer lain

Pastikan HP dan komputer server berada di jaringan Wi-Fi yang sama. Di komputer server, buka Command Prompt lalu jalankan `ipconfig` dan cari **IPv4 Address** pada adaptor Wi-Fi yang aktif. Ubah alamat di satu file, `mobile/src/api/client.ts`, pada konstanta `API_URL`: ganti `10.0.2.2` dengan IPv4 komputer server, misalnya `http://192.168.1.20:3000/api`. Web tetap memakai `localhost` bila dibuka di komputer server. Desktop tetap memakai `localhost` bila berjalan di komputer server yang sama; bila Desktop di komputer lain, ganti alamat dasar di `desktop/Services/ApiClient.cs`. Jadi Mobile di HP fisik hanya perlu perubahan Mobile; Desktop di PC berbeda hanya perlu perubahan Desktop. Pastikan firewall Windows mengizinkan koneksi masuk TCP port 3000. Server sudah menerima koneksi jaringan pada port tersebut. Jika alamat IP komputer berubah, perbarui nilai client yang berjalan di perangkat lain dan mulai ulang aplikasi.

### 4. Jalankan Desktop Kasir

Pada Windows dengan .NET 10 SDK, buka Command Prompt ke folder proyek:

```cmd
cd desktop
dotnet run --project BeYou.Kasir.csproj
```

Desktop memakai API lokal secara otomatis (`localhost`) saat API berjalan pada komputer yang sama. Jika server berjalan di komputer lain, ubah `BaseUrl` bawaan di `desktop/Services/ApiClient.cs` ke IPv4 komputer server; tidak perlu mengubah file Mobile atau Web. Login memakai akun ber-role KASIR.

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

Email pemulihan dan kata sandi diatur setelah pengguna login melalui menu Pengaturan Akun pada Web, Mobile, atau Desktop. Perubahan kata sandi memerlukan kata sandi saat ini. Admin dapat mengatur kata sandi sementara akun lain dari menu Pengguna di Web; pengguna harus menggantinya setelah login. Sistem ini tidak mengirim email otomatis atau tautan reset karena tidak menggunakan layanan SMTP. Email pemulihan disimpan sebagai informasi kontak akun, bukan sebagai mekanisme kirim reset otomatis.
