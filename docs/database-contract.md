# Kontrak Data Awal

Ringkasan ini mengikuti rancangan data dalam dokumen tugas PBAD. Gunakan sebagai acuan sebelum implementasi `init.sql`; setiap perubahan perlu disepakati dan diselaraskan antara dokumentasi, API, dan client.

## Aturan umum
- Database bersama: SQLite.
- PK/FK bertipe `TEXT` karena ID berupa kode alfanumerik yang dibuat API.
- Harga dan nominal transaksi bertipe `INTEGER` dalam rupiah bulat, bukan `REAL`.
- `tanggal_penjualan` disimpan sebagai teks ISO 8601.
- Satu baris Produk merepresentasikan satu SKU/kombinasi model, warna, dan ukuran.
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
| `harga_jual` | INTEGER | Rupiah bulat, >= 0 |
| `stok` | INTEGER | Bilangan bulat, >= 0 |
| `is_aktif` | INTEGER | 1 aktif, 0 nonaktif |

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
| `metode_bayar` | TEXT | Tunai atau QRIS |
| `status` | TEXT | Selesai atau Dibatalkan |
| `total_penjualan` | INTEGER | Rupiah bulat |
| `jumlah_bayar` | INTEGER | Rupiah bulat |

Pembeli umum menggunakan record pelanggan khusus bernama “Umum”. Karena itu `id_pelanggan` sebaiknya wajib terisi, merujuk record pelanggan tersebut bila pembeli tidak didata.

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

## Catatan yang perlu disepakati
Narasi model data dalam dokumen tugas menyebut `id_pelanggan` boleh kosong, tetapi tabel struktur dan aturan pembeli umum menggunakan record “Umum”. Kontrak ini mengikuti aturan yang lebih eksplisit: `id_pelanggan` wajib dan pembeli umum menggunakan record “Umum”. Pastikan tim menyetujui keputusan ini sebelum schema SQL dibuat.
