# BeYou API Server

REST API BeYou menggunakan Node.js, Express, dan SQLite untuk Web Admin, Mobile SPG, dan Desktop Kasir.

## Menjalankan server lokal

Buka Command Prompt (CMD) pada folder utama project, lalu jalankan:

```cmd
cd server
npm install
npm run dev
```

Tidak perlu menyalin `.env.example` untuk menjalankan server. File tersebut tidak tersedia di repository saat ini. Server membuat secret autentikasi lokal secara otomatis dan membuat database ketika diperlukan.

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

## Konfigurasi email reset password (opsional)

Server tetap dapat dijalankan tanpa konfigurasi email. Jika fitur lupa password melalui email ingin digunakan, buat file `server/.env` secara manual dan isi:

```env
GMAIL_APP_PASSWORD=isi_app_password_gmail
```

Gunakan Gmail App Password, bukan password login Gmail. App Password memerlukan Verifikasi 2 Langkah pada akun Google. Email reset dikirim dari akun Gmail yang dikonfigurasi ke email pemulihan milik pengguna. Jangan commit `.env`, App Password, atau kredensial rahasia ke Git.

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

Detail endpoint tersedia pada [kontrak API](../docs/api-contract.md), sedangkan struktur database tersedia pada [kontrak database](../docs/database-contract.md).
