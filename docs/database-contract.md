# Kontrak Database — BeYou Prestige Apparel

> **Status:** Bagian awal mendokumentasikan empat tabel SQLite yang tersedia pada `main`. Bagian setelah pemisah adalah rancangan perluasan Auth dan Draft Order yang belum diimplementasikan. Jangan menganggap tabel usulan sudah ada di database.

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

## Rancangan perluasan schema — Authentication & Draft Order

> **Status: PROPOSED / BELUM ADA PADA MAIN.** Bagian ini menjelaskan target penambahan tabel. Ini bukan schema yang sudah aktif. Implementasi wajib menggunakan migration/DDL yang aman dan tidak boleh menghapus atau mereset data empat tabel existing.

## 1. Tabel pengguna (`users`) — usulan

| Kolom | Tipe | Aturan target |
|---|---|---|
| `id_user` | TEXT | PK, UUID dibuat backend |
| `username` | TEXT | NOT NULL, UNIQUE |
| `nama_lengkap` | TEXT | NOT NULL |
| `email` | TEXT | Opsional; UNIQUE jika digunakan |
| `password_hash` | TEXT | NOT NULL; hasil password hashing adaptif, bukan plaintext |
| `role` | TEXT | NOT NULL; dibatasi `ADMIN`, `SPG`, `KASIR` |
| `is_aktif` | INTEGER | NOT NULL; 1 aktif, 0 nonaktif; default 1 |
| `created_at` | TEXT | NOT NULL; ISO 8601 |
| `updated_at` | TEXT | NOT NULL; ISO 8601 |
| `password_changed_at` | TEXT | Opsional; ISO 8601 |

Aturan:
- Username harus unik setelah normalisasi yang konsisten.
- Role harus divalidasi backend dan dibatasi melalui CHECK constraint.
- `password_hash` hanya dibuat backend; tidak pernah diterima/dikirim sebagai field client biasa.
- Jangan menyimpan password plaintext.
- Jangan membuat akun ADMIN default dengan password statis pada source code.
- Akun pertama diprovisikan melalui proses setup backend yang terkontrol.

Contoh constraint role:

~~~sql
CHECK (role IN ('ADMIN', 'SPG', 'KASIR'))
~~~

## 2. Tabel sesi autentikasi (`auth_sessions`) — usulan

| Kolom | Tipe | Aturan target |
|---|---|---|
| `id_session` | TEXT | PK; dapat dipakai sebagai klaim `jti` pada JWT |
| `id_user` | TEXT | NOT NULL, FK ke `users(id_user)` |
| `client_type` | TEXT | NOT NULL; `WEB`, `MOBILE`, atau `DESKTOP` |
| `issued_at` | TEXT | NOT NULL; ISO 8601 |
| `expires_at` | TEXT | NOT NULL; ISO 8601 |
| `revoked_at` | TEXT | Nullable; waktu session dicabut |
| `last_seen_at` | TEXT | Nullable; waktu aktivitas terakhir jika diperlukan |

Relasi:
- Users 1 — 0..N Auth Sessions.
- Sesi aktif berarti belum melewati `expires_at` dan `revoked_at IS NULL`.
- Logout mencabut sesi saat ini.
- Penonaktifan user mencabut semua sesi aktif milik user tersebut.

Jika tim memilih desain berbeda (misalnya opaque session token atau refresh token), kolom dan indeks harus diperbarui sesuai keputusan final.

## 3. Tabel header draft (`pesanan_draft`) — usulan

| Kolom | Tipe | Aturan target |
|---|---|---|
| `id_draft` | TEXT | PK; UUID dibuat backend |
| `no_draft` | TEXT | NOT NULL, UNIQUE; format nomor ditetapkan backend |
| `id_spg` | TEXT | NOT NULL, FK ke `users(id_user)` |
| `id_pelanggan` | TEXT | Nullable, FK ke `pelanggan(id_pelanggan)` jika pelanggan belum dipilih |
| `id_kasir` | TEXT | Nullable, FK ke `users(id_user)`; Kasir yang mengklaim |
| `status` | TEXT | NOT NULL; salah satu status draft yang disepakati |
| `catatan` | TEXT | Nullable |
| `created_at` | TEXT | NOT NULL; ISO 8601 |
| `updated_at` | TEXT | NOT NULL; ISO 8601 |
| `submitted_at` | TEXT | Nullable |
| `claimed_at` | TEXT | Nullable |
| `converted_at` | TEXT | Nullable |
| `cancelled_at` | TEXT | Nullable |
| `id_penjualan` | TEXT | Nullable, FK ke `penjualan(id_penjualan)`; UNIQUE jika draft sudah dikonversi |

Status draft yang diusulkan:
- `DRAFT`
- `MENUNGGU_KASIR`
- `DIPROSES_KASIR`
- `DIKONVERSI`
- `DIBATALKAN`

Status final, transisi, dan penamaan kolom waktu harus dikonfirmasi sebelum DDL dibuat.

Aturan:
- `id_spg` diambil dari identitas authenticated user, bukan dipercaya dari request body.
- `id_kasir` diisi saat Kasir berhasil mengklaim draft.
- `id_penjualan` tetap NULL sampai checkout berhasil.
- Constraint UNIQUE pada `id_penjualan` (dengan NULL diperbolehkan sesuai SQLite) membantu mencegah satu transaksi resmi dihubungkan ke lebih dari satu draft; backend tetap harus menjamin satu draft hanya dikonversi sekali melalui transaksi database.

