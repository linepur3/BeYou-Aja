# Kontrak Database — BeYou Prestige Apparel

Dokumen ini mencatat schema SQLite yang digunakan server. Schema sumber berada di `server/src/sql_scripts/init.sql` dan selaras dengan `init.sql` di root repository. Perubahan schema perlu diselaraskan dengan kontrak API dan client.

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

