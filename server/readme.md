# BeYou API Server

REST API BeYou menggunakan Node.js, Express, dan SQLite untuk Web Admin, Mobile SPG, dan Desktop Kasir.

## Menjalankan lokal

Buka Command Prompt pada folder proyek, lalu jalankan:

```cmd
cd server
npm install
npm run dev
```

Tidak perlu membuat atau menyalin file `.env` maupun `.env.example`. Secret JWT dibuat otomatis dan disimpan lokal di `.local-auth-secret`, sehingga server tetap bisa memeriksa sesi setelah dimulai ulang. Database dibuat otomatis di `database.sqlite`. Kedua file tersebut diabaikan Git.

Jika tabel pengguna kosong, server development membuat akun Admin awal:

- Username: `admin`
- Kata sandi: `admin12345`

Kata sandi disimpan sebagai hash. Ganti kata sandi awal dari menu Pengaturan Akun setelah login.

API berjalan di `http://localhost:3000`; pemeriksaan server dan database tersedia di `http://localhost:3000/api/health`.

## Struktur

```text
server/
  scripts/                 # utilitas API
  src/
    auth/                  # token dan hashing password
    config/                # database dan seed Admin development
    controllers/            # handler endpoint
    helpers/                # query SQLite
    middlewares/            # autentikasi dan pemeriksaan role
    models/                 # operasi data
    routes/                 # endpoint per modul
    sql_scripts/            # schema SQLite
  server.js
```

## Akun dan keamanan

- Admin awal dibuat otomatis hanya ketika database belum memiliki pengguna, dengan username `admin` dan kata sandi `admin12345`.
- Secret sesi dibuat otomatis di `.local-auth-secret`; file tersebut harus tetap ada agar sesi lama tetap dapat diverifikasi setelah server restart.
- Email pemulihan dan perubahan kata sandi diatur melalui endpoint akun terautentikasi. Sistem tidak mengirim email otomatis.
- Admin dapat menetapkan kata sandi sementara pengguna lain; sesi lama pengguna tersebut otomatis dicabut.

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

Detail endpoint ada di [kontrak API](../docs/api-contract.md), dan schema database ada di [kontrak database](../docs/database-contract.md).

