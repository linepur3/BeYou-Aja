# Kontrak API — BeYou Prestige Apparel

> **Status: IMPLEMENTATION SNAPSHOT + TARGET PROPOSAL.** Bagian 1–10 merekam kontrak dan perilaku endpoint yang ditemukan pada source code repository `linepur3/BeYou-Aja---PBAD`, branch `main`, commit dasar `746bb86` (9 Desember 2026). Bagian 11–14 berisi rancangan Authentication, Authorization, dan Draft Order yang belum tersedia di source code. Pemeriksaan source code tidak otomatis berarti seluruh endpoint telah lulus pengujian runtime.

## 1. Tujuan dan arsitektur

- Backend: Node.js + Express; database: SQLite; transport: HTTP/JSON; base path: `/api`.
- Web Admin menggunakan REST API melalui `web/src/productApi.ts`, `web/src/customerApi.ts`, dan `web/src/salesApi.ts` untuk modul Produk, Pelanggan, dan Penjualan.
- Modul Penjualan Web memuat daftar melalui `GET /api/penjualan`, meminta detail per transaksi melalui `GET /api/penjualan/:id`, membuat transaksi melalui `POST /api/penjualan`, dan mengubah status melalui `PATCH /api/penjualan/:id/status`.
- Data penjualan ditampilkan dari state aplikasi yang bersumber dari API; objek transaksi sementara pada form hanya menjadi payload sebelum dikirim ke API, bukan penyimpanan demo/localStorage.
- Kode Mobile dan Desktop tidak termasuk dalam snapshot ini. Dokumen ini tidak menyatakan bahwa kedua client sudah terintegrasi.
- Kode Mobile dan Desktop tidak termasuk dalam snapshot ini. Dokumen ini tidak menyatakan bahwa kedua client sudah terintegrasi.
- Client tidak mengakses file SQLite secara langsung.

## 2. Konvensi umum

### 2.1 Request

- Request body menggunakan JSON dan `Content-Type: application/json`.
- Nama field menggunakan `snake_case`.
- ID disimpan sebagai `TEXT` dan dibuat oleh server menggunakan UUID.
- Nominal uang dikirim sebagai integer rupiah.
- `is_aktif` dikirim sebagai Boolean JSON, meskipun disimpan sebagai integer `0` atau `1` di SQLite.
- Server menghitung total dan subtotal penjualan dari harga produk di database. Client tidak mengirim harga satuan atau subtotal.
- Untuk request Penjualan, implementasi saat ini mewajibkan client mengirim `tanggal_penjualan` dan `status`.

### 2.2 Format response sukses

Response koleksi Produk dan Pelanggan:

~~~json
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
~~~

Response satu objek:

~~~json
{
  "success": true,
  "data": {}
}
~~~

Response aksi DELETE:

~~~json
{
  "success": true,
  "message": "Operasi berhasil.",
  "data": {}
}
~~~

GET daftar Penjualan saat ini hanya mengembalikan `success` dan `data`; belum ada `meta`.

### 2.3 Format response error

Controller menggunakan struktur umum berikut:

~~~json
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
~~~

`details` dapat tidak disertakan atau memiliki bentuk tambahan sesuai kasus validasi. Error internal tidak dimaksudkan untuk mengirim stack trace kepada client.

### 2.4 HTTP status

| Status | Pemakaian |
|---|---|
| `200 OK` | GET, PUT, PATCH, dan DELETE berhasil |
| `201 Created` | POST berhasil membuat data |
| `400 Bad Request` | Validasi body atau parameter gagal |
| `404 Not Found` | Produk, pelanggan, atau transaksi tidak ditemukan |
| `409 Conflict` | Data duplikat, referensi foreign key, stok tidak cukup, produk nonaktif, pelanggan/produk masih digunakan, atau transisi status tidak valid |
| `500 Internal Server Error` | Kesalahan tak terduga di server |

HTTP `422` belum digunakan oleh controller yang diperiksa.

### 2.5 Pagination dan pengurutan

- Produk dan Pelanggan menerima `page` (default `1`) dan `limit` (default `20`, maksimum `100`), serta mengembalikan `meta`.
- Produk diurutkan berdasarkan `nama_produk` ascending, lalu `id_produk`; Pelanggan berdasarkan `nama_pelanggan` ascending, lalu `id_pelanggan`.
- Penjualan diurutkan berdasarkan `tanggal_penjualan` terbaru, lalu `no_penjualan` terbaru.
- GET daftar Penjualan belum mengimplementasikan pagination atau filter.

