# BeYou API Server

REST API BeYou menggunakan **Node.js**, **Express.js**, dan **SQLite3**. Struktur server memisahkan routes, controllers, models, dan koneksi database.

## Fitur

- Memeriksa server dan koneksi database.
- Mengambil daftar produk dengan pencarian, filter, dan pagination.
- Mengambil detail produk berdasarkan ID.
- Membuat dan memperbarui produk.
- Mengaktifkan atau menonaktifkan produk.
- Membuat tabel database secara otomatis saat server dijalankan.

## Teknologi

- [Node.js](https://nodejs.org/) — runtime JavaScript.
- [Express.js](https://expressjs.com/) — framework untuk membuat REST API.
- [SQLite3](https://www.npmjs.com/package/sqlite3) — database.
- [dotenv](https://www.npmjs.com/package/dotenv) — membaca konfigurasi dari file `.env`.
- [cors](https://www.npmjs.com/package/cors) — mengatur akses lintas origin.

## Struktur Project

```text
project/
├── server.js
├── database.sqlite
├── .env
├── package.json
└── src/
    ├── config/
    │   └── database.js
    ├── controllers/
    │   └── productController.js
    ├── models/
    │   └── productModel.js
    ├── routes/
    │   └── productRoutes.js
    ├── sql_scripts/
    │   └── init.sql
    └── middlewares_helpers/
        └── sqlite3_helpers.js
```

**Catatan:** `database.sqlite` akan dibuat secara otomatis jika belum tersedia, bergantung pada konfigurasi koneksi database. Sesuaikan struktur di atas jika lokasi file di project berbeda.

## Instalasi

### 1. Clone atau download project

Jika project sudah ada di komputer, buka terminal di folder project tersebut.

### 2. Install dependencies

Jalankan perintah dari folder `server/`:

```bash
npm install
```

### 3. Konfigurasi environment

Bila ingin mengubah port default, buat file `.env` di folder `server/`:

```env
PORT=3000
```

### 4. Jalankan server

Jalankan perintah dari folder `server/`:

Jika `package.json` sudah memiliki script `start`:

```bash
npm start
```

Atau jalankan langsung:

```bash
node server.js
```

Jika berhasil, server akan berjalan di:

```text
http://localhost:3000
```

Database dan tabel akan diinisialisasi ketika server dijalankan, sesuai konfigurasi `database.js`.

## Database

Server menyimpan SQLite di `server/database.sqlite` dan membaca schema dari `server/src/sql_scripts/init.sql`. Saat startup, server membuat tabel dan indeks BeYou jika belum ada. Inisialisasi tidak menghapus data atau menjalankan seed; schema yang sudah ada tidak otomatis dimigrasikan.

Schema mencakup tabel `produk`, `pelanggan`, `penjualan`, dan `penjualan_detail`. ID dan foreign key memakai `TEXT`; harga dan nominal transaksi memakai `INTEGER`. Foreign key diaktifkan pada koneksi server sebelum schema diinisialisasi.

Detail kolom dan aturan integritas tercatat di `docs/database-contract.md`.

## API Endpoints

Base URL:

```text
http://localhost:3000/api/produk
```

| Method | Endpoint | Fungsi |
|---|---|---|
| GET | `/api/health` | Memeriksa server dan koneksi SQLite |
| GET | `/api/produk` | Mengambil daftar produk |
| GET | `/api/produk/:id` | Mengambil produk berdasarkan ID |
| POST | `/api/produk` | Membuat produk |
| PUT | `/api/produk/:id` | Memperbarui produk |
| PATCH | `/api/produk/:id/status` | Mengaktifkan atau menonaktifkan produk |

### Pemeriksaan kesehatan dan konfigurasi

`GET /api/health` menjalankan query ringan ke SQLite dan mengembalikan status sukses jika server serta database dapat digunakan. Port server dapat diatur melalui `PORT` pada environment atau file `.env`; jika tidak diatur, server menggunakan port `3000`.

Request JSON yang tidak valid dan error middleware dikembalikan dalam format JSON. Error internal dicatat di log server dan tidak dikirimkan sebagai detail internal kepada client.

### 1. Mengambil daftar produk

**Request**

```http
GET /api/produk
```

Parameter daftar mengikuti kontrak API: `page`, `limit`, `q`, `kategori`, `warna`, `ukuran`, `status`, dan `stok`.

### 2. Membuat produk

**Request**

```http
POST /api/produk
Content-Type: application/json
```

**Body**

```json
{
  "sku": "TSH-BLK-M",
  "nama_produk": "Basic T-Shirt",
  "kategori": "Kaos",
  "warna": "Hitam",
  "ukuran": "M",
  "harga_jual": 85000,
  "stok": 20
}
```

### 3. Memperbarui produk

**Request**

```http
PUT /api/produk/PRD-001
Content-Type: application/json
```

**Body**

```json
{
  "nama_produk": "Basic T-Shirt Premium",
  "harga_jual": 90000,
  "stok": 18
}
```

Stok dapat diubah lewat endpoint produk sesuai persetujuan tim. Produk tidak dihapus permanen; gunakan perubahan status.

### 4. Mengubah status produk

```http
PATCH /api/produk/PRD-001/status
Content-Type: application/json
```

```json
{"is_aktif": false}
```

## Contoh Respons API

Format respons mengikuti kontrak API BeYou.

**Respons berhasil**

```json
{"success": true, "data": {"id_produk": "ID-buatan-server", "sku": "TSH-BLK-M"}}
```

**Respons gagal**

```json
{"success": false, "error": {"code": "VALIDATION_ERROR", "message": "Data produk tidak valid."}}
```

Data di atas hanya contoh format; isi respons aktual bergantung pada endpoint dan implementasi controller.

## Alur Kerja Aplikasi

```text
Client
  |
  v
Routes
  |
  v
Controllers
  |
  v
Models
  |
  v
SQLite Helpers
  |
  v
SQLite Database
```

Penjelasan singkat:

- **Routes:** menentukan endpoint dan menghubungkannya ke controller.
- **Controllers:** menangani request, validasi input, dan response.
- **Models:** berisi operasi database untuk data produk.
- **SQLite Helpers:** menyediakan fungsi reusable seperti `dbRun`, `dbGet`, dan `dbAll`.
- **Database:** menyimpan data produk di SQLite.

## Catatan Pengembangan

- Gunakan parameter SQL (`?`) untuk menghindari penyusunan query dari input pengguna secara langsung.
- Validasi input sebelum menyimpan data ke database.
- Hindari mengunggah file `.env` atau database yang berisi data sensitif ke repository publik.
- Pastikan `server/src/sql_scripts/init.sql` dibaca dari lokasi yang benar oleh `database.js`.

## Lisensi

Project ini dibuat untuk keperluan pembelajaran dan dapat dikembangkan lebih lanjut sesuai kebutuhan.