> **Status dokumen:** Bagian awal menjelaskan empat tabel yang benar-benar tersedia pada database saat ini. Bagian setelah pemisah berisi rancangan tambahan untuk login dan pesanan sementara yang belum dibuat.

# Kontrak Database — BeYou Prestige Apparel

Dokumen ini mencatat schema SQLite yang digunakan server. Sumber schema berada di `server/src/sql_scripts/init.sql`. Perubahan schema perlu diselaraskan dengan kontrak API dan client.

## Aturan umum
- Database bersama: SQLite.
- Kolom ID dan relasi menggunakan tipe `TEXT`.
- **PK (Primary Key/Kunci Utama)** adalah kolom ID unik untuk setiap baris data. **FK (Foreign Key/Kunci Relasi)** menghubungkan data pada satu tabel dengan data di tabel lain.
- Harga dan nominal transaksi bertipe `INTEGER` dalam rupiah bulat.
- `tanggal_penjualan` disimpan sebagai teks ISO 8601.
- Satu baris Produk merepresentasikan satu SKU/kombinasi model, warna, dan ukuran.
- Harga satuan disalin ke Penjualan Detail ketika transaksi dibuat.
- Semua client menggunakan REST API, bukan akses langsung ke SQLite.
- Koneksi server mengaktifkan `PRAGMA foreign_keys = ON`.
- Inisialisasi memakai `CREATE TABLE/INDEX IF NOT EXISTS`; tidak menghapus atau memigrasikan tabel/data yang sudah ada dan tidak menambahkan seed.

## Produk
| Atribut | Tipe | Aturan awal |
|---|---|---|
| `id_produk` | TEXT | PK, ID unik dibuat API |
| `sku` | TEXT | Wajib dan unik |
| `nama_produk` | TEXT | Wajib |
| `kategori` | TEXT | Wajib |
| `warna` | TEXT | Wajib |
| `ukuran` | TEXT | Wajib |
| `gambar_url` | TEXT | Opsional |
| `harga_jual` | INTEGER | Wajib, rupiah bulat, >= 0 |
| `stok` | INTEGER | Wajib, bilangan bulat, >= 0 |
| `is_aktif` | INTEGER | Wajib, 1 aktif atau 0 nonaktif; default 1 |

## Pelanggan
| Atribut | Tipe | Aturan awal |
|---|---|---|
| `id_pelanggan` | TEXT | PK, ID unik dibuat API |
| `nama_pelanggan` | TEXT | Wajib |
| `no_telepon` | TEXT | Opsional |
| `alamat` | TEXT | Opsional |

## Penjualan
| Atribut | Tipe | Aturan awal |
|---|---|---|
| `id_penjualan` | TEXT | PK, ID unik dibuat API |
| `no_penjualan` | TEXT | Wajib dan unik, contoh PJ-00001 |
| `id_pelanggan` | TEXT | Wajib, FK ke Pelanggan |
| `tanggal_penjualan` | TEXT | Wajib, ISO 8601 |
| `metode_bayar` | TEXT | Wajib: Tunai, Debit, Kredit atau QRIS |
| `status` | TEXT | Wajib: Tertunda, Selesai atau Dibatalkan |
| `total_penjualan` | INTEGER | Wajib, rupiah bulat, >= 0 |
| `jumlah_bayar` | INTEGER | Wajib, rupiah bulat, >= 0 |

## Penjualan Detail
| Atribut | Tipe | Aturan awal |
|---|---|---|
| `id_detail` | TEXT | PK, ID unik dibuat API |
| `id_penjualan` | TEXT | Wajib, FK ke Penjualan |
| `id_produk` | TEXT | Wajib, FK ke Produk |
| `qty` | INTEGER | Wajib, harus > 0 |
| `harga_satuan` | INTEGER | Wajib, >= 0; harga unit saat transaksi |
| `subtotal` | INTEGER | Wajib, harus sama dengan `qty × harga_satuan` |

## Relasi
- Pelanggan 1 — 0..N Penjualan.
- Penjualan 1 — 1..N Penjualan Detail.
- Produk 1 — 0..N Penjualan Detail.
- Penghapusan pelanggan/produk/penjualan yang direferensikan ditolak (`ON DELETE RESTRICT`); pembaruan ID parent diteruskan (`ON UPDATE CASCADE`).

