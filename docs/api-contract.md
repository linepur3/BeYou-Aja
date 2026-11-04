# Kontrak API — BeYou Prestige Apparel

> **Status: DRAFT v1 — untuk ditinjau dan disepakati tim.** Dokumen ini menetapkan rancangan antarmuka REST agar Web, Mobile, dan Desktop dapat dikembangkan secara paralel. Kontrak ini bukan bukti bahwa endpoint sudah diimplementasikan atau diuji. Perubahan skema database harus diselaraskan dengan dokumen ini.

## 1. Tujuan dan arsitektur

- Backend: Node.js + Express.
- Database: SQLite.
- Transport: HTTP dengan payload JSON.
- Web Admin (React + TypeScript), Mobile Sales Assistant (React Native + TypeScript), dan Desktop Kasir (C# WinForms) mengakses database **hanya melalui REST API**.
- Base path: `/api`.
- Tanggung jawab modul: Produk (Kevin), Pelanggan (Jeffrey), Penjualan dan Penjualan Detail serta schema SQL/Desktop Kasir (Calvin).

## 2. Konvensi umum

### 2.1 Request dan response
- Request body yang memiliki payload menggunakan `Content-Type: application/json`.
- Nama field JSON mengikuti nama kolom database dalam `snake_case`.
- ID berupa string (`TEXT`) dan dibuat oleh server; klien tidak mengirim ID saat membuat data.
- Nominal uang berupa integer rupiah, bukan floating point.
- Tanggal/waktu menggunakan ISO 8601 dengan zona waktu, misalnya `2026-11-02T14:30:00+07:00`.
- Boolean JSON digunakan untuk parameter/response API meskipun `is_aktif` disimpan sebagai integer SQLite (0/1).
- Field yang dikelola server seperti ID, nomor transaksi, tanggal transaksi, total, subtotal, dan harga historis tidak boleh dipercaya dari nilai kiriman klien.

### 2.2 Format response sukses
Response koleksi:
```json
{
  "success": true,
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 0,
    "total_pages": 0
  }
}
```
`meta` digunakan untuk endpoint daftar yang mendukung pagination.

Response satu objek:
```json
{
  "success": true,
  "data": {}
}
```

Response aksi tanpa payload khusus:
```json
{
  "success": true,
  "message": "Operasi berhasil."
}
```

### 2.3 Format response error
Semua error API menggunakan struktur konsisten:
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Data yang dikirim tidak valid.",
    "details": [
      {
        "field": "nama_produk",
        "message": "Field wajib diisi."
      }
    ]
  }
}
```
`details` boleh tidak ada jika tidak relevan. Jangan mengirim stack trace atau detail internal database kepada klien.

### 2.4 HTTP status code
| Status | Pemakaian |
|---|---|
| `200 OK` | GET, update, atau aksi berhasil |
| `201 Created` | Data baru berhasil dibuat |
| `400 Bad Request` | JSON/parameter tidak valid |
| `404 Not Found` | Data tidak ditemukan |
| `409 Conflict` | SKU/nomor transaksi duplikat, stok tidak cukup, atau perubahan status konflik |
| `422 Unprocessable Entity` | Payload dapat dibaca tetapi melanggar aturan bisnis |
| `500 Internal Server Error` | Kesalahan tak terduga di server |

Kode error yang disarankan: `VALIDATION_ERROR`, `NOT_FOUND`, `DUPLICATE_SKU`, `DUPLICATE_TRANSACTION_NUMBER`, `INSUFFICIENT_STOCK`, `INVALID_STATUS_TRANSITION`, `BUSINESS_RULE_VIOLATION`, `INTERNAL_ERROR`.

### 2.5 Pagination dan pencarian
Untuk endpoint daftar:
- Query umum: `page` (default 1), `limit` (default 20, maksimum 100), `q` untuk pencarian.
- Pagination memakai nilai integer positif; input tidak valid menghasilkan `400`.
- Pengurutan default harus stabil. Penjualan diurutkan dari tanggal terbaru; produk dan pelanggan diurutkan berdasarkan nama.
- Endpoint dapat menambah filter modul yang dijelaskan di bawah.

## 3. Modul Produk — Kevin

Bentuk objek produk:
```json
{
  "id_produk": "PRD-001",
  "sku": "TSH-BLK-M",
  "nama_produk": "Basic T-Shirt",
  "kategori": "Kaos",
  "warna": "Hitam",
  "ukuran": "M",
  "gambar_url": null,
  "harga_jual": 85000,
  "stok": 20,
  "is_aktif": true
}
```
Contoh ID di dokumen ini hanya ilustrasi.

| Method | Endpoint | Tujuan | Sukses |
|---|---|---|---|
| GET | `/api/produk` | Daftar produk | 200 |
| GET | `/api/produk/:id` | Detail produk | 200 |
| POST | `/api/produk` | Buat produk | 201 |
| PUT | `/api/produk/:id` | Perbarui field produk yang dapat diedit | 200 |
| PATCH | `/api/produk/:id/status` | Aktifkan/nonaktifkan produk | 200 |

Query tambahan untuk `GET /api/produk`: `kategori`, `warna`, `ukuran`, `status=aktif|nonaktif`, `stok=tersedia|habis`.

Contoh body `POST /api/produk`:
```json
{
  "sku": "TSH-BLK-M",
  "nama_produk": "Basic T-Shirt",
  "kategori": "Kaos",
  "warna": "Hitam",
  "ukuran": "M",
  "gambar_url": "https://storage.example.com/produk/PRD-001.jpg",
  "harga_jual": 85000,
  "stok": 20
}
```
`gambar_url` opsional dan dapat bernilai `null`. File gambar diunggah ke layanan penyimpanan secara terpisah; API menyimpan URL/path file ini. Server membuat `id_produk` dan menetapkan `is_aktif=true` secara default.

Aturan:
- `sku`, `nama_produk`, `kategori`, `warna`, dan `ukuran` wajib berupa string nonkosong setelah trim.
- `harga_jual` dan `stok` harus integer >= 0.
- `gambar_url` opsional; jika diberikan, harus berupa URL/path string nonkosong atau `null`.
- SKU harus unik; duplikat menghasilkan `409 DUPLICATE_SKU`.
- Produk yang sudah dipakai pada detail penjualan tidak dihapus permanen; gunakan status nonaktif.
- Produk nonaktif tidak boleh ditambahkan ke transaksi baru.
- `stok` dapat disunting melalui endpoint produk hanya jika tim menyetujui bahwa penyesuaian stok manual memang termasuk ruang lingkup. Perubahan stok akibat transaksi tetap dikelola modul Penjualan agar konsisten.

## 4. Modul Pelanggan — Jeffrey

Bentuk objek pelanggan:
```json
{
  "id_pelanggan": "CUS-001",
  "nama_pelanggan": "Ayu",
  "no_telepon": "081234567890",
  "alamat": "Medan"
}
```

| Method | Endpoint | Tujuan | Sukses |
|---|---|---|---|
| GET | `/api/pelanggan` | Daftar pelanggan | 200 |
| GET | `/api/pelanggan/:id` | Detail pelanggan | 200 |
| POST | `/api/pelanggan` | Buat pelanggan | 201 |
| PUT | `/api/pelanggan/:id` | Perbarui data pelanggan | 200 |

Aturan:
- `nama_pelanggan` wajib berupa string nonkosong setelah trim.
- `no_telepon` dan `alamat` opsional; jika dikirim harus berupa string atau `null`.
- Pencarian `q` dapat mencocokkan nama dan nomor telepon.
- Pelanggan yang sudah memiliki riwayat penjualan tidak dihapus permanen.
- Sesuai rancangan database awal, setiap penjualan harus memiliki `id_pelanggan` yang valid. Record pelanggan umum/anonim belum ditetapkan; jangan membuatnya diam-diam tanpa kesepakatan tim.

## 5. Modul Penjualan dan Penjualan Detail — Calvin

Detail penjualan ditampilkan sebagai bagian dari resource penjualan, bukan dibuat melalui endpoint publik terpisah untuk menghindari detail yatim. API tetap dapat memiliki route detail untuk membaca satu transaksi.

| Method | Endpoint | Tujuan | Sukses |
|---|---|---|---|
| POST | `/api/penjualan` | Buat transaksi beserta detailnya | 201 |
| GET | `/api/penjualan` | Daftar/riwayat transaksi | 200 |
| GET | `/api/penjualan/:id` | Detail transaksi beserta item | 200 |
| PATCH | `/api/penjualan/:id/status` | Ubah status transaksi sesuai transisi yang diizinkan | 200 |

Query tambahan untuk daftar penjualan: `status`, `tanggal_mulai`, `tanggal_selesai`, `id_pelanggan`, `q` (nomor transaksi atau nama pelanggan).

Contoh body `POST /api/penjualan`:
```json
{
  "id_pelanggan": "CUS-001",
  "metode_bayar": "Tunai",
  "jumlah_bayar": 170000,
  "items": [
    {
      "id_produk": "PRD-001",
      "qty": 2
    }
  ]
}
```
Klien hanya mengirim ID produk dan qty. API membaca harga terbaru dari database dan menghitung harga satuan, subtotal, dan total. Harga, subtotal, total, nomor transaksi, ID, waktu transaksi, dan status awal ditetapkan oleh server.

Bentuk response `POST /api/penjualan` dan `GET /api/penjualan/:id`:
```json
{
  "success": true,
  "data": {
    "id_penjualan": "SALE-001",
    "no_penjualan": "PJ-00001",
    "id_pelanggan": "CUS-001",
    "tanggal_penjualan": "2026-11-02T14:30:00+07:00",
    "metode_bayar": "Tunai",
    "status": "Tertunda",
    "total_penjualan": 170000,
    "jumlah_bayar": 170000,
    "items": [
      {
        "id_detail": "DET-001",
        "id_produk": "PRD-001",
        "sku": "TSH-BLK-M",
        "nama_produk": "Basic T-Shirt",
        "qty": 2,
        "harga_satuan": 85000,
        "subtotal": 170000
      }
    ]
  }
}
```

Aturan validasi:
- `id_pelanggan` wajib dan harus ada di database.
- `metode_bayar` hanya `Tunai`, `QRIS`, `Debit`, atau `Kredit`.
- `items` harus berisi setidaknya satu item; setiap `qty` adalah integer > 0.
- Produk harus ada, aktif, dan stok mencukupi pada saat stok dikurangi.
- `jumlah_bayar` harus integer rupiah >= 0. **Usulan v1:** pembayaran penuh; nilainya harus sama dengan `total_penjualan`. Jika kasir perlu mencatat uang tunai yang diterima dan kembalian, skema perlu ditambah atau disepakati sebelum implementasi.
- Semua detail, total, perubahan status, dan perubahan stok yang terkait harus dijalankan secara atomik menggunakan transaksi SQLite.
- Nomor penjualan harus unik dan dibuat server.
- Untuk mencegah manipulasi, server tidak menggunakan harga/total dari payload klien.

### Transisi status dan stok — keputusan yang perlu disepakati
Status database yang tersedia: `Tertunda`, `Selesai`, `Dibatalkan`.

Usulan awal untuk ditinjau:
1. `POST /api/penjualan` membuat transaksi berstatus `Tertunda`.
2. Stok **belum** dikurangi saat transaksi masih `Tertunda`.
3. Transisi `Tertunda -> Selesai` memeriksa stok lalu mengurangi stok dan mengubah status dalam satu transaksi SQLite.
4. Transisi `Tertunda -> Dibatalkan` tidak mengubah stok.
5. `Selesai` dan `Dibatalkan` adalah status final; tidak boleh berpindah kembali.
6. Pengurangan stok dan perubahan status harus atomik. Dua transaksi yang bersaing tidak boleh membuat stok negatif.

Ini adalah **usulan**, bukan keputusan final. Tim harus memastikan alur tersebut sesuai dengan cara kerja Desktop Kasir. Jika penjualan langsung selesai saat pembayaran diproses, kontrak dapat disederhanakan agar endpoint pembuatan transaksi langsung menyelesaikan transaksi dan mengurangi stok.

## 6. Aturan lintas modul

- API harus mengaktifkan foreign key SQLite pada **setiap koneksi** (`PRAGMA foreign_keys = ON`).
- Operasi yang menyentuh penjualan, detail, total, dan stok harus memakai transaksi SQLite (`BEGIN`/commit/rollback atau mekanisme transaksi library yang setara).
- Gunakan parameterized queries; jangan membangun SQL dari input pengguna.
- Jangan menghapus produk/pelanggan yang direferensikan riwayat transaksi.
- Error database harus dipetakan ke format error API; jangan bocorkan SQL mentah atau stack trace.
- Semua client harus menggunakan kontrak dan nilai enum yang sama; jangan membuat variasi field per platform.

## 7. Checklist pengujian integrasi

- [ ] CRUD Produk: data valid, field wajib kosong, SKU duplikat, ID tidak ditemukan.
- [ ] CRUD Pelanggan: nama kosong, pencarian, ID tidak ditemukan.
- [ ] Penjualan: pelanggan tidak ada, produk nonaktif, qty nol/negatif, stok tidak cukup, item kosong.
- [ ] Harga dan total dihitung server, bukan dari payload klien.
- [ ] Penjualan Detail tersimpan bersama header transaksi; kegagalan satu bagian me-rollback seluruh operasi.
- [ ] Stok tidak pernah negatif dan pembatalan tidak memulihkan stok dua kali.
- [ ] Filter tanggal/status dan pagination menghasilkan hasil konsisten.
- [ ] Web, Mobile, dan Desktop mengirim/ menerima nama field serta format error yang sama.

## 8. Hal yang perlu disepakati sebelum implementasi final

1. Apakah pelanggan umum/anonim diperbolehkan atau semua penjualan wajib terkait pelanggan terdaftar?
2. Apakah stok dikurangi ketika transaksi dibuat atau ketika status berubah menjadi `Selesai`?
3. Apakah pembayaran wajib lunas, atau perlu mendukung uang tunai diterima, kembalian, dan/atau pembayaran parsial?
4. Apakah transaksi yang sudah `Selesai` dapat dibatalkan? Jika iya, aturan pengembalian stok dan auditnya harus ditentukan.
5. Format ID dan nomor transaksi final serta apakah kolom audit `created_at`/`updated_at` diperlukan.

Dokumen ini sengaja mencatat keputusan yang belum disepakati, agar tiap anggota tidak mengimplementasikan aturan yang berbeda. Perbarui dokumen ini sebelum mengubah skema atau membuat integrasi yang bergantung pada keputusan tersebut.