## 4. Tabel detail draft (`pesanan_draft_detail`) — usulan

| Kolom | Tipe | Aturan target |
|---|---|---|
| `id_detail_draft` | TEXT | PK; UUID dibuat backend |
| `id_draft` | TEXT | NOT NULL, FK ke `pesanan_draft(id_draft)` |
| `id_produk` | TEXT | NOT NULL, FK ke `produk(id_produk)` |
| `sku_snapshot` | TEXT | Snapshot SKU saat draft dibuat, jika diperlukan |
| `nama_produk_snapshot` | TEXT | Snapshot nama produk untuk tampilan draft, jika diperlukan |
| `harga_draft` | INTEGER | NOT NULL, >= 0; snapshot harga saat draft dibuat |
| `qty` | INTEGER | NOT NULL, > 0 |
| `created_at` | TEXT | NOT NULL; ISO 8601 |
| `updated_at` | TEXT | NOT NULL; ISO 8601 |

Aturan:
- Satu draft tidak boleh memiliki baris ganda untuk produk yang sama; backend dapat menggabungkan kuantitas atau menerapkan UNIQUE pada kombinasi `id_draft` dan `id_produk`.
- `harga_draft` hanya menjadi pembanding. Harga final tetap dibaca ulang dari `produk.harga_jual` saat checkout.
- FK produk menggunakan RESTRICT agar referensi draft tidak menghilang tanpa penanganan; kebijakan penghapusan/arsip produk harus mempertimbangkan draft aktif.

## 5. Relasi target

- Users 1 — 0..N Auth Sessions.
- Users (SPG) 1 — 0..N Draft.
- Users (KASIR) 1 — 0..N Draft yang diklaim.
- Pelanggan 1 — 0..N Draft (opsional sampai pelanggan dipilih).
- Draft 1 — 1..N Draft Detail.
- Produk 1 — 0..N Draft Detail.
- Draft 0..1 — 0..1 Penjualan resmi melalui `id_penjualan`.

## 6. Indeks yang disarankan

- UNIQUE index pada `users(username)`.
- Index pada `auth_sessions(id_user, expires_at)`.
- Index pada `pesanan_draft(id_spg, status, created_at)`.
- Index pada `pesanan_draft(status, submitted_at)` untuk antrean Kasir.
- Index pada `pesanan_draft(id_kasir, status)`.
- Index pada `pesanan_draft_detail(id_draft)`.
- UNIQUE pada kombinasi `pesanan_draft_detail(id_draft, id_produk)` jika kebijakan satu baris per produk dipilih.

## 7. Aturan transaksi checkout

Checkout draft harus dijalankan dalam transaksi SQLite:
1. Pastikan draft berada pada status yang dapat di-checkout dan diklaim oleh Kasir yang mengirim request.
2. Ambil ulang produk dan harga terkini.
3. Pastikan semua produk aktif dan stok cukup.
4. Jika ada perubahan harga dibanding snapshot draft, jangan lanjutkan secara otomatis; minta persetujuan pelanggan melalui alur Kasir.
5. Setelah persetujuan, buat row `penjualan` dan `penjualan_detail` dengan harga final dari database.
6. Kurangi stok dengan validasi stok atomik.
7. Ubah draft menjadi `DIKONVERSI` dan tautkan ke `id_penjualan`.
8. Commit seluruh perubahan sekaligus.
9. Jika satu tahap gagal, rollback header, detail, perubahan stok, dan perubahan status draft.

Draft tidak membuat reservation atau pengurangan stok. Pengurangan stok hanya terjadi ketika checkout resmi berhasil.

## 8. Migrasi dan kompatibilitas

- Empat tabel existing (`produk`, `pelanggan`, `penjualan`, `penjualan_detail`) harus dipertahankan.
- Jangan menghapus database lokal atau menjalankan reset schema untuk menambahkan Auth/Draft.
- Tambahkan tabel baru dan index melalui migration yang dapat dijalankan aman berulang atau memiliki pencatatan versi migration.
- Periksa foreign key dan indeks setelah migration.
- Update `init.sql`/mekanisme migration dan kontrak API pada satu perubahan yang terkoordinasi.
- Migration harus diuji terhadap database baru dan database existing yang sudah memiliki produk/pelanggan/penjualan.
- Rancangan di bagian ini belum boleh dianggap DDL final sebelum review tim.

## 9. Hal yang menunggu persetujuan

| Topik | Status |
|---|---|
| Identifier login username/email | Belum final |
| Password hashing dan parameter | Menunggu PIC backend |
| Masa berlaku session/token | Belum final |
| Strategi token Web/Mobile/Desktop | Belum final |
| Status dan transisi Draft Order | Belum final |
| Pelanggan wajib dipilih saat draft dibuat atau boleh menyusul | Belum final |
| Snapshot data produk yang disimpan pada detail draft | Perlu ditetapkan |
| Kebijakan expiry dan pembatalan draft | Belum final |
| Hak ADMIN pada pembatalan penjualan | Belum final |
| Kebijakan data pelanggan yang dibuat SPG | Belum final |
