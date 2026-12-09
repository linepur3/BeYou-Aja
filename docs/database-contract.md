# Kontrak Database — BeYou Prestige Apparel

> **Status:** Bagian awal mendokumentasikan empat tabel SQLite yang tersedia pada `main`. Bagian setelah pemisah adalah rancangan tambahan untuk login, akun pengguna, dan pesanan sementara yang belum diimplementasikan. Jangan menganggap tabel usulan sudah ada di database.

Dokumen ini mencatat schema SQLite yang digunakan server. Sumber schema berada di `server/src/sql_scripts/init.sql`. Perubahan schema perlu diselaraskan dengan kontrak API dan client.

## Aturan umum
- Database bersama: SQLite.
- PK/FK bertipe `TEXT` karena ID berupa kode alfanumerik yang dibuat API.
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

## Rancangan tambahan database untuk akun dan pesanan sementara

> **Status: RANCANGAN, BELUM ADA PADA DATABASE SAAT INI.** Database yang berjalan masih memiliki empat tabel pada bagian awal dokumen ini. Tabel tambahan berikut baru dibuat ketika fitur login dan pesanan sementara mulai diimplementasikan.

## 1. Tabel akun pengguna

Tabel ini diperlukan untuk menyimpan akun Admin, SPG, dan Kasir.

| Kolom yang dibutuhkan | Kegunaan |
|---|---|
| `id_user` | ID unik akun |
| `username` | Nama pengguna untuk login, harus unik |
| `nama_lengkap` | Nama pengguna |
| `password_hash` | Hasil pengamanan password; bukan password asli |
| `role` | Jenis pengguna: `ADMIN`, `SPG`, atau `KASIR` |
| `is_aktif` | Menandakan akun aktif atau tidak |

Nama field, tipe data, dan kolom waktu tambahan ditetapkan saat schema final dibuat. Password tidak boleh disimpan dalam bentuk teks biasa.

## 2. Tabel sesi login (jika diperlukan)

Jika rancangan login mengharuskan server dapat mencabut sesi secara langsung ketika pengguna logout atau akun dinonaktifkan, database dapat memerlukan tabel sesi login.

Informasi yang mungkin disimpan:
- ID sesi;
- akun pemilik sesi;
- aplikasi yang digunakan (Web, Mobile, atau Desktop);
- waktu dibuat dan kedaluwarsa;
- status atau waktu pencabutan sesi.

Tabel ini belum diputuskan. Kebutuhannya bergantung pada cara token dan logout yang dipilih oleh tim backend.

## 3. Tabel pesanan sementara

Tabel header pesanan sementara menyimpan informasi utama pesanan yang dibuat SPG dan dikirim kepada Kasir.

| Kolom yang dibutuhkan | Kegunaan |
|---|---|
| `id_pesanan` | ID unik pesanan |
| `id_spg` | Akun SPG yang membuat pesanan |
| `id_pelanggan` | Pelanggan yang dilayani |
| `status` | Posisi pesanan dalam proses |
| `id_kasir` | Kasir yang menangani pesanan, jika sudah diambil |
| `id_penjualan` | Referensi transaksi resmi setelah pesanan diselesaikan |
| Waktu dibuat/diperbarui | Mengetahui kapan pesanan dibuat dan diubah |

Nama tabel, nama field, tipe data, dan aturan status masih perlu ditetapkan sebelum implementasi.

Status yang dapat dipertimbangkan:
- `DRAFT`: pesanan masih disusun oleh SPG;
- `MENUNGGU_KASIR`: pesanan sudah dikirim dan menunggu Kasir;
- `DIPROSES_KASIR`: pesanan sedang ditangani Kasir;
- `DIKONVERSI`: pesanan sudah menjadi transaksi resmi;
- `DIBATALKAN`: pesanan tidak dilanjutkan.

Nama status dan aturan perubahan status tersebut merupakan rancangan awal, bukan nilai yang sudah ada di database.

## 4. Tabel detail pesanan sementara

Tabel detail menyimpan produk dan jumlah barang pada setiap pesanan.

| Kolom yang dibutuhkan | Kegunaan |
|---|---|
| `id_detail_pesanan` | ID unik baris detail |
| `id_pesanan` | Menghubungkan detail dengan pesanan |
| `id_produk` | Produk yang dipilih |
| `qty` | Jumlah produk |
| `harga_saat_dibuat` | Opsional; menyimpan harga ketika SPG menyusun pesanan untuk dibandingkan saat Kasir memeriksa ulang |

Kebutuhan menyimpan harga saat pesanan dibuat harus dikonfirmasi karena harga transaksi resmi tetap perlu mengikuti harga yang berlaku ketika transaksi diselesaikan.

## 5. Hubungan data yang direncanakan

- Satu akun SPG dapat membuat banyak pesanan sementara.
- Satu pelanggan dapat memiliki banyak pesanan sementara.
- Satu pesanan sementara memiliki satu atau lebih detail pesanan.
- Satu produk dapat muncul pada banyak detail pesanan.
- Satu pesanan sementara dapat dihubungkan dengan paling banyak satu transaksi resmi.
- Satu transaksi resmi tetap tersimpan pada tabel `penjualan` dan `penjualan_detail` yang sudah ada.

Pesanan sementara tidak menggantikan tabel Penjualan. Pesanan baru menjadi transaksi resmi setelah diperiksa dan diselesaikan oleh Kasir.

## 6. Aturan penyimpanan dan perubahan stok

1. Membuat atau mengubah pesanan sementara tidak mengurangi stok pada tabel `produk`.
2. Kasir memeriksa kembali harga dan stok sebelum menyelesaikan transaksi.
3. Jika harga berubah, perubahan tersebut perlu dikonfirmasi kepada pelanggan.
4. Setelah disetujui, server menyimpan data ke tabel `penjualan` dan `penjualan_detail`.
5. Pengurangan stok dilakukan pada saat transaksi resmi berhasil disimpan.
6. Satu pesanan tidak boleh menghasilkan lebih dari satu transaksi resmi.
7. Jika penyimpanan transaksi atau pengurangan stok gagal, seluruh proses harus dibatalkan agar database tidak menyimpan data sebagian.

## 7. Hubungan dengan database yang sudah ada

Empat tabel existing—`produk`, `pelanggan`, `penjualan`, dan `penjualan_detail`—tetap digunakan.

Penambahan tabel akun dan pesanan sementara harus dilakukan tanpa menghapus database atau data yang sudah tersimpan. Perubahan schema perlu dibuat sebagai perubahan/migrasi terpisah dan diuji pada:
- database baru;
- database yang sudah memiliki data produk dan pelanggan;
- database yang sudah memiliki riwayat penjualan.

Rincian nama tabel, field, tipe data, relasi, dan indeks final harus disepakati sebelum perubahan `init.sql` atau migration dibuat.

## 8. Hal yang masih perlu ditetapkan

- Apakah tabel sesi login diperlukan.
- Nama tabel dan field final untuk pesanan sementara.
- Status serta perubahan status pesanan.
- Apakah harga saat pesanan dibuat harus disimpan.
- Apakah pesanan dapat dibatalkan setelah mulai ditangani Kasir.
- Kebijakan batas waktu pesanan.
- Aturan jika data pelanggan atau produk berubah ketika pesanan masih menunggu Kasir.

Rancangan pada bagian ini tidak menggantikan schema aktual di bagian awal dokumen. Jangan menganggap tabel-tabel tambahan sudah tersedia sebelum perubahan database benar-benar dibuat dan diuji.
