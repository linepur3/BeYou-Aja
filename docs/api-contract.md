# Kontrak API — BeYou Prestige Apparel

> Kontrak ini merangkum endpoint yang dipakai client dan implementasi server saat ini. Perbarui dokumen ini bersama controller, route, dan client ketika payload atau perilaku endpoint berubah.

## 1. Tujuan dan arsitektur

- Backend: Node.js + Express; database: SQLite; transport: HTTP/JSON; base path: `/api`.
- Web Admin menggunakan REST API melalui `web/src/api/` untuk modul autentikasi, pengguna, produk, pelanggan, dan penjualan.
- Modul Riwayat Penjualan Web memuat daftar melalui `GET /api/penjualan` dan meminta detail per transaksi melalui `GET /api/penjualan/:id`. Transaksi resmi dibuat melalui checkout draft pada Desktop Kasir.
- Riwayat penjualan Web dibaca dari API; Web tidak lagi membuat atau menyelesaikan transaksi.
- Mobile SPG dan Desktop Kasir mengikuti alur draft pesanan dan checkout pada bagian 12.
- Client tidak mengakses file SQLite secara langsung.

## 2. Konvensi umum

### 2.1 Request

- Request body menggunakan JSON dan `Content-Type: application/json`.
- Nama field menggunakan `snake_case`.
- ID disimpan sebagai `TEXT` dan dibuat oleh server menggunakan UUID.
- Nominal uang dikirim sebagai integer rupiah.
- `is_aktif` dikirim sebagai Boolean JSON, meskipun disimpan sebagai integer `0` atau `1` di SQLite.
- Server menghitung total dan subtotal penjualan dari harga produk di database. Client tidak mengirim harga satuan atau subtotal.
- Checkout resmi hanya tersedia melalui `POST /api/pesanan-sementara/:id/checkout`; API membaca harga terkini dan mengatur waktu/status transaksi.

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

Field `stok` tidak dapat diperbarui melalui endpoint ini. Gunakan endpoint penyesuaian persediaan agar perubahan tersimpan dalam riwayat.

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

PUT menerima satu atau lebih field: `sku`, `nama_produk`, `kategori`, `warna`, `ukuran`, `gambar_url`, dan `harga_jual`. Field yang dikirim divalidasi. Field teks yang diubah harus nonkosong; `gambar_url` dapat berupa string atau `null`; harga berupa integer >= 0. Perubahan `stok` hanya melalui API Persediaan agar masuk ke riwayat stok.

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
| POST | `/api/pelanggan` | ADMIN, SPG, atau KASIR membuat pelanggan; ID dibuat server | 201 |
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
- KASIR hanya diberi izin membuat pelanggan baru untuk pesanan; perubahan dan penghapusan tetap mengikuti izin ADMIN/SPG yang berlaku.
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
  "id_kasir": null,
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
| POST | `/api/penjualan` | Tidak tersedia; checkout dilakukan melalui draft di Desktop Kasir | — |
| POST | `/api/penjualan/checkout-langsung` | Kasir membuat dan menyelesaikan pesanan tanpa draft | 201 |
| PATCH | `/api/penjualan/:id/status` | Admin dapat membatalkan transaksi lama | 200 |

Belum ada endpoint DELETE Penjualan.

Request POST `/api/penjualan` yang terdokumentasi pada snapshot lama di bawah adalah catatan historis; route tersebut tidak dipasang. Untuk checkout langsung kasir, gunakan `/api/penjualan/checkout-langsung`.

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
      "id_kasir": null,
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

Request tersebut adalah catatan implementasi lama dan tidak tersedia sebagai route aktif.

### 5.4.1 POST Checkout langsung kasir

`POST /api/penjualan/checkout-langsung` hanya dapat dipakai oleh role KASIR. Transaksi langsung selalu dibuat berstatus `Selesai`; harga, total, dan stok diperiksa ulang server di dalam transaksi SQLite.

~~~json
{
  "id_pelanggan": "UUID-pelanggan",
  "metode_bayar": "Tunai",
  "jumlah_bayar": 200000,
  "total_disetujui": 170000,
  "detail": [
    { "id_produk": "UUID-produk", "qty": 2 }
  ]
}
~~~

`total_disetujui` harus sama dengan total terbaru server. Jika katalog berubah sejak pesanan dibuat, server merespons `409 PRICE_CHANGED` agar kasir memeriksa dan menyetujui total terbaru. Stok yang tidak cukup menghasilkan `409 INSUFFICIENT_STOCK`; pembayaran tunai minimal sebesar total, sedangkan QRIS dan Debit harus tepat sama. Checkout mencatat kasir, detail penjualan, pengurangan stok, dan riwayat stok secara atomik.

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

