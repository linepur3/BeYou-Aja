# BeYou API Server

REST API BeYou menggunakan Node.js, Express, dan SQLite untuk Web Admin, Mobile SPG, dan Desktop Kasir.

## Menjalankan lokal

Buka Command Prompt pada folder proyek, lalu jalankan:

```cmd
cd server
npm install
copy .env.example .env
npm run dev
```

Email reset memakai satu akun Gmail bersama. Isi `GMAIL_APP_PASSWORD` di `server/.env` dengan App Password 16 karakter dari alamat email Admin paling awal; App Password berbeda dari kata sandi login Gmail dan memerlukan Verifikasi 2 Langkah pada akun Google. Pengguna menerima tautan reset di email pemulihan masing-masing. Jangan pernah commit file `.env` atau kredensialnya.

Secret JWT dibuat otomatis dan disimpan lokal di `.local-auth-secret`, sehingga server tetap bisa memeriksa sesi setelah dimulai ulang. Database dibuat otomatis di `database.sqlite`. File lokal tersebut diabaikan Git.

Jika tabel pengguna kosong, server development membuat akun Admin awal:

- Username: `admin`
- Kata sandi: `admin12345`

Kata sandi disimpan sebagai hash. Pada login pertama, Admin wajib mengatur username, email pemulihan, dan kata sandi baru sebelum masuk ke workspace.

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

- Admin awal development dibuat otomatis hanya ketika database belum memiliki pengguna, dengan username `admin` dan kata sandi `admin12345`. Login pertama mewajibkan setup username, email pemulihan, dan kata sandi baru sebelum membuka workspace.
- Secret sesi dibuat otomatis di `.local-auth-secret`; file tersebut harus tetap ada agar sesi lama tetap dapat diverifikasi setelah server restart.
- App Password Gmail hanya dibaca dari `server/.env`; tidak ada pengaturan pengirim email di layar Admin.
- Email reset dikirim melalui satu akun Gmail bersama; pengguna menerima tautan reset di alamat email terdaftar mereka.
- Permintaan reset hanya mengembalikan token umum, tidak membocorkan apakah email terdaftar. Token hanya dapat digunakan sekali dan perubahan kata sandi mencabut semua sesi aktif.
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

