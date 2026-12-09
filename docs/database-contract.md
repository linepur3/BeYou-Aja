---

## Rancangan tambahan database untuk akun dan pesanan sementara

> **Status: RANCANGAN, BELUM ADA PADA DATABASE SAAT INI.** Database yang berjalan masih memiliki empat tabel pada bagian awal dokumen ini. Tabel tambahan berikut baru dibuat ketika fitur login dan pesanan sementara mulai diimplementasikan.

## 1. Tabel akun pengguna (`pengguna`)

Tabel ini menyimpan akun Admin, SPG, dan Kasir.

| Kolom | Tipe data | Aturan/kegunaan |
|---|---|---|
| `id_pengguna` | TEXT | Kunci utama (PK); ID unik yang dibuat server |
| `username` | TEXT | Wajib dan unik; nama pengguna. Penggunaannya sebagai identifier login masih perlu disepakati |
| `nama_pengguna` | TEXT | Wajib; nama pengguna |
| `password_hash` | TEXT | Wajib; hasil pengamanan password, bukan password asli |
| `role` | TEXT | Wajib; salah satu dari `ADMIN`, `SPG`, atau `KASIR` |
| `is_aktif` | INTEGER | Wajib; 1 aktif atau 0 nonaktif |
| `created_at` | TEXT | Waktu akun dibuat |
| `updated_at` | TEXT | Waktu terakhir data akun diperbarui |

Nama dan tipe kolom merupakan rancangan awal. Password tidak boleh disimpan dalam bentuk teks biasa. Algoritma pengamanan password ditentukan oleh penanggung jawab backend sebelum implementasi.

## 2. Tabel sesi login (`sesi_login`) — jika diperlukan

Tabel ini hanya diperlukan apabila tim memilih agar server dapat mencabut sesi login secara langsung, misalnya ketika pengguna logout atau akunnya dinonaktifkan.

| Kolom | Tipe data | Aturan/kegunaan |
|---|---|---|
| `id_sesi` | TEXT | Kunci utama (PK); ID sesi |
| `id_pengguna` | TEXT | Relasi ke akun pada tabel `pengguna` |
| `aplikasi` | TEXT | Aplikasi yang digunakan: Web, Mobile, atau Desktop |
| `dibuat_pada` | TEXT | Waktu sesi dibuat |
| `berlaku_sampai` | TEXT | Waktu sesi berakhir |
| `dicabut_pada` | TEXT | Boleh kosong; waktu sesi dicabut, jika ada |

Tabel dan kolom ini belum dipastikan. Kebutuhannya bergantung pada cara token dan proses logout yang dipilih tim.

## 3. Tabel pesanan sementara (`pesanan_sementara`)

Tabel ini menyimpan informasi utama pesanan yang dibuat SPG dan dikirim kepada Kasir.

| Kolom | Tipe data | Aturan/kegunaan |
|---|---|---|
| `id_pesanan` | TEXT | Kunci utama (PK); ID unik pesanan |
| `id_spg` | TEXT | Relasi ke akun SPG yang membuat pesanan |
| `id_pelanggan` | TEXT | Relasi ke pelanggan; wajib karena transaksi resmi memerlukan pelanggan |
| `status` | TEXT | Status pesanan dalam proses SPG–Kasir |
| `id_kasir` | TEXT | Boleh kosong; akun Kasir yang menangani pesanan |
| `id_penjualan` | TEXT | Boleh kosong; diisi setelah pesanan menjadi transaksi resmi |
| `created_at` | TEXT | Waktu pesanan dibuat |
| `updated_at` | TEXT | Waktu pesanan terakhir diperbarui |

Nama tabel dan field merupakan rancangan awal. Pesanan harus terhubung dengan data pelanggan yang sudah ada; database saat ini tidak membuat pelanggan umum secara otomatis.

Status yang dapat digunakan sebagai rancangan awal:
- `DRAFT`: pesanan masih disusun SPG;
- `MENUNGGU_KASIR`: pesanan telah dikirim dan menunggu Kasir;
- `DIPROSES_KASIR`: pesanan sedang ditangani Kasir;
- `DIKONVERSI`: pesanan telah menjadi transaksi resmi;
- `DIBATALKAN`: pesanan tidak dilanjutkan.