## 8. Catatan historis integrasi Web

> **Catatan:** bagian 8–10 di bawah merupakan catatan snapshot lama untuk riwayat integrasi Produk, Pelanggan, dan Penjualan. Catatan ini bukan gambaran status implementasi terkini dan bukan bukti pengujian runtime terbaru. Untuk perilaku API saat ini, utamakan bagian 11–14 serta route/controller aktif di server.

| Bagian Web | Kondisi |
|---|---|
| Produk | Menggunakan `web/src/api/productApi.ts` untuk operasi API Produk |
| Pelanggan | Menggunakan `web/src/api/customerApi.ts` untuk GET, POST, PUT, DELETE |
| Penjualan | Menggunakan `web/src/api/salesApi.ts` untuk GET daftar/detail dan PATCH status |
| Dashboard dan Reports | Menggunakan state penjualan yang dimuat dari API oleh `App.tsx` |
| Data demo penjualan | Tidak ditemukan mekanisme `localStorage`/`demoStorage` untuk penjualan pada source Web yang diperiksa |
| Mobile/Desktop | Tidak dinilai dalam snapshot ini |

Objek transaksi yang dibentuk sementara oleh form sebelum request merupakan data input UI, bukan data demo yang dipakai sebagai sumber daftar/riwayat transaksi. Status ini diverifikasi dari integrasi source Web; pengujian runtime tetap perlu dijalankan pada komputer tim.

## 9. Keterbatasan pada snapshot lama

1. GET daftar Penjualan belum mendukung pagination dan filter.
2. Response daftar Penjualan belum mengembalikan metadata pagination.
3. Response detail memakai `detail`, bukan `items`, dan belum memuat SKU/nama produk.
4. POST Penjualan masih mewajibkan client mengirim `tanggal_penjualan` dan `status`.
5. Stok dikurangi ketika transaksi dibuat, bukan ketika status menjadi `Selesai`.
6. Transaksi `Selesai` masih dapat dibatalkan dan stok dikembalikan.
7. Data Penjualan Web perlu diuji bersama API yang aktif pada komputer tim; inspeksi source menunjukkan pemanggilan REST API, bukan fallback data demo/localStorage.

Perubahan atas perilaku ini memerlukan perubahan source code, pengujian integrasi, dan pembaruan dokumen. Snapshot ini bukan persetujuan bahwa perilaku tersebut merupakan rancangan bisnis final.

## 10. Checklist pengujian pada snapshot lama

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
- [ ] Web: regression test runtime integrasi Produk, Pelanggan, dan Penjualan pada komputer tim. Source code menunjukkan client API tersedia, tetapi hasil runtime belum dibuktikan oleh pembaruan dokumen ini.

## 11. Autentikasi dan pengguna

Endpoint data Produk, Pelanggan, dan Penjualan kini memerlukan sesi autentikasi. Web menggunakan cookie JWT `HttpOnly`, `SameSite=Strict`, `Path=/`, dan masa berlaku 8 jam. Client non-browser dapat mengirim JWT melalui `Authorization: Bearer <token>`. Token membawa ID pengguna, role, versi sesi, waktu terbit, dan waktu kedaluwarsa. API memeriksa kembali status aktif dan versi token pada database untuk setiap request.

Password disimpan sebagai hash `scrypt` dengan salt acak; password asli tidak dikembalikan oleh API. Role yang didukung adalah `ADMIN`, `SPG`, dan `KASIR`. Role endpoint saat ini:

| Modul | Baca | Perubahan |
|---|---|---|
| Produk | ADMIN, SPG, KASIR | ADMIN |
| Pelanggan | ADMIN, SPG, KASIR | ADMIN, SPG, KASIR untuk tambah; ADMIN, SPG untuk ubah; ADMIN untuk hapus |
| Penjualan | ADMIN, KASIR | ADMIN, KASIR |
| Pengguna | ADMIN | ADMIN |

Endpoint auth dan pengguna:

