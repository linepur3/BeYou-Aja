# Kontrak API — BeYou Prestige Apparel

> **Status: KONDISI IMPLEMENTASI + RANCANGAN PENGEMBANGAN.** Bagian 1–10 menjelaskan API yang tersedia pada repository `linepur3/BeYou-Aja---PBAD`, branch `main`, commit `746bb86` (9 Desember 2026). Bagian 11–14 menjelaskan kebutuhan login, hak akses, dan pesanan sementara yang belum tersedia pada source code. Pemeriksaan source code tidak otomatis berarti seluruh endpoint telah lulus pengujian runtime.

## 1. Tujuan dan arsitektur

- Backend: Node.js + Express; database: SQLite; transport: HTTP/JSON; base path: `/api`.
- Web Admin menggunakan REST API melalui `web/src/productApi.ts`, `web/src/customerApi.ts`, dan `web/src/salesApi.ts` untuk modul Produk, Pelanggan, dan Penjualan.
- Modul Penjualan Web memuat daftar melalui `GET /api/penjualan`, meminta detail per transaksi melalui `GET /api/penjualan/:id`, membuat transaksi melalui `POST /api/penjualan`, dan mengubah status melalui `PATCH /api/penjualan/:id/status`.
- Data penjualan ditampilkan dari state aplikasi yang bersumber dari API; objek transaksi sementara pada form hanya menjadi payload sebelum dikirim ke API, bukan penyimpanan demo/localStorage.
- Source code Mobile dan Desktop belum termasuk dalam repository yang diperiksa, sehingga integrasi kedua aplikasi belum dapat dinyatakan tersedia.
- Aplikasi tidak mengakses file SQLite secara langsung.

## 2. Konvensi umum

### 2.1 Request

- Request body menggunakan JSON dan `Content-Type: application/json`.
- Nama field menggunakan `snake_case`.
- ID disimpan sebagai `TEXT` dan dibuat oleh server menggunakan UUID.
- Nominal uang dikirim sebagai integer rupiah.
- `is_aktif` dikirim sebagai Boolean JSON, meskipun disimpan sebagai integer `0` atau `1` di SQLite.
- Server menghitung total dan subtotal penjualan dari harga produk di database. Aplikasi tidak mengirim harga satuan atau subtotal.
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

## 8. Status integrasi Web saat diperiksa

| Bagian Web | Kondisi |
|---|---|
| Produk | Menggunakan `web/src/productApi.ts` untuk operasi API Produk |
| Pelanggan | Menggunakan `web/src/customerApi.ts` untuk GET, POST, PUT, DELETE |
| Penjualan | Menggunakan `web/src/salesApi.ts` untuk GET daftar/detail, POST, dan PATCH status |
| Dashboard dan Laporan | Menggunakan state penjualan yang dimuat dari API oleh `App.tsx` |
| Data demo penjualan | Tidak ditemukan mekanisme `localStorage`/`demoStorage` untuk penjualan pada source Web yang diperiksa |
| Mobile/Desktop | Belum diperiksa karena source code aplikasinya belum tersedia pada repository |

Keranjang pada form Web hanya berada sementara di tampilan aplikasi. Sebelum `POST /api/penjualan`, data tersebut belum disimpan di server dan belum dapat dilihat oleh Mobile SPG atau Desktop Kasir. Keranjang ini berbeda dari pesanan sementara yang nantinya dibuat dan disimpan oleh SPG melalui Mobile. Objek transaksi yang dibentuk form merupakan data input, bukan data demo untuk daftar/riwayat transaksi. Status integrasi ini diperiksa dari source Web; pengujian runtime tetap perlu dijalankan di environment lokal tim.

## 9. Keterbatasan yang ditemukan

1. GET daftar Penjualan belum mendukung pagination dan filter.
2. Response daftar Penjualan belum mengembalikan metadata pagination.
3. Response detail memakai `detail`, bukan `items`, dan belum memuat SKU/nama produk.
4. POST Penjualan masih mewajibkan client mengirim `tanggal_penjualan` dan `status`.
5. Stok dikurangi ketika transaksi dibuat, bukan ketika status menjadi `Selesai`.
6. Transaksi `Selesai` masih dapat dibatalkan dan stok dikembalikan.
7. Data Penjualan Web perlu diuji bersama API yang aktif di environment tim; inspeksi source menunjukkan pemanggilan REST API, bukan fallback data demo/localStorage.

Perubahan atas perilaku ini memerlukan perubahan source code, pengujian integrasi, dan pembaruan dokumen. Catatan kondisi ini bukan berarti perilaku tersebut sudah disepakati sebagai alur bisnis akhir.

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
- [ ] Web: uji ulang integrasi Produk, Pelanggan, dan Penjualan pada environment tim. Kode aplikasi menunjukkan pemanggilan API tersedia, tetapi hasil uji runtime belum dicatat dalam dokumen ini.

