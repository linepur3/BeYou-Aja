# Panduan Login dan Akun Pengguna BeYou

Dokumen ini menjelaskan akun awal, pengelolaan role, login pada tiga platform, serta pemulihan kata sandi.

## 1. Login pertama sebagai Admin

Saat database lokal masih kosong dan server berjalan dalam mode development, server membuat akun awal:

| Informasi | Nilai |
|---|---|
| Username | `admin` |
| Password | `admin12345` |
| Role | `ADMIN` |

Langkah:
1. Jalankan Server API.
2. Jalankan Web Admin dan buka alamat Vite, biasanya `http://localhost:5173`.
3. Login menggunakan kredensial awal di atas.
4. Pada login pertama, lengkapi username baru, email pemulihan, dan kata sandi baru.
5. Setelah setup berhasil, gunakan kredensial baru untuk login berikutnya.

Akun awal hanya dibuat ketika tabel pengguna kosong. Jika database sudah memiliki akun, jangan menganggap kredensial awal tersebut tersedia. Seed akun awal tidak dijalankan pada production.

## 2. Akun dan role

Admin membuat akun melalui menu **Pengguna** pada Web Admin. Setiap akun dapat memiliki satu atau beberapa role:

| Role | Aplikasi utama | Fungsi |
|---|---|---|
| `ADMIN` | Web Admin | Mengelola pengguna, produk, pelanggan, persediaan, penjualan, dan laporan |
| `SPG` | Mobile SPG | Melihat katalog, mengelola pelanggan, serta membuat dan mengirim draft pesanan |
| `KASIR` | Desktop Kasir | Memproses draft pesanan dan melakukan checkout |

Satu akun dapat diberi beberapa role sekaligus. Contohnya, pemilik toko dapat memiliki role ADMIN, SPG, dan KASIR pada akun yang sama.

### Memilih role saat login

Aplikasi harus mengirim role yang sesuai dengan platform:
- Web Admin mengirim `role: "ADMIN"`.
- Mobile SPG mengirim `role: "SPG"`.
- Desktop Kasir mengirim `role: "KASIR"`.

API memeriksa apakah role tersebut memang terdaftar pada akun. Jika akun hanya memiliki satu role, API masih mendukung login tanpa parameter role untuk kompatibilitas. Jika akun memiliki lebih dari satu role, client wajib mengirim role yang ingin digunakan. Token sesi mewakili satu role aktif, bukan seluruh role akun sekaligus.

## 3. Pengaturan akun

- Pengguna dapat memperbarui email pemulihan miliknya.
- Pengguna yang masih dapat login dapat mengganti kata sandi dengan memasukkan kata sandi saat ini.
- Admin dapat memperbarui email atau mengatur kata sandi akun pengguna lain melalui menu **Pengguna**.
- Perubahan kata sandi, role, atau status akun dapat mencabut sesi yang sudah aktif.
- Nonaktifkan akun yang tidak lagi berhak mengakses sistem; jangan membuat akun bersama untuk beberapa orang.

## 4. Jika lupa kata sandi

Alur reset terdiri dari dua tahap:
1. Pengguna memasukkan email pemulihan pada formulir **Lupa kata sandi?**.
2. Pengguna membuka tautan reset, kemudian mengisi kata sandi baru minimal 8 karakter.

Token reset dibuat secara acak, disimpan di database hanya sebagai hash, berlaku selama 30 menit, dan hanya dapat digunakan satu kali. Setelah kata sandi berhasil diganti, sesi lama akun dicabut sehingga pengguna perlu login kembali.

### Perilaku berdasarkan environment

**Development lokal**
- Server tidak mengirim email.
- Jika email terdaftar pada akun aktif, API mengembalikan tautan reset lokal pada response.
- Buka tautan tersebut di browser Web Admin lokal untuk menyelesaikan reset.
- Email yang tidak terdaftar tetap menerima response umum tanpa tautan.

**Production**
- Server mengirim tautan reset ke email pemulihan akun.
- Server harus dikonfigurasi dengan `GMAIL_APP_PASSWORD` dan `WEB_APP_URL`.
- Token reset tidak dikembalikan pada response API.
- Jika layanan email belum dikonfigurasi, pengguna tidak dapat menyelesaikan reset melalui email dan perlu menghubungi administrator.

### Ketersediaan UI lintas platform

Saat ini formulir lupa/reset kata sandi tersedia di **Web Admin**. Endpoint reset berada di backend terpusat sehingga Mobile SPG dan Desktop Kasir dapat menggunakannya juga, tetapi UI pada kedua aplikasi tersebut masih perlu dibuat. Jangan menganggap fitur tersebut sudah tersedia di Mobile atau Desktop sebelum implementasi dan pengujiannya selesai.

## 5. Catatan keamanan

- Ganti kredensial awal Admin saat login pertama.
- Jangan membagikan password, token reset, JWT, atau Gmail App Password.
- Jangan commit file `.env`, database lokal, atau secret autentikasi.
- Gunakan email pemulihan yang dapat diakses pemilik akun.
- Jangan mengirim token reset melalui kanal publik atau menyimpan token mentah di log.