| Method | Endpoint | Akses | Perilaku |
|---|---|---|---|
| POST | `/api/auth/login` | Publik | Memverifikasi username/email, password, dan role aplikasi (`ADMIN`, `SPG`, `KASIR`); token dibatasi pada satu role aktif. Akun satu-role dapat login tanpa parameter role untuk kompatibilitas; akun multi-role wajib mengirimkannya |
| POST | `/api/auth/initial-setup` | Publik, sekali saja | Memverifikasi password Admin awal dan menetapkan username, email pemulihan, dan password baru; kemudian memasang sesi |
| POST | `/api/auth/password/reset/request` | Publik | Development mengembalikan tautan reset lokal untuk email terdaftar tanpa mengirim email; production mengirim tautan melalui provider email dan tidak mengembalikan token |
| POST | `/api/auth/password/reset` | Publik | Mengganti password menggunakan token reset yang valid dan belum kedaluwarsa |
| GET | `/api/auth/me` | Sesi aktif | Mengembalikan user dari sesi saat ini |
| POST | `/api/auth/logout` | Sesi aktif | Mencabut versi token akun saat ini dan menghapus cookie sesi |
| PATCH | `/api/auth/email` | Sesi aktif | Mengatur atau memperbarui email pemulihan akun sendiri |
| PATCH | `/api/auth/password/change` | Sesi aktif | Memverifikasi kata sandi saat ini, menyimpan hash kata sandi baru, mencabut token lama, dan mengembalikan token sesi baru |
| GET | `/api/pengguna` | ADMIN | Mengembalikan daftar akun tanpa hash password |
| POST | `/api/pengguna` | ADMIN | Mendaftarkan akun dengan `roles` berupa satu atau lebih dari `ADMIN`, `SPG`, `KASIR`; email tetap unik per akun |
| PATCH | `/api/pengguna/:id/email` | ADMIN | Mengatur atau memperbarui email akun lain |
| PATCH | `/api/pengguna/:id/roles` | ADMIN | Mengganti satu atau lebih role akun; sesi lama dicabut |
| PATCH | `/api/pengguna/:id/password` | ADMIN | Mengatur kata sandi sementara akun lain; sesi lama pengguna dicabut |
| PATCH | `/api/pengguna/:id/status` | ADMIN | Mengaktifkan atau menonaktifkan akun; perubahan status mencabut sesi dan akun nonaktif tidak dapat login |

Akun yang sudah tidak digunakan sebaiknya dinonaktifkan, bukan dihapus permanen, agar relasi transaksi dan audit tetap tersimpan. Admin tidak dapat menonaktifkan akunnya sendiri atau Admin aktif terakhir.

Nama pengguna dipakai sebagai login sekaligus nama tampilan, unik, maksimal 100 karakter, dan menerima spasi maupun simbol yang dapat dicetak. Email pemulihan harus unik dan juga bisa dipakai untuk login. Akun Admin seed lokal wajib menyelesaikan setup pertama kali dengan username, email, dan password baru sebelum dapat masuk ke workspace. Pada development (`NODE_ENV=development`, termasuk `npm run dev`), permintaan reset untuk email akun aktif menghasilkan `data.reset_url` pada response API dan tidak mengirim email. Email yang tidak terdaftar menerima response umum tanpa tautan. Pada production, pengiriman email reset memerlukan `GMAIL_APP_PASSWORD`; `WEB_APP_URL` menentukan origin Web Admin pada tautan reset. Alamat pengirim adalah email akun ADMIN paling awal yang memiliki email pemulihan. Token disimpan dalam bentuk hash, berlaku 30 menit, hanya dapat digunakan sekali, dan perubahan password mencabut sesi lama. UI reset saat ini tersedia pada Web Admin; Mobile dan Desktop belum memiliki formulir reset, tetapi dapat menggunakan endpoint backend yang sama setelah UI ditambahkan.

Response login biasa `POST /api/auth/login`:

~~~json
{
  "success": true,
  "data": {
    "user": {
      "id_pengguna": "UUID",
      "username": "admin",
      "nama_lengkap": "Admin BeYou",
      "role": "ADMIN",
      "is_aktif": true
    },
    "access_token": "JWT",
    "token_type": "Bearer",
    "expires_in": 28800
  }
}
~~~

Permintaan login mengirim `{ "identifier": "username-atau-email", "password": "kata-sandi", "role": "ADMIN" }`. Field `role` harus sesuai dengan salah satu role yang dimiliki akun. Permintaan setup awal mengirim `{ "original_password": "admin12345", "username": "admin-baru", "email": "admin@example.com", "password": "kata-sandi-baru" }`. Permintaan reset menerima `{ "email": "admin@example.com" }`. Pada development, response untuk email akun aktif menyertakan `data.reset_url` yang membuka Web Admin dengan query `reset_token`, lalu formulir mengirim `{ "token": "...", "password": "kata-sandi-baru" }`. Response production tidak menyertakan token atau reset URL.