---
Bagian 1–10 mencerminkan source code backend dan Web pada branch serta commit dasar yang disebutkan di bagian status. Bagian 11–14 merupakan rancangan pengembangan dan belum mencerminkan alamat API atau struktur database yang aktif. Perbarui catatan ini dan lakukan pengujian ulang setiap kali perilaku endpoint berubah.


## 11. Login dan hak akses pengguna

> **Status: BELUM DIIMPLEMENTASIKAN.** Pada source code saat ini belum ada tabel akun, endpoint login, token, ataupun pemeriksaan hak akses. Seluruh endpoint Produk, Pelanggan, dan Penjualan yang tercantum pada bagian sebelumnya masih dapat dipanggil tanpa login.

### 11.1 Jenis pengguna

| Pengguna | Aplikasi utama | Kegiatan utama |
|---|---|---|
| `ADMIN` | Web Admin | Mengelola data produk/pelanggan, memantau transaksi dan laporan, serta mengelola akun |
| `SPG` | Mobile SPG | Melihat produk, membantu pelanggan, memilih pelanggan yang sudah terdaftar atau menambahkan pelanggan baru, dan mengirim pesanan sementara |
| `KASIR` | Desktop Kasir | Memeriksa pesanan, membuat transaksi resmi, memproses pembayaran, dan mencetak nota |

### 11.2 Alamat API login yang diusulkan

Alamat berikut merupakan rancangan, bukan endpoint yang sudah tersedia.

| Method | Alamat | Fungsi |
|---|---|---|
| POST | `/api/auth/login` | Memeriksa username dan password, lalu mengembalikan token dan informasi pengguna |
| GET | `/api/auth/me` | Mengambil informasi pengguna yang sedang login |
| POST | `/api/auth/logout` | Mengakhiri sesi login |

Contoh request login jika username dipilih sebagai nama yang digunakan untuk login:

~~~json
{
  "username": "nama-pengguna",
  "password": "password"
}
~~~

Penggunaan username sebagai nama login masih perlu disepakati. Contoh ini belum menjadi kontrak final.

Contoh response sukses:

~~~json
{
  "success": true,
  "data": {
    "access_token": "<token>",
    "token_type": "Bearer",
    "user": {
      "id_user": "<id-pengguna>",
      "username": "nama-pengguna",
      "nama_lengkap": "Nama Pengguna",
      "role": "ADMIN"
    }
  }
}
~~~

Field dan cara kerja token masih perlu disepakati bersama penanggung jawab backend sebelum digunakan oleh Web, Mobile, dan Desktop.

### 11.3 Pengelolaan akun

Akun dibuat dan dikelola oleh Admin. Tidak ada pendaftaran akun secara bebas. Alamat API untuk melihat, menambah, mengubah, menonaktifkan, dan mengatur ulang password akun belum ditetapkan.

Server tidak boleh mengembalikan password atau password hash dalam response. Password harus disimpan dalam bentuk hash.

### 11.4 Aturan hak akses

- Admin menggunakan Web Admin untuk pengelolaan dan pemantauan.
- SPG menggunakan Mobile untuk membantu pelanggan dan membuat/mengirim pesanan sementara.
- Kasir menggunakan Desktop untuk memeriksa pesanan dan menyelesaikan transaksi resmi.
- Server API harus memeriksa hak akses setiap request. Menyembunyikan tombol atau halaman di aplikasi tidak cukup.
- Admin bertanggung jawab mengelola data pelanggan. SPG boleh melihat dan memilih pelanggan yang sudah terdaftar serta menambahkan pelanggan baru untuk kebutuhan pesanan sementara.\n- SPG tidak mengubah atau menghapus data pelanggan yang sudah tersimpan.\n- Kasir memeriksa data pelanggan yang terhubung dengan pesanan dan tidak mengelola data master pelanggan.\n- Hak akses untuk operasi API lainnya tetap harus diperiksa oleh server.

## 12. Pesanan sementara dari SPG

> **Status: BELUM DIIMPLEMENTASIKAN.** Database saat ini belum memiliki tabel pesanan sementara dan server belum memiliki alamat API untuk membuat atau mengirim pesanan tersebut.

### 12.1 Alur yang direncanakan

1. SPG memilih pelanggan yang sudah terdaftar atau menambahkan data pelanggan baru melalui Mobile, kemudian memilih produk.
2. SPG mencatat produk serta jumlah yang diminta pelanggan ke pesanan sementara.
3. SPG mengirim pesanan tersebut kepada Kasir.
4. Kasir melihat pesanan yang masuk dan mulai memprosesnya.
5. Kasir memeriksa kembali harga dan stok yang tersedia. Jika harga berubah dari informasi pada saat pesanan dibuat, Kasir perlu menyampaikan perbedaan tersebut kepada pelanggan. Apakah persetujuan pelanggan wajib diminta dan bagaimana persetujuan itu dicatat masih perlu disepakati.
6. Setelah disetujui, Kasir mencatat transaksi resmi dan memproses pembayaran.
7. Server menyimpan transaksi beserta detail dan mengurangi stok.

