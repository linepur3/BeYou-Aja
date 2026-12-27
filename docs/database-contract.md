# Kontrak Database — BeYou Prestige Apparel

Dokumen ini mencatat schema SQLite yang digunakan server. Sumber schema berada di `server/src/sql_scripts/init.sql`. Perubahan schema perlu diselaraskan dengan kontrak API dan client.

## Aturan umum
- Database bersama: SQLite.
- PK/FK bertipe `TEXT`; ID dibuat API menggunakan UUID.
- Harga dan nominal transaksi bertipe `INTEGER` dalam rupiah bulat.
- `tanggal_penjualan` disimpan sebagai teks ISO 8601.
- Satu baris Produk merepresentasikan satu SKU/kombinasi model, warna, dan ukuran.
- Harga satuan disalin ke Penjualan Detail ketika transaksi dibuat.
- Semua client menggunakan REST API, bukan akses langsung ke SQLite.
- Koneksi server mengaktifkan `PRAGMA foreign_keys = ON`.
- Inisialisasi memakai `CREATE TABLE/INDEX IF NOT EXISTS`; migrasi schema penjualan lama mempertahankan data dan menambahkan relasi draft/kasir.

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
| `id_pelanggan` | TEXT | Opsional, FK ke Pelanggan; dapat kosong untuk transaksi tanpa pelanggan |
| `id_kasir` | TEXT | Opsional, FK ke Pengguna; kasir yang melakukan checkout |
| `id_pesanan_sementara` | TEXT | Opsional dan unik, FK ke Draft; satu draft maksimal menjadi satu transaksi |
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

## Pengguna

| Atribut | Tipe | Aturan |
|---|---|---|
| `id_pengguna` | TEXT | PK, UUID dibuat API |
| `username` | TEXT | Wajib, unik tanpa membedakan huruf besar/kecil |
| `password_hash` | TEXT | Hash `scrypt` dengan salt acak; password asli tidak disimpan |
| `nama_lengkap` | TEXT | Wajib |
| `email` | TEXT | Opsional untuk akun lama; unik tanpa membedakan huruf besar/kecil bila diisi |
| `role` | TEXT | Role utama/kompatibilitas lama; assignment aktif disimpan pada `pengguna_role` |
| `is_aktif` | INTEGER | 1 aktif atau 0 nonaktif; default 1 |
| `initial_setup_required` | INTEGER | 1 jika akun Admin seed wajib menyelesaikan setup pertama; selain itu 0 |
| `token_version` | INTEGER | Versi sesi JWT untuk pencabutan token saat logout; default 0 |
| `dibuat_pada` | TEXT | Waktu pembuatan otomatis dari SQLite |

## Role Pengguna

Role tersedia pada tabel `role` (`ADMIN`, `SPG`, `KASIR`). Relasi banyak-ke-banyak disimpan pada `pengguna_role` dengan primary key gabungan (`id_pengguna`, `id_role`). Migrasi mengisi relasi dari kolom `pengguna.role` lama sehingga akun yang sudah ada tetap memiliki akses awalnya. Satu akun dapat memiliki satu atau lebih role; sesi JWT memilih satu role aktif sesuai aplikasi yang digunakan.

## Token Reset Kata Sandi

Tabel `auth_password_resets` menyimpan satu permintaan reset aktif per akun.

| Atribut | Tipe | Aturan |
|---|---|---|
| `id_pengguna` | TEXT | PK sekaligus FK ke Pengguna; satu token aktif per akun |
| `token_hash` | TEXT | SHA-256 dari token acak; token mentah tidak disimpan |
| `expires_at` | INTEGER | Unix timestamp batas kedaluwarsa (30 menit sejak dibuat) |

Token hanya dapat digunakan sekali. Setelah reset berhasil, baris token dihapus dan `token_version` akun dinaikkan untuk mencabut sesi lama. Pada development, tautan reset lokal dikembalikan oleh API tanpa pengiriman email. Pada production, email dikirim melalui Gmail; kredensial berasal dari `GMAIL_APP_PASSWORD` dan alamat pengirim menggunakan email akun ADMIN paling awal yang memiliki email pemulihan. Database lama mungkin masih memiliki tabel `email_service_config`; tabel tersebut tidak lagi digunakan atau dimigrasikan oleh aplikasi, dan tidak dihapus otomatis.

## Riwayat Stok

| Atribut | Tipe | Aturan |
|---|---|---|
| `id_riwayat` | TEXT | PK, ID unik dibuat API |
| `id_produk` | TEXT | FK ke Produk |
| `id_pengguna` | TEXT | Pengguna yang mencatat perubahan, opsional |
| `jenis` | TEXT | Penyebab perubahan, seperti `PENYESUAIAN`, `PENJUALAN`, atau `PEMBATALAN` |
| `qty_perubahan` | INTEGER | Selisih stok, bisa positif atau negatif |
| `stok_sebelum` | INTEGER | Jumlah sebelum transaksi |
| `stok_sesudah` | INTEGER | Jumlah sesudah transaksi |
| `keterangan` | TEXT | Catatan opsional |
| `waktu` | TEXT | Waktu perubahan |

