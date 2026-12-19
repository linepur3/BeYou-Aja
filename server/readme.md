# BeYou API Server

REST API BeYou menggunakan Node.js, Express, dan SQLite untuk Web Admin, Mobile SPG, dan Desktop Kasir.

## Menjalankan lokal

Dari folder server/:

```powershell
npm install
npm run dev
```

Tidak perlu mengisi secret JWT manual. Saat pertama dijalankan, server membuat secret acak dan menyimpannya di file lokal .local-auth-secret agar sesi tetap berlaku setelah server dimulai ulang. File tersebut diabaikan Git.

Database lokal dibuat otomatis di database.sqlite. Jika tabel pengguna masih kosong, server development membuat Admin awal:

- Username: admin
- Kata sandi: Admin12345

Kata sandi disimpan sebagai hash. Ganti sebelum pemakaian nyata. Akun default development tidak dibuat saat NODE_ENV=production.

API berjalan pada http://localhost:3000; health check: GET /api/health.

## Gmail untuk reset kata sandi

Reset melalui email adalah fitur opsional. Untuk mengaturnya, salin .env.example menjadi .env lalu isi GMAIL_USER, GMAIL_APP_PASSWORD, dan WEB_APP_URL. Gunakan Gmail App Password, bukan kata sandi utama. Periksa koneksi dengan npm run verify:email. Jangan commit file .env atau database. JWT tetap dibuat otomatis dan tidak perlu diisi.

## Struktur

```text
server/
  scripts/                 # pemeriksaan konfigurasi email
  src/
    auth/                  # token, hashing password, dan layanan email
    config/                # koneksi, migrasi, dan seed Admin development
    controllers/            # handler endpoint
    helpers/                # query SQLite reusable
    middlewares/            # pemeriksaan JWT dan role
    models/                 # operasi data per entitas
    routes/                 # endpoint per modul
    sql_scripts/            # schema SQLite
  server.js                # konfigurasi API dan secret lokal
```

## Endpoint utama

| Modul | Prefix |
|---|---|
| Autentikasi | /api/auth |
| Pengguna | /api/pengguna |
| Produk | /api/produk |
| Persediaan | /api/persediaan |
| Pelanggan | /api/pelanggan |
| Penjualan | /api/penjualan |
| Draft pesanan | /api/pesanan-sementara |

Detail endpoint dan schema ada di kontrak API (../docs/api-contract.md) dan kontrak database (../docs/database-contract.md). Client mengakses data melalui REST API; hanya server yang membuka database SQLite.