Pesanan sementara bukan transaksi penjualan resmi, tidak dihitung sebagai omzet, dan tidak mengurangi stok.

### 12.2 Alamat API yang perlu dibuat

Berikut nama alamat API yang dapat digunakan sebagai rancangan awal. Nama dan bentuk request/response final harus diperiksa bersama sebelum mulai diimplementasikan.

| Method | Alamat yang diusulkan | Kegiatan |
|---|---|---|
| POST | \`/api/pesanan-sementara\` | SPG membuat pesanan sementara |
| GET | \`/api/pesanan-sementara\` | SPG, Kasir, atau Admin melihat pesanan sesuai hak akses |
| GET | \`/api/pesanan-sementara/:id\` | Melihat detail satu pesanan |
| PATCH | \`/api/pesanan-sementara/:id\` | SPG memperbarui pesanan sebelum dikirim |
| POST | \`/api/pesanan-sementara/:id/kirim\` | SPG mengirim pesanan kepada Kasir |
| POST | \`/api/pesanan-sementara/:id/ambil\` | Kasir mulai menangani pesanan |
| POST | \`/api/pesanan-sementara/:id/selesaikan\` | Kasir membuat transaksi resmi dari pesanan yang telah diperiksa |
| POST | \`/api/pesanan-sementara/:id/batalkan\` | Membatalkan pesanan sesuai hak akses dan aturan status |

Semua alamat di atas belum tersedia pada server saat ini. Nama endpoint dan bentuk request/response perlu ditetapkan bersama sebelum implementasi.

### 12.3 Aturan penyelesaian transaksi

- Server memeriksa kembali produk, harga, dan stok saat Kasir menyelesaikan transaksi.
- Harga yang tersimpan pada pesanan sementara hanya menjadi informasi saat pesanan dibuat. Harga transaksi mengikuti data produk yang berlaku saat transaksi diselesaikan.
- Jika harga berubah, perbedaan harga perlu disampaikan kepada pelanggan. Cara meminta dan mencatat persetujuan pelanggan harus disepakati sebelum alur ini diimplementasikan.
- Pesanan sementara tidak boleh mengurangi stok.
- Pengurangan stok terjadi ketika transaksi resmi berhasil disimpan.
- Satu pesanan sementara hanya boleh menghasilkan satu transaksi resmi.
- Penyimpanan transaksi, detail, perubahan status pesanan, dan pengurangan stok harus dilakukan sebagai satu proses database. Jika salah satu bagian gagal, seluruh proses dibatalkan.

## 13. Perbedaan kondisi saat ini dan alur pengembangan berikutnya

| Bagian | Yang tersedia saat ini | Yang akan dikembangkan |
|---|---|---|
| Pencatatan transaksi | Petugas membuat transaksi langsung melalui Web Admin | Kasir menyelesaikan transaksi dari pesanan yang dikirim SPG |
| Aplikasi SPG | Belum tersedia | Mobile untuk membuat dan mengirim pesanan sementara |
| Aplikasi Kasir | Belum tersedia | Desktop untuk memeriksa pesanan dan menyelesaikan transaksi |
| Pesanan sementara | Belum tersedia | Disimpan di database dan dapat dilihat oleh Kasir |
| Pengurangan stok | Ketika `POST /api/penjualan` berhasil | Ketika transaksi resmi selesai dibuat dari pesanan |
| Login dan hak akses | Belum tersedia | Login untuk Admin, SPG, dan Kasir serta pembatasan akses melalui server |

Perilaku API Penjualan yang sudah berjalan tidak boleh dianggap sama dengan alur pesanan sementara. Perubahan menuju alur baru perlu diimplementasikan dan diuji.

## 14. Hal yang perlu dipastikan sebelum pengembangan

1. Nama dan bentuk status pesanan sementara.
2. Tata cara koreksi data pelanggan yang sudah tersimpan apabila ditemukan kesalahan.
3. Apakah perubahan harga memerlukan persetujuan pelanggan dan bagaimana persetujuan tersebut dicatat.
4. Siapa yang boleh membatalkan pesanan dan pada tahap apa.
5. Apakah pesanan memiliki batas waktu sebelum kedaluwarsa.
6. Rincian hak akses Admin, SPG, dan Kasir pada setiap operasi API.
7. Cara kerja token, masa berlaku, dan logout.

Bagian 11–14 adalah rancangan untuk pengembangan berikutnya. Bagian tersebut bukan dokumentasi fitur yang sudah tersedia. Bagian 1–10 tetap menjelaskan perilaku API yang ditemukan pada source code saat ini.

---
Dokumen ini membedakan perilaku API yang sudah tersedia dari kebutuhan pengembangan berikutnya. Perbarui bagian implementasi setelah alamat API, field, atau aturan proses benar-benar berubah dan telah diuji.