## 3. Modul Produk

### 3.1 Bentuk objek

~~~json
{
  "id_produk": "UUID-yang-dibuat-server",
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
~~~

ID aktual berupa UUID, bukan format contoh `PRD-001`.

### 3.2 Endpoint

| Method | Endpoint | Perilaku saat ini | Sukses |
|---|---|---|---|
| GET | `/api/produk` | Daftar, pagination, pencarian, dan filter | 200 |
| GET | `/api/produk/:id` | Detail produk | 200 |
| POST | `/api/produk` | Membuat produk; ID dibuat server, status aktif default | 201 |
| PUT | `/api/produk/:id` | Memperbarui satu atau lebih field yang diizinkan | 200 |
| PATCH | `/api/produk/:id/status` | Mengubah status aktif/nonaktif | 200 |
| DELETE | `/api/produk/:id` | Menghapus produk jika tidak terhalang foreign key | 200 |

### 3.3 Query GET daftar

| Parameter | Fungsi / nilai |
|---|---|
| `page` | Halaman, default `1` |
| `limit` | Data per halaman, default `20`, maksimum `100` |
| `q` | Mencari SKU, nama, kategori, warna, atau ukuran |
| `kategori`, `warna`, `ukuran` | Filter dengan kecocokan persis |
| `status` | `aktif` atau `nonaktif` |
| `stok` | `tersedia` berarti stok > 0; `habis` berarti stok = 0 |

Pagination harus berupa integer valid. Status atau filter stok di luar nilai yang disebutkan menghasilkan `400`.

### 3.4 POST Produk

~~~json
{
  "sku": "TSH-BLK-M",
  "nama_produk": "Basic T-Shirt",
  "kategori": "Kaos",
  "warna": "Hitam",
  "ukuran": "M",
  "gambar_url": null,
  "harga_jual": 85000,
  "stok": 20
}
~~~

- `sku`, `nama_produk`, `kategori`, `warna`, dan `ukuran` wajib berupa string nonkosong setelah trim.
- `harga_jual` dan `stok` wajib integer >= 0.
- `gambar_url` opsional dan dapat berupa string atau `null`.
- `is_aktif` tidak dikirim saat membuat produk; database memberikan nilai default aktif.
- SKU duplikat menghasilkan `409 DUPLICATE_SKU`.

### 3.5 PUT dan PATCH Produk

PUT menerima satu atau lebih field: `sku`, `nama_produk`, `kategori`, `warna`, `ukuran`, `gambar_url`, `harga_jual`, dan `stok`. Field yang dikirim divalidasi. Field teks yang diubah harus nonkosong; `gambar_url` dapat berupa string atau `null`; harga dan stok integer >= 0.

PATCH `/api/produk/:id/status` menerima:

~~~json
{
  "is_aktif": false
}
~~~

`is_aktif` wajib Boolean. Produk tidak ditemukan menghasilkan `404`.

### 3.6 DELETE Produk

DELETE menghapus produk permanen apabila ditemukan dan tidak direferensikan oleh detail penjualan. Jika masih digunakan transaksi, foreign key SQLite menolak penghapusan dengan `409 PRODUCT_IN_USE`. Produk yang pernah digunakan dalam detail penjualan sebaiknya dinonaktifkan, bukan dihapus.

## 4. Modul Pelanggan

### 4.1 Bentuk objek

~~~json
{
  "id_pelanggan": "UUID-yang-dibuat-server",
  "nama_pelanggan": "Ayu",
  "no_telepon": "081234567890",
  "alamat": "Medan"
}
~~~

ID aktual berupa UUID, bukan format contoh `CUS-001`.

### 4.2 Endpoint

| Method | Endpoint | Perilaku saat ini | Sukses |
|---|---|---|---|
| GET | `/api/pelanggan` | Daftar, pagination, dan pencarian | 200 |
| GET | `/api/pelanggan/:id` | Detail pelanggan | 200 |
| POST | `/api/pelanggan` | Membuat pelanggan; ID dibuat server | 201 |
| PUT | `/api/pelanggan/:id` | Memperbarui satu atau lebih field | 200 |
| DELETE | `/api/pelanggan/:id` | Menghapus pelanggan tanpa riwayat penjualan | 200 |

### 4.3 Query GET daftar

| Parameter | Fungsi |
|---|---|
| `page` | Halaman, default `1` |
| `limit` | Data per halaman, default `20`, maksimum `100` |
| `q` | Pencarian nama atau nomor telepon |

Response memiliki `data` dan `meta` pagination.

### 4.4 POST dan PUT Pelanggan

~~~json
{
  "nama_pelanggan": "Ayu",
  "no_telepon": "081234567890",
  "alamat": "Medan"
}
~~~

- `nama_pelanggan` wajib pada POST, berupa string nonkosong setelah trim.
- `no_telepon` dan `alamat` opsional; jika dikirim harus string atau `null`.
- PUT menerima satu atau lebih field yang dapat diedit.
- ID dibuat server. Daftar diurutkan berdasarkan nama secara ascending.

### 4.5 DELETE Pelanggan

- ID tidak ditemukan: `404 NOT_FOUND`.
- Pelanggan memiliki setidaknya satu record pada tabel `penjualan`: `409 CUSTOMER_HAS_SALES`.
- Pelanggan tanpa riwayat penjualan dihapus dan menghasilkan `200`.

Contoh response:

~~~json
{
  "success": true,
  "message": "Pelanggan berhasil dihapus.",
  "data": {
    "id_pelanggan": "UUID-pelanggan"
  }
}
~~~

Foreign key `ON DELETE RESTRICT` pada tabel `penjualan` menjadi perlindungan tambahan.

## 5. Modul Penjualan dan Penjualan Detail

### 5.1 Bentuk header

~~~json
{
  "id_penjualan": "UUID-yang-dibuat-server",
  "no_penjualan": "PJ-00001",
  "id_pelanggan": "UUID-pelanggan",
  "tanggal_penjualan": "2026-11-07T10:30:00.000Z",
  "metode_bayar": "Tunai",
  "status": "Tertunda",
  "total_penjualan": 170000,
  "jumlah_bayar": 100000
}
~~~

ID berupa UUID. Nomor transaksi dibuat server dengan pola `PJ-` dan nomor urut lima digit berdasarkan nomor terbesar yang ditemukan.

### 5.2 Endpoint

| Method | Endpoint | Perilaku saat ini | Sukses |
|---|---|---|---|
| GET | `/api/penjualan` | Seluruh header transaksi, diurutkan terbaru | 200 |
| GET | `/api/penjualan/:id` | Header beserta array `detail` | 200 |
| POST | `/api/penjualan` | Membuat transaksi dan detail serta langsung mengurangi stok | 201 |
| PATCH | `/api/penjualan/:id/status` | Mengubah status sesuai transisi yang diizinkan | 200 |

Belum ada endpoint DELETE Penjualan.

### 5.3 GET daftar

GET `/api/penjualan` saat ini:
- Belum mendukung pagination.
- Belum mengimplementasikan filter `status`, `tanggal_mulai`, `tanggal_selesai`, `id_pelanggan`, atau `q`.
- Mengembalikan array header pada `data`, tanpa detail item.
- Mengurutkan berdasarkan tanggal terbaru, lalu nomor transaksi terbaru.

~~~json
{
  "success": true,
  "data": [
    {
      "id_penjualan": "UUID-penjualan",
      "no_penjualan": "PJ-00001",
      "id_pelanggan": "UUID-pelanggan",
      "tanggal_penjualan": "2026-11-07T10:30:00.000Z",
      "metode_bayar": "Tunai",
      "status": "Tertunda",
      "total_penjualan": 170000,
      "jumlah_bayar": 100000
    }
  ]
}
~~~

### 5.4 POST Penjualan

Request yang diterima saat ini:

~~~json
{
  "id_pelanggan": "UUID-pelanggan",
  "tanggal_penjualan": "2026-11-07T10:30:00+07:00",
  "metode_bayar": "Tunai",
  "status": "Tertunda",
  "jumlah_bayar": 100000,
  "detail": [
    {
      "id_produk": "UUID-produk",
      "qty": 2
    }
  ]
}
~~~

Implementasi menggunakan `detail`, bukan `items`; client wajib mengirim `tanggal_penjualan` dan `status`.

Validasi saat ini:
- `id_pelanggan` wajib berupa string nonkosong dan harus ada di database.
- `tanggal_penjualan` wajib berupa string yang dapat dibaca JavaScript Date dan mengandung karakter `T`; server menyimpannya sebagai ISO UTC melalui `toISOString()`.
- `metode_bayar`: `Tunai`, `QRIS`, `Debit`, atau `Kredit`.
- `status` saat dibuat hanya `Tertunda` atau `Selesai`.
- `jumlah_bayar` wajib integer >= 0.
- `detail` wajib array nonkosong. Setiap item memerlukan `id_produk` string nonkosong dan `qty` integer > 0.
- ID produk yang sama tidak boleh muncul lebih dari sekali dalam satu request.
- Status `Tertunda` hanya boleh menggunakan metode `Tunai`.
- Semua produk harus ditemukan, aktif, dan memiliki stok yang cukup.
- Harga satuan diambil dari database; total dan subtotal dihitung server.
- Pada status `Tertunda`, jumlah bayar boleh 0 sampai total, tetapi tidak boleh melebihi total.
- Pada status `Selesai`, jumlah bayar minimal harus sama dengan total; nilai lebih besar diperbolehkan.
- ID dan nomor transaksi dibuat server.
- Penyimpanan header, detail, dan pengurangan stok dijalankan dalam transaksi SQLite.

### 5.5 Response detail

GET `/api/penjualan/:id` dan response POST mengembalikan properti `detail`, bukan `items`.

~~~json
{
  "success": true,
  "data": {
    "id_penjualan": "UUID-penjualan",
    "no_penjualan": "PJ-00001",
    "id_pelanggan": "UUID-pelanggan",
    "tanggal_penjualan": "2026-11-07T03:30:00.000Z",
    "metode_bayar": "Tunai",
    "status": "Tertunda",
    "total_penjualan": 170000,
    "jumlah_bayar": 100000,
    "detail": [
      {
        "id_detail": "UUID-detail",
        "id_penjualan": "UUID-penjualan",
        "id_produk": "UUID-produk",
        "qty": 2,
        "harga_satuan": 85000,
        "subtotal": 170000
      }
    ]
  }
}
~~~

Objek detail berisi `id_detail`, `id_penjualan`, `id_produk`, `qty`, `harga_satuan`, dan `subtotal`. `sku` serta `nama_produk` belum disertakan.

### 5.6 PATCH status

Request:

~~~json
{
  "status": "Dibatalkan"
}
~~~

Status yang diterima: `Tertunda`, `Selesai`, `Dibatalkan`.

| Status saat ini | Status berikutnya | Hasil |
|---|---|---|
| Tertunda | Selesai | Diizinkan |
| Tertunda | Dibatalkan | Diizinkan |
| Selesai | Dibatalkan | Diizinkan |
| Dibatalkan | Status lain | Ditolak |
| Sama dengan status saat ini | Tetap | Berhasil tanpa perubahan |

Transisi tidak valid menghasilkan `409 INVALID_STATUS_TRANSITION`; transaksi yang tidak ditemukan menghasilkan `404 NOT_FOUND`.

### 5.7 Perilaku stok saat ini

Stok dikurangi **ketika POST Penjualan berhasil dibuat**, baik status awal `Tertunda` maupun `Selesai`.

- Header, detail, dan pengurangan stok berlangsung dalam transaksi SQLite.
- Jika stok tidak cukup pada saat update database, transaksi di-rollback dan API mengembalikan `409 INSUFFICIENT_STOCK`.
- Transisi `Tertunda` ke `Selesai` tidak mengurangi stok lagi.
- Transisi `Tertunda` atau `Selesai` ke `Dibatalkan` mengembalikan stok sesuai detail transaksi.
- Status `Dibatalkan` tidak dapat diubah kembali.
- Permintaan dengan status yang sama tidak memulihkan stok dua kali.

Perilaku ini berbeda dari usulan awal yang mengurangi stok ketika status berubah menjadi `Selesai`. Bagian ini mendokumentasikan kode saat ini, bukan menetapkan bahwa alur tersebut merupakan keputusan bisnis final.

## 6. Database dan aturan lintas modul

Berdasarkan `server/src/sql_scripts/init.sql` dan konfigurasi database:
- Tabel: `produk`, `pelanggan`, `penjualan`, dan `penjualan_detail`.
- Primary key menggunakan `TEXT`; SKU dan nomor penjualan memiliki UNIQUE constraint.
- Harga, stok, jumlah bayar, total, dan subtotal menggunakan INTEGER.
- Nilai tersebut tidak boleh negatif; qty detail harus > 0; subtotal harus sama dengan `qty * harga_satuan`.
- `is_aktif` hanya bernilai 0 atau 1.
- Metode pembayaran dibatasi ke `Tunai`, `QRIS`, `Debit`, `Kredit`.
- Status penjualan dibatasi ke `Tertunda`, `Selesai`, `Dibatalkan`.
- Foreign key pelanggan, produk, dan detail penjualan menggunakan `ON DELETE RESTRICT`.
- Foreign key SQLite diaktifkan saat inisialisasi koneksi database.
- Nilai query menggunakan parameter; pembuatan Penjualan dan perubahan status memakai `BEGIN IMMEDIATE`, `COMMIT`, dan `ROLLBACK`.

## 7. Error penting per modul

| Modul | HTTP | Kode | Kondisi |
|---|---:|---|---|
| Produk | 400 | `VALIDATION_ERROR` | Body/filter tidak valid |
| Produk | 404 | `NOT_FOUND` | Produk tidak ditemukan |
| Produk | 409 | `DUPLICATE_SKU` | SKU sudah digunakan |
| Produk | 409 | `PRODUCT_IN_USE` | Produk direferensikan detail penjualan |
| Pelanggan | 400 | `VALIDATION_ERROR` | Body atau pagination tidak valid |
| Pelanggan | 404 | `NOT_FOUND` | Pelanggan tidak ditemukan |
| Pelanggan | 409 | `CUSTOMER_HAS_SALES` | Pelanggan memiliki riwayat penjualan |
| Penjualan | 400 | `VALIDATION_ERROR` | Body/detail/metode/status tidak valid |
| Penjualan | 400 | `PAYMENT_INSUFFICIENT` | Pembayaran status Selesai kurang dari total |
| Penjualan | 400 | `PAYMENT_EXCEEDS_TOTAL` | Pembayaran status Tertunda melebihi total |
| Penjualan | 404 | `CUSTOMER_NOT_FOUND` | Pelanggan tidak ditemukan |
| Penjualan | 404 | `PRODUCT_NOT_FOUND` | Produk tidak ditemukan |
| Penjualan | 404 | `NOT_FOUND` | Transaksi tidak ditemukan |
| Penjualan | 409 | `DUPLICATE_TRANSACTION_NUMBER` | Nomor transaksi duplikat |
| Penjualan | 409 | `REFERENCE_CONSTRAINT` | Referensi foreign key bermasalah |
| Penjualan | 409 | `PRODUCT_INACTIVE` | Produk nonaktif |
| Penjualan | 409 | `INSUFFICIENT_STOCK` | Stok tidak cukup/berubah |
| Penjualan | 409 | `INVALID_STATUS_TRANSITION` | Transisi status tidak diizinkan |
| Penjualan | 409 | `PRODUCT_RESTORE_FAILED` | Produk tidak ditemukan saat stok dikembalikan |

## 8. Status integrasi Web saat snapshot

| Bagian Web | Kondisi |
|---|---|
| Produk | Menggunakan `web/src/productApi.ts` untuk operasi API Produk |
| Pelanggan | Menggunakan `web/src/customerApi.ts` untuk GET, POST, PUT, DELETE |
| Penjualan | Menggunakan `web/src/salesApi.ts` untuk GET daftar/detail, POST, dan PATCH status |
| Dashboard dan Reports | Menggunakan state penjualan yang dimuat dari API oleh `App.tsx` |
| Data demo penjualan | Tidak ditemukan mekanisme `localStorage`/`demoStorage` untuk penjualan pada source Web yang diperiksa |
| Mobile/Desktop | Tidak dinilai dalam snapshot ini |

Objek transaksi yang dibentuk sementara oleh form sebelum request merupakan data input UI, bukan data demo yang dipakai sebagai sumber daftar/riwayat transaksi. Status ini diverifikasi dari integrasi source Web; pengujian runtime tetap perlu dijalankan di environment lokal tim.

## 9. Keterbatasan yang ditemukan

1. GET daftar Penjualan belum mendukung pagination dan filter.
2. Response daftar Penjualan belum mengembalikan metadata pagination.
3. Response detail memakai `detail`, bukan `items`, dan belum memuat SKU/nama produk.
4. POST Penjualan masih mewajibkan client mengirim `tanggal_penjualan` dan `status`.
5. Stok dikurangi ketika transaksi dibuat, bukan ketika status menjadi `Selesai`.
6. Transaksi `Selesai` masih dapat dibatalkan dan stok dikembalikan.
7. Data Penjualan Web perlu diuji bersama API yang aktif di environment tim; inspeksi source menunjukkan pemanggilan REST API, bukan fallback data demo/localStorage.

Perubahan atas perilaku ini memerlukan perubahan source code, pengujian integrasi, dan pembaruan dokumen. Snapshot ini bukan persetujuan bahwa perilaku tersebut merupakan rancangan bisnis final.

## 10. Checklist pengujian

- [x] Produk: GET daftar, filter, pagination, detail, POST, PUT, PATCH status, dan DELETE.
- [x] Produk: field wajib kosong, harga/stok bukan integer, SKU duplikat, ID tidak ditemukan, dan penghapusan produk yang direferensikan transaksi.
- [x] Pelanggan: GET daftar, pencarian, pagination, detail, POST, PUT, dan DELETE.
- [x] Pelanggan: nama kosong, tipe telepon/alamat salah, ID tidak ditemukan, dan penghapusan pelanggan yang memiliki riwayat.
- [x] Penjualan: pelanggan/produk tidak ada, produk nonaktif, detail kosong, qty tidak valid, produk duplikat dalam satu request.
- [x] Penjualan: jumlah bayar sesuai aturan status dan metode pembayaran.
- [x] Penjualan: harga, total, dan subtotal dihitung dari database.
- [x] Penjualan: header, detail, dan pengurangan stok atomik.
- [x] Penjualan: transisi status, pembatalan, serta pencegahan pengembalian stok dua kali.
- [x] Semua endpoint: format JSON sukses/error dan HTTP status sesuai dokumentasi.
- [ ] Web: regression test runtime integrasi Produk, Pelanggan, dan Penjualan pada environment tim. Source code menunjukkan client API tersedia, tetapi hasil runtime belum dibuktikan oleh pembaruan dokumen ini.

---
Dokumen ini mencerminkan source code backend dan Web pada branch serta commit dasar yang disebutkan di bagian status. Perbarui snapshot dan lakukan pengujian ulang setiap kali perilaku endpoint berubah.


## 11. Authentication & Authorization — rancangan target

> **Status: PROPOSED / BELUM DIIMPLEMENTASIKAN.** Pada `main` commit `746bb86`, backend belum mempunyai tabel pengguna, endpoint login/logout/me, JWT/session, atau middleware authentication/authorization. Semua endpoint pada bagian ini merupakan rancangan untuk review, bukan endpoint yang sudah dapat dipanggil.

### 11.1 Role dan client utama

| Role | Client utama | Tujuan |
|---|---|---|
| `ADMIN` | Web | Administrasi, master data, pemantauan transaksi resmi, laporan, manajemen akun |
| `SPG` | Mobile | Katalog/stok, pelanggan sesuai izin, draft pesanan miliknya |
| `KASIR` | Desktop | Antrean draft, validasi, checkout, pembayaran, dan nota |

Role harus ditetapkan pada akun di backend. Client tidak boleh mengirim role arbitrer untuk memperoleh akses.

### 11.2 Endpoint Auth yang diusulkan

Base path: `/api/auth`.

| Method | Endpoint | Akses | Tujuan |
|---|---|---|---|
| POST | `/api/auth/login` | Publik + rate limit | Verifikasi kredensial, status akun, dan client-role |
| GET | `/api/auth/me` | Authenticated | Mengembalikan identitas pengguna aktif |
| POST | `/api/auth/logout` | Authenticated | Mencabut session pada server |

Contoh login awal (field masih menunggu persetujuan):

~~~json
{
  "username": "spg01",
  "password": "<password>",
  "client": "MOBILE"
}
~~~

Response sukses awal:

~~~json
{
  "success": true,
  "data": {
    "access_token": "<jwt>",
    "token_type": "Bearer",
    "expires_in_seconds": 28800,
    "user": {
      "id_user": "<uuid>",
      "username": "spg01",
      "nama_lengkap": "Nama Staf",
      "role": "SPG"
    }
  }
}
~~~

Header endpoint protected jika skema Bearer digunakan:

~~~http
Authorization: Bearer <access_token>
~~~

Usulan logout mencabut session server-side. Menghapus token di client saja tidak memenuhi revocation server-side.

### 11.3 User Management API yang diusulkan

Semua endpoint hanya untuk ADMIN:

| Method | Endpoint | Tujuan |
|---|---|---|
| GET | `/api/users` | Daftar akun dan pagination |
| GET | `/api/users/:id` | Detail akun tanpa password hash |
| POST | `/api/users` | Membuat akun |
| PATCH | `/api/users/:id` | Mengubah atribut profil yang diizinkan |
| PATCH | `/api/users/:id/status` | Mengaktifkan/menonaktifkan akun |
| PATCH | `/api/users/:id/password` | Reset password oleh ADMIN sesuai kebijakan final |

Tidak ada public registration. Akun ADMIN pertama diprovisikan melalui script/backend setup terkontrol, bukan endpoint publik atau credential hardcoded.

### 11.4 Error Auth yang diusulkan

| HTTP | Kode | Makna |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Body tidak valid |
| 401 | `INVALID_CREDENTIALS` | Username/password tidak valid; pesan generik |
| 401 | `UNAUTHORIZED` | Token tidak ada, invalid, expired, atau revoked |
| 403 | `FORBIDDEN` | Pengguna tidak memiliki role/akses resource |
| 429 | `TOO_MANY_ATTEMPTS` | Login dibatasi |
| 500 | `INTERNAL_ERROR` | Error server |

### 11.5 Rancangan policy endpoint bisnis

Matriks ini perlu disetujui sebelum diterapkan pada route/controller.

| Modul/aksi | ADMIN | SPG | KASIR |
|---|:---:|:---:|:---:|
| GET Produk | Ya | Ya | Ya |
| Mutasi Produk | Ya | Tidak | Tidak |
| GET Pelanggan | Ya | Ya | Ya |
| POST/PUT Pelanggan | Ya | Ya* | Perlu keputusan |
| DELETE Pelanggan | Ya** | Tidak | Tidak |
| GET Penjualan | Ya | Tidak/terbatas | Ya |
| POST Penjualan resmi | Tidak | Tidak | Ya, melalui checkout draft |
| PATCH status Penjualan | Perlu keputusan | Tidak | Ya, sesuai transisi |
| Manajemen akun | Ya | Tidak | Tidak |

* Scope data pelanggan SPG perlu diputuskan.
  
** Penghapusan tetap ditolak jika pelanggan memiliki riwayat penjualan.

Backend harus menegakkan role dan kepemilikan resource; route guard client bukan pengganti middleware.

## 12. Draft Order dan Model A — rancangan target

> **Status: PROPOSED / BELUM ADA TABEL ATAU ENDPOINT DRAFT PADA MAIN.** Model A dipilih sebagai alur bisnis target: SPG membuat draft melalui Mobile; Kasir memvalidasi dan mengubahnya menjadi transaksi resmi melalui Desktop.

### 12.1 Pemisahan draft dan penjualan resmi

Draft disimpan di tabel terpisah dan tidak dibuat sebagai row `penjualan` dengan status khusus. Alasan:
- draft bukan transaksi resmi atau omzet;
- draft tidak boleh mengurangi/reservasi stok;
- lifecycle draft berbeda dari status Penjualan (`Tertunda`, `Selesai`, `Dibatalkan`);
- konversi draft ke penjualan harus eksplisit dan hanya boleh terjadi sekali.

### 12.2 Status draft yang diusulkan

| Status | Arti |
|---|---|
| `DRAFT` | Disusun SPG dan belum diserahkan |
| `MENUNGGU_KASIR` | Sudah dikirim dan masuk antrean |
| `DIPROSES_KASIR` | Sudah diklaim Kasir |
| `DIKONVERSI` | Berhasil menjadi transaksi resmi |
| `DIBATALKAN` | Draft dibatalkan |

Status kedaluwarsa dapat ditambahkan jika tim memerlukan kebijakan expiry. Transisi status final harus dikonfirmasi bersama implementasi database.

### 12.3 Endpoint Draft Order yang diusulkan

Base path usulan: `/api/pesanan-draft`.

| Method | Endpoint | Akses | Tujuan |
|---|---|---|---|
| POST | `/api/pesanan-draft` | SPG | Membuat draft |
| GET | `/api/pesanan-draft` | SPG/KASIR/ADMIN sesuai filter & role | Daftar draft sesuai kewenangan |
| GET | `/api/pesanan-draft/:id` | SPG owner/KASIR yang berwenang/ADMIN sesuai policy | Detail draft |
| PATCH | `/api/pesanan-draft/:id` | SPG owner, hanya sebelum submit | Mengubah pelanggan atau detail item |
| POST | `/api/pesanan-draft/:id/submit` | SPG owner | Mengirim draft ke antrean Kasir |
| POST | `/api/pesanan-draft/:id/claim` | KASIR | Mengklaim draft agar tidak diproses ganda |
| POST | `/api/pesanan-draft/:id/checkout` | KASIR yang mengklaim | Validasi akhir dan konversi menjadi Penjualan resmi |
| POST | `/api/pesanan-draft/:id/cancel` | SPG owner sebelum claim/KASIR sesuai policy | Membatalkan draft sesuai transisi yang diizinkan |

Daftar endpoint adalah rancangan awal. Detail payload, filter, pagination, dan error perlu ditetapkan sebelum implementasi.

### 12.4 Contoh pembuatan draft

~~~json
{
  "id_pelanggan": "<uuid-pelanggan>",
  "detail": [
    {
      "id_produk": "<uuid-produk>",
      "qty": 2
    }
  ],
  "catatan": "Permintaan pelanggan"
}
~~~

Backend mengambil identitas SPG dari token; client tidak boleh menetapkan `id_spg` untuk mengatasnamakan pengguna lain.

### 12.5 Aturan checkout dan stok

1. Pembuatan maupun perubahan draft tidak mengurangi atau mereservasi stok.
2. Saat checkout, backend memvalidasi lagi produk masih aktif, harga terkini, dan stok tersedia.
3. Harga pada draft berfungsi sebagai snapshot pembanding, bukan harga final.
4. Jika harga berubah, backend mengembalikan rincian perubahan dan meminta Kasir memperoleh persetujuan pelanggan sebelum melanjutkan.
5. Backend tidak boleh otomatis menerima perubahan harga tanpa persetujuan.
6. Setelah persetujuan dan validasi stok berhasil, backend membuat header Penjualan dan Penjualan Detail memakai harga final dari database.
7. Pembuatan Penjualan, detail, perubahan status draft menjadi `DIKONVERSI`, dan pengurangan stok dilakukan atomik.
8. Simpan referensi draft pada Penjualan atau relasi yang memiliki constraint UNIQUE agar satu draft tidak menghasilkan dua transaksi.
9. Claim dan checkout harus aman terhadap request bersamaan/retry. Draft yang sudah diklaim atau dikonversi tidak boleh diklaim/dikonversi ulang secara tidak sah.
10. Jika proses gagal, perubahan transaksi dan stok harus di-rollback; draft tetap pada status yang dapat ditindaklanjuti sesuai error.

Response error target yang mungkin diperlukan: `409 PRICE_CHANGED`, `409 INSUFFICIENT_STOCK`, `409 DRAFT_ALREADY_CLAIMED`, `409 DRAFT_ALREADY_CONVERTED`, dan `403 FORBIDDEN`. Kode final perlu disepakati.

## 13. Ketidaksesuaian antara implementasi saat ini dan target Model A

Bagian ini penting agar implementer tidak menganggap Model A sudah tersedia.

| Area | Implementasi pada main | Target |
|---|---|---|
| Auth | Endpoint bisnis belum dilindungi | JWT/session dan role middleware |
| POST Penjualan | Dapat membuat penjualan resmi secara langsung; route belum dilindungi | Hanya KASIR membuat penjualan resmi melalui checkout draft |
| Stok | Dikurangi saat POST Penjualan berhasil, termasuk status Tertunda | Dikurangi saat checkout resmi setelah validasi |
| Draft | Belum ada | Tabel/API terpisah |
| Kasir Desktop | Folder aplikasi belum ada di main | Client untuk antrean, checkout, pembayaran, nota |
| SPG Mobile | Folder aplikasi belum ada di main | Client untuk membuat dan mengirim draft |
| Web Admin | Modul Web tersedia, termasuk pembuatan penjualan di UI saat ini | Fokus master data, pemantauan, laporan, dan akun; bukan checkout utama |

Perubahan dari implementasi saat ini ke target tidak boleh dilakukan secara diam-diam. Update source code, kontrak, migration, UI, dan regression test harus dikoordinasikan.

## 14. Urutan implementasi yang direkomendasikan

1. Review dan setujui role-client policy, endpoint Auth, token/session, dan matriks akses.
2. Tambahkan schema `users` dan `auth_sessions`.
3. Implementasikan login, /me, logout/revocation, middleware, dan user management.
4. Uji Auth dan authorization langsung pada API.
5. Integrasikan login pada Web, Mobile, dan Desktop.
6. Finalisasi kontrak Draft Order dan schema terpisah.
7. Implementasikan Draft Order API dan claim/checkout atomik.
8. Integrasikan SPG Mobile dan Kasir Desktop.
9. Sesuaikan Web Admin dengan Model A.
10. Jalankan pengujian keamanan, cross-client, dan regression.

## 15. Catatan status

- Bagian 1–10 mendokumentasikan perilaku API Produk/Pelanggan/Penjualan pada snapshot source saat ini.
- Bagian 11–14 adalah rancangan target yang belum diimplementasikan.
- Draft Order API, tabel Auth, dan role middleware tidak boleh ditandai selesai sampai source code dan hasil pengujiannya tersedia.
