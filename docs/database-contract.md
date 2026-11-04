# Data Awal
Ringkasan ini mengikuti rancangan data dalam dokumen tugas PBAD. Gunakan sebagai acuan sebelum implementasi `init.sql`; setiap perubahan perlu disepakati dan diselaraskan antara dokumentasi, API, dan client.

## Aturan umum
- Database bersama: SQLite.
- PK/FK bertipe `TEXT` karena ID berupa kode alfanumerik yang dibuat API.
- Harga dan nominal transaksi bertipe `INTEGER` dalam rupiah bulat.
- `tanggal_penjualan` disimpan sebagai teks ISO 8601.
- Satu baris Produk merepresentasikan satu SKU/kombinasi model, warna, dan ukuran.
- File gambar produk disimpan di layanan penyimpanan file; SQLite hanya menyimpan URL/path pada `gambar_url`.
- Harga satuan disalin ke Penjualan Detail ketika transaksi dibuat.
- Semua client menggunakan REST API, bukan akses langsung ke SQLite.

## Produk
| Atribut | Tipe | Aturan awal |
|---|---|---|
| `id_produk` | TEXT | PK, ID unik dibuat API |
| `sku` | TEXT | Unik |
| `nama_produk` | TEXT | Nama produk |
| `kategori` | TEXT | Kategori |
| `warna` | TEXT | Warna |
| `ukuran` | TEXT | Ukuran |
| `gambar_url` | TEXT | Opsional; URL/path gambar produk, `NULL` jika belum ada |
| `harga_jual` | INTEGER | Rupiah bulat, >= 0 |
| `stok` | INTEGER | Bilangan bulat, >= 0 |
| `is_aktif` | INTEGER | 1 aktif, 0 nonaktif |

Untuk database yang sudah dibuat sebelum `gambar_url` ditambahkan, jalankan migrasi satu kali:
```sql
ALTER TABLE produk ADD COLUMN gambar_url TEXT;
```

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
| `no_penjualan` | TEXT | Unik, contoh PJ-00001 |
| `id_pelanggan` | TEXT | FK ke Pelanggan |
| `tanggal_penjualan` | TEXT | ISO 8601 |
| `metode_bayar` | TEXT | Tunai, Debit, Kredit atau QRIS |
| `status` | TEXT | Tertunda, Selesai atau Dibatalkan |
| `total_penjualan` | INTEGER | Rupiah bulat |
| `jumlah_bayar` | INTEGER | Rupiah bulat |

## Penjualan Detail
| Atribut | Tipe | Aturan awal |
|---|---|---|
| `id_detail` | TEXT | PK, ID unik dibuat API |
| `id_penjualan` | TEXT | FK ke Penjualan |
| `id_produk` | TEXT | FK ke Produk |
| `qty` | INTEGER | Harus > 0 |
| `harga_satuan` | INTEGER | Harga unit saat transaksi |
| `subtotal` | INTEGER | qty × harga_satuan |

## Relasi
- Pelanggan 1 — 0..N Penjualan.
- Penjualan 1 — 1..N Penjualan Detail.
- Produk 1 — 0..N Penjualan Detail.

## Aturan integritas yang perlu diuji
1. SKU dan nomor penjualan tidak boleh duplikat.
2. Stok/harga tidak boleh negatif; qty harus lebih dari nol.
3. Penjualan, detail, total, dan pengurangan stok harus atomik dalam satu transaksi SQLite.
4. Pembatalan mengembalikan stok satu kali saja.
5. Produk yang sudah muncul di riwayat sebaiknya dinonaktifkan, bukan dihapus permanen.
6. Pelanggan yang sudah terpakai pada penjualan tidak boleh dihapus permanen.
7. Validasi stok dan nominal harus dilakukan di API.