## Indeks
- `idx_penjualan_pelanggan` pada `penjualan(id_pelanggan)`.
- `idx_penjualan_tanggal` pada `penjualan(tanggal_penjualan)`.
- `idx_detail_penjualan` pada `penjualan_detail(id_penjualan)`.
- `idx_detail_produk` pada `penjualan_detail(id_produk)`.

## Aturan integritas yang perlu diuji
1. Database menolak SKU/nomor penjualan duplikat, nilai harga/stok/nominal negatif, qty tidak positif, dan subtotal yang tidak sesuai.
2. Database menolak relasi yang menunjuk ke parent yang tidak ada serta penghapusan parent yang masih direferensikan.
3. API tetap bertanggung jawab membuat operasi penjualan, detail, total, dan perubahan stok secara atomik.
4. API bertanggung jawab atas aturan bisnis seperti pemulihan stok satu kali saat pembatalan, menonaktifkan produk yang memiliki riwayat, serta validasi payload.


---

## Rancangan tambahan untuk akun dan pesanan sementara

> **Status: BELUM DIIMPLEMENTASIKAN.** Database yang berjalan masih memiliki empat tabel yang dijelaskan pada bagian sebelumnya. Tabel di bawah merupakan rancangan untuk pengembangan berikutnya, bukan bagian dari database saat ini.

## 1. Data akun pengguna

Sistem nantinya membutuhkan data akun untuk Admin, SPG, dan Kasir.

| Kolom yang dibutuhkan | Kegunaan |
|---|---|
| `id_pengguna` | ID unik akun |
| `username` | Nama pengguna pada akun; apakah juga digunakan untuk login masih perlu disepakati |
| `nama_pengguna` | Nama lengkap pengguna |
| `password_hash` | Hasil pengamanan password; bukan password asli |
| `role` | Jenis pengguna: `ADMIN`, `SPG`, atau `KASIR` |
| `is_aktif` | Menandakan akun aktif atau tidak |
| Waktu dibuat dan diperbarui | Mencatat kapan data akun dibuat atau diubah |

Nama tabel, nama kolom, tipe data, dan aturan rinci perlu ditetapkan sebelum perubahan database dibuat. Password tidak boleh disimpan sebagai teks biasa.

## 2. Data sesi login (jika diperlukan)

Apabila tim memilih agar server dapat mengakhiri sesi login secara langsung ketika pengguna logout atau akunnya dinonaktifkan, database mungkin memerlukan tabel untuk mencatat sesi tersebut.

Informasi yang mungkin disimpan:
- ID sesi;
- akun pemilik sesi;
- aplikasi yang digunakan (Web, Mobile, atau Desktop);
- waktu sesi dibuat dan berakhir;
- waktu sesi dicabut, jika ada.

Tabel ini belum dipastikan karena bergantung pada cara kerja token dan logout yang dipilih oleh tim.

## 3. Data pesanan sementara

Pesanan sementara menyimpan pesanan yang dibuat SPG dan dikirim kepada Kasir sebelum menjadi transaksi resmi.

| Kolom yang dibutuhkan | Kegunaan |
|---|---|
| `id_pesanan` | ID unik pesanan |
| `id_spg` | Akun SPG yang membuat pesanan |
| `id_pelanggan` | Pelanggan yang dilayani |
| `status` | Tahap pesanan dalam proses SPG–Kasir |
| `id_kasir` | Akun Kasir yang menangani pesanan; kosong sebelum pesanan diambil |
| `id_penjualan` | Referensi transaksi resmi setelah pesanan diselesaikan; kosong sebelum transaksi dibuat |
| Waktu dibuat dan diperbarui | Mencatat kapan pesanan dibuat atau diubah |

Nama tabel, nama kolom, tipe data, dan aturan status merupakan rancangan awal. Pesanan harus terhubung dengan data pelanggan yang sudah ada karena transaksi resmi saat ini mewajibkan pelanggan dipilih. Database tidak membuat pelanggan umum secara otomatis.

Status yang dapat dipertimbangkan:
- `DRAFT`: pesanan masih disusun oleh SPG;
- `MENUNGGU_KASIR`: pesanan sudah dikirim dan menunggu Kasir;
- `DIPROSES_KASIR`: pesanan sedang ditangani Kasir;
- `DIKONVERSI`: pesanan sudah menjadi transaksi resmi;
- `DIBATALKAN`: pesanan tidak dilanjutkan.