Untuk mengaktifkan reset email di production, isi `GMAIL_APP_PASSWORD` di environment server dengan App Password 16 karakter untuk email akun ADMIN paling awal yang memiliki email pemulihan. Atur `WEB_APP_URL` ke origin Web Admin production. App Password bukan kata sandi login Gmail dan memerlukan Verifikasi 2 Langkah pada akun Google. Jangan commit file `.env` atau kredensialnya.

Pada development lokal, server membuat secret JWT acak yang bertahan di file lokal `.local-auth-secret` dan membuat akun Admin development jika tabel pengguna masih kosong. Kredensial awal adalah `admin / admin12345`; login pertama mengharuskan setup akun satu kali. Jika database lama masih menggunakan password default `Admin12345`, server memperbaruinya satu kali ke `admin12345`; password yang pernah dikustomisasi tidak ditimpa. Seed default tidak dijalankan saat `NODE_ENV=production`. Admin membuat akun berikutnya melalui `POST /api/pengguna`. Secret lokal dan database tidak boleh dimasukkan ke repository. Tanpa cookie/token, endpoint protected merespons `401`; role yang tidak berwenang mendapat `403`.

Error login: identifier atau password salah, termasuk akun nonaktif, menghasilkan `401 INVALID_CREDENTIALS`. Setup awal dapat menghasilkan `401 INITIAL_SETUP_EXPIRED`, username/email duplikat `409`, dan layanan reset yang belum dikonfigurasi menghasilkan `503 EMAIL_NOT_CONFIGURED`. Kegagalan pengiriman tautan reset dicatat di log server, tetapi respons tetap umum agar tidak mengungkap apakah email terdaftar. Token reset invalid atau kedaluwarsa menghasilkan `400 RESET_LINK_INVALID`; sesi invalid `401`; role tidak sesuai `403`.

---
Bagian 8–10 dipertahankan sebagai catatan historis. Jangan gunakan daftar keterbatasan atau checklist lama sebagai status rilis saat ini tanpa menjalankan regression test pada source dan runtime terbaru.

## 12. Draft pesanan dan checkout

SPG membuat dan mengubah draft miliknya pada status `DRAFT`. Pengiriman mengubahnya menjadi `MENUNGGU_KASIR`; Kasir mengklaim draft sehingga menjadi `DIPROSES_KASIR`. Draft yang sedang diproses dapat divalidasi ulang terhadap harga dan stok terkini. Hanya Kasir yang mengklaim draft itu yang dapat checkout. Checkout membuat satu penjualan berstatus `Selesai`, memotong stok, menulis riwayat stok, dan menandai draft `DIKONVERSI` dalam satu transaksi SQLite. Keunikan `penjualan.id_pesanan_sementara` mencegah satu draft dibuat menjadi dua transaksi.

| Metode | Endpoint | Akses | Fungsi |
|---|---|---|---|
| GET | `/api/pesanan-sementara` | ADMIN, SPG (milik sendiri), KASIR (antrean/yang diproses) | Daftar draft |
| POST | `/api/pesanan-sementara` | SPG, ADMIN | Membuat draft kosong atau draft berisi `items`; wajib menyertakan `id_pelanggan` |
| GET | `/api/pesanan-sementara/:id` | ADMIN, pemilik SPG, KASIR sesuai klaim | Detail draft dan item |
| PUT | `/api/pesanan-sementara/:id` | SPG pemilik, ADMIN | Mengubah pelanggan/catatan saat DRAFT |
| POST | `/api/pesanan-sementara/:id/items` | SPG pemilik, ADMIN | Menambah atau menaikkan jumlah produk |
| PUT/DELETE | `/api/pesanan-sementara/:id/items/:detailId` | SPG pemilik, ADMIN | Mengubah jumlah atau menghapus item saat DRAFT |
| PUT | `/api/pesanan-sementara/:id/kirim` | SPG pemilik, ADMIN | Kirim draft ke antrean kasir |
| DELETE | `/api/pesanan-sementara/:id` | SPG pemilik, ADMIN | SPG dapat menghapus draft DRAFT, MENUNGGU_KASIR, DIPROSES_KASIR, atau DIBATALKAN; ADMIN dapat menghapus DRAFT atau DIBATALKAN. Draft DIKONVERSI yang sudah menjadi penjualan tidak dapat dihapus |
| PUT | `/api/pesanan-sementara/:id/klaim` | KASIR | Klaim atomik dari antrean |
| PUT | `/api/pesanan-sementara/:id/lepas` | KASIR pemilik klaim | Mengembalikan draft yang sedang diproses ke antrean tanpa menghapusnya |
| GET | `/api/pesanan-sementara/:id/validasi` | ADMIN, KASIR | Bandingkan harga draft dengan harga terkini dan periksa stok |
| PUT | `/api/pesanan-sementara/:id/batal` | SPG (DRAFT milik sendiri), KASIR (klaim sendiri), ADMIN | Menolak/membatalkan draft; status menjadi `DIBATALKAN` dan alasan disimpan |
| POST | `/api/pesanan-sementara/:id/checkout` | KASIR pemilik klaim | Validasi ulang, pembayaran Tunai/QRIS/Debit, transaksi resmi |
| POST | `/api/penjualan/checkout-langsung` | KASIR | Checkout pesanan kasir yang dibuat dari katalog tanpa draft SPG |

