# BeYou API Server

REST API BeYou menggunakan Node.js, Express, dan SQLite untuk Web Admin, Mobile SPG, dan Desktop Kasir.

## Menjalankan server lokal

Buka Command Prompt (CMD) pada folder utama project, lalu jalankan:

```cmd
cd server
npm install
npm run dev
```

Untuk development lokal, `.env.example` tidak wajib disalin. Server membuat secret autentikasi lokal secara otomatis dan membuat database ketika diperlukan.

Untuk production atau untuk menguji pengiriman email, salin file template:

```cmd
cd server
copy .env.example .env
```

Isi `GMAIL_APP_PASSWORD` dengan App Password Gmail 16 karakter, lalu jangan commit file `.env` yang berisi nilai rahasia.

Server berjalan di `http://localhost:3000`. Endpoint pemeriksaan server dan database tersedia di:

```text
http://localhost:3000/api/health
```

Biarkan terminal server tetap terbuka selama aplikasi Web, Mobile, dan Desktop digunakan.

## Akun Admin awal (development)

Jika tabel pengguna belum memiliki akun, server development membuat akun awal berikut:

| Kolom | Nilai awal |
|---|---|
| Username | `admin` |
| Password | `admin12345` |
| Role | `ADMIN` |

Pada login pertama, sistem meminta Admin mengatur username, email pemulihan, dan password baru sebelum masuk ke workspace. Password baru harus minimal 8 karakter dan berbeda dari password awal. Simpan kredensial baru dengan aman.

Akun awal hanya dibuat ketika database belum memiliki pengguna. Jika database sudah berisi akun, kredensial awal di atas tidak otomatis dibuat ulang. Untuk langkah login Admin, pembuatan akun SPG/KASIR, dan pemulihan akun, lihat [Panduan Login](../docs/login-guide.md).

## Role dan sesi aplikasi

Satu akun dapat memiliki satu atau beberapa role melalui relasi `pengguna_role`. Saat login, setiap client harus meminta role aktif yang sesuai: `ADMIN` untuk Web Admin, `SPG` untuk Mobile SPG, atau `KASIR` untuk Desktop Kasir. Satu token sesi hanya mewakili satu role aktif; API memeriksa kembali role tersebut pada setiap request. Detail alur login ada pada [Panduan Login](../docs/login-guide.md) dan [Kontrak API](../docs/api-contract.md).

## Lupa kata sandi dan konfigurasi email

Endpoint reset kata sandi:
- POST /api/auth/password/reset/request
- POST /api/auth/password/reset

### Kapan Gmail App Password dibutuhkan

| Kondisi | Yang terjadi | Gmail App Password |
|---|---|---|
| Development/lokal | Server tidak mengirim email dan mengembalikan `reset_url` serta `dev_otp` untuk pengujian | Tidak perlu |
| Production/deployment | Server mengirim OTP dan tautan reset melalui Gmail | Wajib |

**Belum deploy atau hanya menjalankan server dengan `npm run dev`? Tidak perlu membuat atau mengisi Gmail App Password.** Konfigurasi development yang dapat digunakan:

```env
NODE_ENV=development
GMAIL_APP_PASSWORD=
WEB_APP_URL=http://localhost:5173
```

Saat sudah production/deployment, server mengirim tautan melalui Gmail. Siapkan environment berikut pada server (jangan commit nilainya):

```env
NODE_ENV=production
GMAIL_APP_PASSWORD=app_password_gmail_16_karakter
WEB_APP_URL=https://alamat-web-admin-anda
```

GMAIL_APP_PASSWORD adalah App Password Gmail 16 karakter, bukan password login Gmail. Akun Gmail pengirim adalah email akun ADMIN paling awal yang memiliki email. Pastikan akun tersebut dapat digunakan untuk mengirim email. WEB_APP_URL harus menunjuk ke origin Web Admin yang dapat diakses pengguna penerima.

### Membuat Gmail App Password

1. Aktifkan **Verifikasi 2 Langkah** pada akun Gmail pengirim.
2. Buka Google Account -> **Keamanan** -> **Verifikasi 2 Langkah** -> **Sandi aplikasi**.
3. Buat Sandi aplikasi baru untuk nama aplikasi `BeYou Server`.
4. Copy password 16 karakter ke `GMAIL_APP_PASSWORD`. Password ini bukan password login Gmail biasa.
5. Jangan commit nilai rahasia pada `server/.env`, dan restart server setelah variabel diperbarui.

Email pengirim diambil dari email akun ADMIN aktif paling awal. Pastikan akun tersebut memiliki email pemulihan yang benar.

### Memeriksa kode OTP

Pesan berisi kode OTP 6 digit dan tautan reset dikirim ke email pemulihan pengguna. Kode berlaku 30 menit dan dapat digunakan sekali. Setelah lima percobaan salah, minta kode baru.

Jika email tidak diterima:
- Tunggu beberapa menit lalu periksa folder inbox kembali.
- Cek folder **Spam/Junk**, **Promosi**, dan **Social**.
- Cari subjek **`Kode Verifikasi Atur Ulang Kata Sandi BeYou`**.
- Pastikan alamat email pemulihan pengguna sudah benar.
- Pastikan alamat email Admin pengirim sudah benar dan Gmail menerima Sandi aplikasi tersebut.

Saat ini UI lupa/reset kata sandi tersedia di Web Admin. Mobile SPG dan Desktop Kasir belum memiliki UI lupa/reset kata sandi; keduanya dapat memakai endpoint API yang sama setelah UI client ditambahkan. Token reset tidak boleh dikembalikan pada response production.

## Secret autentikasi dan database

- Secret autentikasi dibuat otomatis dan disimpan di `server/.local-auth-secret`.
- Database SQLite dibuat otomatis di `server/database.sqlite`.
- File lokal tersebut diabaikan oleh Git. Jangan hapus atau mengganti secret lokal secara sembarangan karena sesi/token yang sudah diterbitkan mungkin tidak lagi dapat diverifikasi.

## Struktur

```text
server/
  scripts/
  src/
    auth/
    config/
    controllers/
    helpers/
    middlewares/
    models/
    routes/
    sql_scripts/
  server.js
```

## Endpoint utama

| Modul | Prefix |
|---|---|
| Autentikasi | `/api/auth` |
| Pengguna | `/api/pengguna` |
| Produk | `/api/produk` |
| Persediaan | `/api/persediaan` |
| Pelanggan | `/api/pelanggan` |
| Penjualan | `/api/penjualan` |
| Draft pesanan | `/api/pesanan-sementara` |
| Notifikasi Admin | `/api/notifikasi` |

Detail endpoint tersedia pada [kontrak API](../docs/api-contract.md), sedangkan struktur database tersedia pada [kontrak database](../docs/database-contract.md).