Nama status dan aturan perubahan status harus ditetapkan bersama sebelum dimasukkan ke database dan API.

## 4. Detail pesanan sementara

Setiap pesanan memiliki satu atau lebih baris detail untuk menyimpan barang yang dipilih pelanggan.

| Kolom yang dibutuhkan | Kegunaan |
|---|---|
| `id_detail_pesanan` | ID unik baris detail |
| `id_pesanan` | Menghubungkan detail dengan pesanan |
| `id_produk` | Produk yang dipilih |
| `qty` | Jumlah produk yang diminta |
| Harga saat pesanan dibuat (jika diperlukan) | Dapat digunakan untuk membandingkan harga saat Kasir memeriksa pesanan |

Perlu diputuskan apakah harga pada saat SPG membuat pesanan perlu disimpan. Harga pada transaksi resmi tetap harus mengikuti harga produk yang berlaku ketika transaksi diselesaikan.

## 5. Hubungan data yang direncanakan

- Satu akun SPG dapat membuat banyak pesanan sementara.
- Satu pelanggan dapat memiliki banyak pesanan sementara.
- Satu pesanan sementara memiliki satu atau lebih detail pesanan.
- Satu produk dapat muncul pada banyak detail pesanan.
- Satu pesanan sementara hanya boleh menghasilkan paling banyak satu transaksi resmi.
- Transaksi resmi tetap disimpan pada tabel `penjualan` dan `penjualan_detail` yang sudah tersedia.

Pesanan sementara tidak menggantikan tabel Penjualan. Pesanan baru menjadi transaksi resmi setelah diperiksa dan diselesaikan oleh Kasir.

## 6. Aturan stok saat pesanan diproses

1. Membuat atau mengubah pesanan sementara tidak mengurangi stok.
2. Kasir memeriksa kembali ketersediaan stok sebelum membuat transaksi resmi.
3. Harga produk juga perlu diperiksa kembali ketika Kasir memproses pesanan.
4. Pengurangan stok dilakukan ketika transaksi resmi berhasil disimpan.
5. Satu pesanan tidak boleh menghasilkan lebih dari satu transaksi resmi.
6. Penyimpanan transaksi, detail, perubahan status pesanan, dan pengurangan stok harus dilakukan sebagai satu proses database. Jika salah satu bagian gagal, seluruh proses harus dibatalkan agar data tidak tersimpan sebagian.

Aturan rinci untuk menangani perubahan harga—termasuk apakah harus meminta persetujuan pelanggan dan bagaimana persetujuan itu dicatat—masih perlu disepakati.

## 7. Penambahan tanpa menghapus data lama

Empat tabel yang sudah tersedia—`produk`, `pelanggan`, `penjualan`, dan `penjualan_detail`—tetap digunakan.

Tabel akun dan pesanan sementara merupakan tambahan. Penambahannya tidak boleh menghapus database atau data yang sudah tersimpan. Perubahan struktur database harus dibuat sebagai perubahan terpisah dan diuji pada:
- database baru;
- database yang sudah memiliki data produk dan pelanggan;
- database yang sudah memiliki riwayat penjualan.

Rincian nama tabel, kolom, tipe data, relasi, dan indeks final perlu disepakati sebelum file `init.sql` atau file perubahan database dibuat.

## 8. Hal yang masih perlu ditetapkan

- Apakah data sesi login perlu disimpan di database.
- Nama tabel dan kolom final untuk pesanan sementara.
- Nama status dan aturan perubahan status pesanan.
- Apakah harga saat pesanan dibuat perlu disimpan.
- Cara menangani perubahan harga sebelum transaksi resmi dibuat.
- Siapa yang boleh membatalkan pesanan dan pada tahap apa.
- Apakah pesanan memiliki batas waktu.
- Aturan jika data pelanggan atau produk berubah ketika pesanan menunggu Kasir.

Rancangan pada bagian ini tidak menggantikan struktur database yang sudah tersedia pada bagian awal. Jangan menganggap tabel tambahan sudah tersedia sebelum benar-benar dibuat dan diuji.