Checkout draft meminta `{ "metode_bayar": "Tunai", "jumlah_bayar": 200000, "total_disetujui": 170000 }`. Harga yang berubah hanya dapat diteruskan setelah total terbaru disetujui pelanggan; nilai yang disetujui harus sama dengan hasil validasi terakhir. Jika stok berubah atau tidak cukup, checkout gagal tanpa membuat penjualan atau memotong sebagian stok. Tunai dapat memiliki kembalian; QRIS dan Debit harus dibayar pas. Aksi lepas mengembalikan draft ke `MENUNGGU_KASIR`; aksi tolak mengubahnya ke `DIBATALKAN`, bukan menghapus record.

Pembuatan draft menolak pelanggan yang kosong dengan `400 CUSTOMER_REQUIRED`. Pelanggan tidak dapat dihapus dari draft; draft lama yang belum memiliki pelanggan harus diperbarui dengan pelanggan sebelum dapat dikirim ke Kasir.
Item pada detail draft turut mengembalikan `gambar_url` produk bila tersedia agar aplikasi mobile dan Desktop Kasir dapat menampilkan thumbnail.

## 13. Persediaan dan riwayat stok

| Metode | Endpoint | Akses | Fungsi |
|---|---|---|---|
| GET | `/api/persediaan/riwayat` | ADMIN | Melihat riwayat perubahan stok terbaru |
| GET | `/api/persediaan/:id/riwayat` | ADMIN | Melihat seluruh perubahan stok untuk satu produk, termasuk waktu, pelaku, jumlah sebelum/sesudah, dan keterangan |
| PUT | `/api/persediaan/:id` | ADMIN | Menetapkan jumlah stok hasil hitung fisik dan mencatat selisih serta alasan wajib dalam satu transaksi |

Perubahan stok dilakukan dari detail produk di menu **Pengelolaan Produk**. `PUT /api/produk/:id` tidak menerima field `stok`, supaya perubahan tidak melewati pencatatan riwayat.


## 14. Notifikasi Admin

Endpoint notifikasi saat ini hanya dapat diakses oleh sesi dengan role aktif ADMIN. API menyimpan notifikasi in-app untuk Admin; endpoint ini bukan layanan push notification untuk Mobile.

| Method | Endpoint | Akses | Perilaku |
|---|---|---|---|
| GET | `/api/notifikasi` | ADMIN | Mengambil notifikasi; mendukung query `limit` (maksimum 100) dan `unread=true`; response menyertakan `unread_count` |
| GET | `/api/notifikasi/preferences` | ADMIN | Mengambil preferensi kategori |
| PUT | `/api/notifikasi/preferences` | ADMIN | Memperbarui preferensi kategori melalui object `preferences` |
| PATCH | `/api/notifikasi/read-all` | ADMIN | Menandai semua notifikasi milik Admin sebagai dibaca |
| PATCH | `/api/notifikasi/:id/read` | ADMIN | Menandai satu notifikasi milik Admin sebagai dibaca |
| DELETE | `/api/notifikasi/:id` | ADMIN | Menghapus satu notifikasi milik Admin |

Kategori yang tersedia: `auth`, `users`, `orders`, `sales`, `products`, `stock`, `customers`, dan `system`. Preferensi kategori yang belum pernah diatur dianggap aktif. Notifikasi dibuat untuk akun aktif yang memiliki role ADMIN; kegagalan penyimpanan notifikasi tidak boleh menggagalkan transaksi bisnis utama.