Nama status dan aturan perpindahannya harus disepakati sebelum dimasukkan ke struktur database dan API.

## 4. Tabel detail pesanan sementara (`pesanan_sementara_detail`)

Tabel ini menyimpan barang dan jumlah yang diminta pelanggan pada setiap pesanan.

| Kolom | Tipe data | Aturan/kegunaan |
|---|---|---|
| `id_detail_pesanan` | TEXT | Kunci utama (PK); ID unik baris detail |
| `id_pesanan` | TEXT | Relasi ke header pada tabel `pesanan_sementara` |
| `id_produk` | TEXT | Relasi ke produk pada tabel `produk` |
| `qty` | INTEGER | Wajib dan harus lebih dari 0 |
| `harga_saat_dibuat` | INTEGER | Wajib; menyimpan harga produk ketika SPG membuat pesanan |

Harga pada pesanan sementara digunakan sebagai pembanding ketika Kasir memeriksa pesanan. Harga tersebut bukan harga final transaksi. Saat transaksi diselesaikan, server harus membaca kembali harga produk yang berlaku. Jika berbeda, perubahan perlu dikonfirmasi kepada pelanggan sebelum transaksi disimpan.

## 5. Hubungan data yang direncanakan

- Satu akun SPG dapat membuat banyak pesanan sementara.
- Satu pelanggan dapat memiliki banyak pesanan sementara.
- Satu pesanan sementara memiliki satu atau lebih detail pesanan.
- Satu produk dapat muncul pada banyak detail pesanan.
- Satu pesanan sementara dapat menghasilkan paling banyak satu transaksi resmi.
- Transaksi resmi tetap disimpan pada tabel `penjualan` dan `penjualan_detail` yang sudah ada.

Pesanan sementara tidak menggantikan tabel Penjualan. Pesanan baru menjadi transaksi resmi setelah diperiksa dan diselesaikan oleh Kasir.

## 6. Aturan penyimpanan dan perubahan stok

1. Membuat atau mengubah pesanan sementara tidak mengurangi stok pada tabel `produk`.
2. Kasir memeriksa kembali harga dan stok sebelum menyelesaikan transaksi.
3. Jika harga berubah dari harga saat SPG membuat pesanan, perubahan tersebut harus dikonfirmasi kepada pelanggan.
4. Setelah disetujui, server menyimpan data ke tabel `penjualan` dan `penjualan_detail`.
5. Pengurangan stok dilakukan ketika transaksi resmi berhasil disimpan.
6. Server harus memastikan satu pesanan tidak menghasilkan lebih dari satu transaksi resmi.
7. Penyimpanan transaksi, detail, perubahan status pesanan, dan pengurangan stok dilakukan dalam satu proses database. Jika salah satu bagian gagal, seluruh proses harus dibatalkan agar database tidak menyimpan data sebagian.

## 7. Hubungan dengan database yang sudah ada

Empat tabel existing—`produk`, `pelanggan`, `penjualan`, dan `penjualan_detail`—tetap digunakan.

Tabel akun dan pesanan sementara merupakan tambahan. Penambahannya tidak boleh menghapus database atau data yang sudah tersimpan. Perubahan struktur database perlu dibuat sebagai perubahan/migrasi terpisah dan diuji pada:
- database baru;
- database yang sudah memiliki data produk dan pelanggan;
- database yang sudah memiliki riwayat penjualan.

Rincian final nama tabel, kolom, tipe data, relasi, dan indeks harus disepakati sebelum perubahan `init.sql` atau file migrasi dibuat.

## 8. Hal yang masih perlu ditetapkan

- Apakah tabel sesi login diperlukan.
- Nama field final dan aturan status pesanan.
- Cara menangani perubahan harga sebelum transaksi diselesaikan.
- Siapa yang boleh membatalkan pesanan dan pada tahap apa.
- Apakah pesanan memiliki batas waktu sebelum kedaluwarsa.
- Aturan jika data pelanggan atau produk berubah ketika pesanan masih menunggu Kasir.

Rancangan pada bagian ini tidak menggantikan struktur database yang sudah ada di bagian awal dokumen. Jangan menganggap tabel-tabel tambahan sudah tersedia sebelum perubahan database benar-benar dibuat dan diuji.