## Relasi
- Pelanggan 1 — 0..N Draft dan Penjualan (pelanggan opsional).
- Penjualan 1 — 1..N Penjualan Detail.
- Draft 1 — 0..N Draft Detail dan maksimal 1 Penjualan.
- Produk 1 — 0..N Penjualan Detail.
- Penghapusan pengguna/produk/penjualan yang direferensikan ditolak (`ON DELETE RESTRICT`); penghapusan pelanggan pada draft/penjualan mengosongkan referensi (`ON DELETE SET NULL`).

## Indeks
- `idx_pengguna_role` pada `pengguna(role)` untuk kompatibilitas role lama.
- `idx_pengguna_role_user` pada `pengguna_role(id_pengguna)`.
- `idx_notifications_user_created` pada penerima dan waktu notifikasi.
- `idx_notifications_user_unread` pada penerima, status baca, dan waktu notifikasi.
- `idx_pengguna_email_unique` pada email nonkosong, tanpa membedakan huruf besar/kecil.
- `idx_riwayat_produk_waktu` pada produk dan waktu riwayat stok.
- `idx_penjualan_pelanggan` pada `penjualan(id_pelanggan)`.
- `idx_penjualan_tanggal` pada `penjualan(tanggal_penjualan)`.
- `idx_penjualan_kasir` pada `penjualan(id_kasir)`.
- `idx_detail_penjualan` pada `penjualan_detail(id_penjualan)`.
- `idx_detail_produk` pada `penjualan_detail(id_produk)`.
- `idx_pesanan_status_dibuat` pada status/waktu draft.
- `idx_pesanan_spg_status` pada SPG/status draft.

## Aturan integritas yang perlu diuji
1. Database menolak SKU/nomor penjualan duplikat, nilai harga/stok/nominal negatif, qty tidak positif, dan subtotal yang tidak sesuai.
2. Database menolak relasi yang menunjuk ke parent yang tidak ada serta penghapusan parent yang masih direferensikan.
3. API tetap bertanggung jawab membuat operasi penjualan, detail, total, dan perubahan stok secara atomik.
4. API bertanggung jawab atas aturan bisnis seperti pemulihan stok satu kali saat pembatalan, menonaktifkan produk yang memiliki riwayat, serta validasi payload.

## Alur draft pesanan dari SPG ke kasir

`pesanan_sementara` menyimpan pelanggan opsional, SPG pemilik, kasir yang mengklaim, catatan, status, alasan pembatalan, dan waktu pembuatan/perubahan. Status yang diperbolehkan: `DRAFT`, `MENUNGGU_KASIR`, `DIPROSES_KASIR`, `DIKONVERSI`, dan `DIBATALKAN`.

`pesanan_sementara_detail` menyimpan produk, jumlah, dan harga saat draft dibuat/produk ditambahkan. Draft tidak menahan atau mengurangi stok. Kasir menggunakan harga produk terkini saat checkout dan memvalidasi ketersediaan ulang.

`penjualan.id_pelanggan` nullable untuk transaksi tanpa pelanggan; `id_kasir` menyimpan kasir checkout; `id_pesanan_sementara` unik dan nullable menghubungkan penjualan dengan draft asal. Keunikan relasi ini mencegah draft dikonversi lebih dari satu kali.

`riwayat_stok` mencatat stok sebelum/sesudah, perubahan, jenis, produk, transaksi, pengguna, dan waktu. Pembuatan penjualan, detail, pengurangan stok, riwayat stok, dan perubahan status draft harus berhasil atau dibatalkan bersama-sama di dalam satu transaksi database.


## Notifikasi Admin

Tabel `notifications` menyimpan notifikasi aktivitas untuk akun yang memiliki role ADMIN. Pembuatan notifikasi dipicu oleh aktivitas autentikasi, pengguna, pesanan, penjualan, produk, persediaan, pelanggan, dan sistem.

| Atribut | Tipe | Aturan |
|---|---|---|
| `id_notifikasi` | TEXT | PK, UUID |
| `id_pengguna` | TEXT | FK ke Pengguna penerima; dihapus bersama akun |
| `category` | TEXT | auth, users, orders, sales, products, stock, customers, atau system |
| `type` | TEXT | Kode jenis peristiwa |
| `title` | TEXT | Judul notifikasi |
| `message` | TEXT | Ringkasan aktivitas |
| `entity_type` | TEXT | Jenis entitas terkait, opsional |
| `entity_id` | TEXT | ID entitas terkait, opsional |
| `actor_id` | TEXT | FK ke Pengguna pelaku; menjadi NULL jika akun pelaku dihapus |
| `is_read` | INTEGER | 0 belum dibaca, 1 sudah dibaca |
| `created_at` | TEXT | Waktu pembuatan, default waktu SQLite |

Tabel `notification_preferences` menyimpan preferensi per kategori untuk setiap Admin.

| Atribut | Tipe | Aturan |
|---|---|---|
| `id_pengguna` | TEXT | FK ke Pengguna |
| `category` | TEXT | Kategori notifikasi yang diatur |
| `enabled` | INTEGER | 1 aktif, 0 nonaktif |
| Primary key | — | Gabungan `id_pengguna` dan `category` |

Notifikasi yang tersimpan merupakan notifikasi dalam aplikasi Web Admin, bukan push notification ke perangkat Mobile. Endpoint notifikasi saat ini dibatasi untuk role ADMIN.
