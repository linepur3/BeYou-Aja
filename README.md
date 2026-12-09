# BeYou Aja — PBAD

Sistem Informasi Penjualan Toko BeYou Prestige Apparel.

Repository ini mengembangkan sistem multi-client dengan satu REST API terpusat dan satu database SQLite. Dokumen ini menjadi ringkasan arsitektur, kondisi implementasi, pembagian tanggung jawab, keputusan proses bisnis, dan roadmap tim.

> **Status dokumentasi:** diperbarui berdasarkan kondisi `main` pada commit `746bb86` (9 Desember 2026). Rancangan yang belum tersedia di source code ditandai sebagai **usulan** atau **planned**, bukan fitur yang sudah berjalan.

## 1. Arsitektur sistem

### 1.1 Target arsitektur

| Komponen | Teknologi | Pengguna utama | Tanggung jawab |
|---|---|---|---|
| Web Admin | React + TypeScript | ADMIN | Administrasi master data, pemantauan transaksi resmi, laporan, dan manajemen akun |
| Mobile Sales Assistant | React Native + TypeScript | SPG | Membantu pelanggan, melihat katalog/stok, dan membuat serta mengirim draft pesanan |
| Desktop Kasir | C# Windows Forms | KASIR | Menerima draft, memvalidasi pesanan, membuat transaksi resmi, memproses pembayaran, dan mencetak nota |
| Centralized REST API | Node.js + Express | Ketiga client | Validasi, logika bisnis, autentikasi, otorisasi, dan akses data |
| Database bersama | SQLite | Backend saja | Penyimpanan data bersama |

Ketiga client berkomunikasi dengan REST API melalui HTTP/JSON. Client **tidak boleh** membaca atau menulis file SQLite secara langsung.

### 1.2 Kondisi repository saat ini

Pada `main` commit `746bb86`, struktur implementasi yang tersedia mencakup `web/`, `server/`, dan `docs/`.

| Komponen | Kondisi pada `main` |
|---|---|
| Web Admin | Source React + TypeScript tersedia; modul Produk, Pelanggan, Penjualan, Dashboard, dan Laporan terhubung ke API |
| Backend REST API | Endpoint Produk, Pelanggan, dan Penjualan tersedia |
| SQLite | Empat tabel bisnis tersedia: `produk`, `pelanggan`, `penjualan`, `penjualan_detail` |
| Mobile SPG | Folder/aplikasi belum tersedia pada snapshot `main` |
| Desktop Kasir | Folder/aplikasi belum tersedia pada snapshot `main` |
| Authentication & Authorization | Tabel pengguna, login, JWT/session, dan middleware belum tersedia |
| Draft Order | Tabel dan endpoint draft pesanan belum tersedia |

**Jangan menyamakan target arsitektur dengan status implementasi.** Satu database dan REST API sudah menjadi arsitektur yang ditetapkan, tetapi integrasi lintas tiga client belum dapat dinyatakan selesai sebelum Mobile dan Desktop tersedia serta diuji.

### 1.3 Verifikasi lokal terakhir yang dilaporkan

Pemeriksaan lokal pada 9 Desember 2026 dilaporkan menghasilkan:

- `npm run build` pada Web berhasil tanpa error.
- `GET /api/health` mengembalikan `success: true`, `status: ok`, dan `database: ok`.
- GET Produk, Pelanggan, dan Penjualan mengembalikan `success: true` dengan data kosong pada database lokal saat awal pemeriksaan.
- Satu produk uji berhasil dibuat dan tetap muncul setelah halaman Web di-refresh.

Pemeriksaan tersebut membuktikan build Web, konektivitas dasar API/database, dan persistensi produk pada environment lokal yang diuji. Ini **belum** membuktikan seluruh skenario CRUD, pembayaran, pembatalan, keamanan, atau integrasi lintas platform telah lulus.

Script `test` pada `server/package.json` masih merupakan placeholder. Karena itu, jangan mengklaim bahwa automated API test suite telah tersedia.

## 2. Role pengguna dan tanggung jawab

Role pengguna aplikasi berbeda dari Role A/B/C yang dipakai untuk pembagian tugas developer.

| Role aplikasi | Client utama | Tanggung jawab |
|---|---|---|
| `ADMIN` | Web | Administrasi sistem, pengelolaan master data, pemantauan penjualan resmi, laporan, dan manajemen akun |
| `SPG` | Mobile | Membantu pelanggan, melihat produk/stok, mengelola draft pesanan yang dibuat, dan menyerahkan draft kepada Kasir |
| `KASIR` | Desktop | Memeriksa antrean draft, memvalidasi harga dan stok, melakukan checkout, memproses pembayaran, dan mencetak nota |

Role ditetapkan pada akun oleh pihak berwenang. Pengguna tidak boleh memilih role sendiri melalui form login atau registrasi publik.

## 3. Keputusan proses bisnis — Model A

<badge>Keputusan proses bisnis yang dipilih tim</badge>

**Model A: SPG membantu pelanggan dan membuat draft pesanan; Kasir menerima draft dan menyelesaikan transaksi resmi.**

Alur target:

1. SPG mencari/memilih pelanggan dan produk melalui Mobile.
2. SPG membuat draft pesanan dan dapat memperbarui draft selama belum diserahkan ke Kasir.
3. SPG mengirim draft ke antrean Kasir.
4. Kasir membuka dan mengklaim draft untuk diproses.
5. Kasir memeriksa ulang produk, harga terkini, status aktif produk, dan stok terkini.
6. Jika harga berubah sejak draft dibuat, perubahan harus ditampilkan dan dikonfirmasi kepada pelanggan sebelum checkout.
7. Setelah validasi dan persetujuan, Kasir membuat transaksi resmi dan memproses pembayaran.
8. Backend menyimpan transaksi beserta detail serta mengurangi stok secara atomik.
9. Web Admin memantau transaksi resmi dan laporan.

Aturan utama Model A:

- Draft bukan transaksi penjualan resmi, bukan omzet, dan tidak masuk laporan penjualan.
- Draft tidak mengurangi atau mereservasi stok.
- Satu draft hanya boleh dikonversi menjadi maksimal satu transaksi resmi.
- Checkout/konversi hanya dilakukan oleh KASIR melalui backend.
- Validasi stok dan harga dilakukan kembali pada saat checkout; data draft bukan jaminan harga atau stok.
- Web Admin berfungsi untuk administrasi dan pemantauan, bukan sebagai client checkout utama.

**Batas implementasi saat ini:** aturan Model A adalah keputusan target, belum menjadi fitur pada source code `main`. Saat ini `POST /api/penjualan` masih membuat penjualan resmi secara langsung dan mengurangi stok ketika request berhasil. Endpoint tersebut belum dilindungi autentikasi/role. Perilaku saat ini harus diubah dan diuji pada tahap implementasi Auth serta Draft Order.

## 4. Matriks hak akses awal

Matriks berikut adalah **target awal berdasarkan Model A**. Detail izin per endpoint harus disetujui tim sebelum middleware backend dibuat.

| Fitur | ADMIN — Web | SPG — Mobile | KASIR — Desktop |
|---|:---:|:---:|:---:|
| Melihat katalog produk dan stok | Ya | Ya | Ya |
| Menambah/mengubah/menonaktifkan produk | Ya | Tidak | Tidak |
| Melihat data pelanggan | Ya | Ya | Ya |
| Membuat/memperbarui pelanggan | Ya | Ya* | Perlu keputusan |
| Menghapus pelanggan | Ya** | Tidak | Tidak |
| Membuat dan mengubah draft milik sendiri | Tidak | Ya | Tidak |
| Mengirim draft ke antrean Kasir | Tidak | Ya | Tidak |
| Melihat antrean draft yang diserahkan | Memantau sesuai kebijakan | Draft sendiri | Ya |
| Mengklaim/memproses draft | Tidak | Tidak | Ya |
| Membuat transaksi resmi dari draft | Tidak | Tidak | Ya |
| Memproses pembayaran dan mencetak nota | Tidak | Tidak | Ya |
| Melihat seluruh riwayat transaksi resmi | Ya | Tidak / terbatas | Sesuai cakupan kasir |
| Melihat laporan seluruh penjualan | Ya | Tidak | Perlu keputusan |
| Manajemen akun pengguna | Ya | Tidak | Tidak |

* SPG dapat membuat/memperbarui pelanggan sesuai ruang lingkup operasional; batas field dan kepemilikan data perlu disepakati.
  
** Penghapusan pelanggan tetap tunduk pada foreign key dan riwayat penjualan yang sudah ada. Pelanggan dengan riwayat transaksi tidak boleh dihapus menggunakan perilaku API saat ini.

Authorization harus ditegakkan pada REST API. Menyembunyikan menu atau tombol di client bukan pengganti pemeriksaan role pada backend.

## 5. Pembagian tugas tim

Pembagian berikut mempertahankan tanggung jawab yang tercatat pada README sebelumnya.

| Anggota | Role developer | Tanggung jawab utama | Area source |
|---|---|---|---|
| Kevin Federline | Role A — Project Manager + Web | Koordinasi proyek dan kontrak integrasi; Web Admin; API Produk; dokumentasi dan integrasi Web | `web/`, `docs/`, `README.md`, modul Produk backend jika diperlukan |
| Jeffrey Kosasi | Role B — Mobile | Aplikasi Mobile; API Pelanggan; integrasi Mobile dan fitur pelanggan | `mobile/`, `server/src/routes/customerRoutes.js`, controller/model pelanggan |
| Calvin Louis | Role C — Backend + Desktop | API Penjualan; schema/database; Authentication & Authorization backend; aplikasi Desktop; integrasi Desktop | `server/`, `desktop/` |

Folder `mobile/` dan `desktop/` belum tersedia pada snapshot `main` yang menjadi dasar dokumen ini. Pembangunan kedua client harus mengikuti stack yang telah ditetapkan.

Perubahan area kerja atau pembagian tanggung jawab harus dibicarakan dan dicatat bersama. Kevin sebagai koordinator mengatur integrasi, tetapi setiap anggota tetap bertanggung jawab atas perubahan source code yang dikerjakannya sendiri.

## 6. Roadmap pengembangan

### Phase 1 — Existing System

| Item | Status |
|---|---|
| Struktur awal Web dan Backend | Implemented |
| Kontrak API Produk, Pelanggan, Penjualan | Tersedia; perlu diperbarui untuk target Auth dan Draft |
| API Produk | Implemented |
| API Pelanggan | Implemented |
| API Penjualan dan Detail | Implemented; perilaku saat ini belum menerapkan Model A |
| Integrasi Web Produk | Implemented |
| Integrasi Web Pelanggan | Implemented |
| Integrasi Web Penjualan | Implemented; layar Web masih memiliki kemampuan membuat transaksi langsung |
| Build Web | Lulus pada pemeriksaan lokal 9 Desember 2026 |
| Pemeriksaan health check dan GET koleksi | Lulus pada pemeriksaan lokal yang dilaporkan |
| Persistensi satu produk uji setelah refresh | Lulus pada pemeriksaan lokal yang dilaporkan |
| Regression test lengkap semua modul | Belum dibuktikan pada pemeriksaan terakhir |

### Phase 2 — Authentication & Authorization

**Tujuan:** menyediakan autentikasi terpusat dan enforcement hak akses ADMIN, SPG, dan KASIR pada REST API serta semua client.

**Backend — Calvin**
- [ ] Menambahkan tabel `users` dan sesi autentikasi.
- [ ] Menetapkan algoritma dan konfigurasi password hashing.
- [ ] Membuat endpoint login, identitas pengguna aktif, dan logout/revocation.
- [ ] Membuat token/session dan validasi masa berlaku.
- [ ] Membuat authentication middleware.
- [ ] Membuat role authorization middleware.
- [ ] Melindungi endpoint bisnis sesuai matriks yang disetujui.
- [ ] Membuat endpoint manajemen akun ADMIN.
- [ ] Menyiapkan bootstrap akun ADMIN pertama tanpa kredensial hardcoded.
- [ ] Menguji autentikasi dan otorisasi langsung pada API.

**Web — Kevin**
- [ ] Membuat halaman Login ADMIN.
- [ ] Menentukan penyimpanan session/token Web sesuai keputusan keamanan.
- [ ] Membuat auth state dan proteksi halaman.
- [ ] Membatasi Web ke role ADMIN.
- [ ] Membuat Logout.
- [ ] Membuat halaman manajemen akun.
- [ ] Menguji role guard dan session expired.

**Mobile — Jeffrey**
- [ ] Menyiapkan struktur React Native + TypeScript.
- [ ] Membuat Login SPG.
- [ ] Menyimpan token menggunakan secure storage platform.
- [ ] Membuat protected navigation.
- [ ] Membatasi fitur untuk SPG.
- [ ] Membuat Logout dan penanganan session expired.

**Desktop — Calvin**
- [ ] Menyiapkan struktur C# Windows Forms.
- [ ] Membuat Login KASIR.
- [ ] Menyimpan kredensial/token menggunakan mekanisme penyimpanan Windows yang sesuai.
- [ ] Membuat protected screen/menu.
- [ ] Membatasi fitur untuk KASIR.
- [ ] Membuat Logout dan penanganan session expired.

### Phase 3 — Draft Order dan Model A

- [ ] Finalisasi kontrak Draft Order dan matriks status.
- [ ] Menambahkan tabel `pesanan_draft` dan `pesanan_draft_detail`.
- [ ] Membuat API pembuatan, perubahan, dan pengiriman draft oleh SPG.
- [ ] Membuat API antrean, claim, dan checkout oleh KASIR.
- [ ] Menegakkan kepemilikan draft dan mencegah claim/konversi ganda.
- [ ] Memvalidasi harga dan stok terkini saat checkout.
- [ ] Menjaga proses konversi penjualan dan pengurangan stok tetap atomik.
- [ ] Memastikan draft tidak mengurangi stok dan tidak dihitung sebagai omzet.
- [ ] Menyediakan status draft untuk dipantau SPG, Kasir, dan Admin sesuai hak akses.

### Phase 4 — Integrasi Multi-Client

- [ ] Web Admin membaca data bersama dari API.
- [ ] Mobile SPG membaca katalog dan mengirim draft melalui API.
- [ ] Desktop Kasir menerima dan memproses draft melalui API.
- [ ] Data pelanggan yang dibuat melalui client berizin tampil pada client lain.
- [ ] Transaksi resmi dan perubahan stok tercermin konsisten.
- [ ] Tidak ada client yang mengakses SQLite secara langsung.

### Phase 5 — Pengujian keamanan, integrasi, dan finalisasi

- [ ] Valid/invalid credentials.
- [ ] Request tanpa token, token invalid, expired, atau revoked.
- [ ] Role yang tidak berhak ditolak oleh backend.
- [ ] Logout benar-benar mencabut sesi sesuai kontrak.
- [ ] Tidak ada password plaintext atau secret di repository.
- [ ] Satu draft tidak dapat diklaim/dikonversi dua kali.
- [ ] Harga/stok berubah ditangani benar pada checkout.
- [ ] Pengurangan stok dan penjualan atomik.
- [ ] Regression test Produk, Pelanggan, Penjualan, dan laporan.
- [ ] Dokumentasi dan hasil test diperbarui.

## 7. Prinsip Authentication & Authorization

- Authentication membuktikan identitas pengguna.
- Authorization menentukan aksi/resource yang dapat diakses pengguna.
- Backend menjadi sumber keputusan otorisasi untuk setiap endpoint.
- Tidak ada public registration yang dapat membuat akun ADMIN, SPG, atau KASIR secara bebas.
- Akun dibuat oleh ADMIN setelah ada akun ADMIN pertama yang diprovisikan melalui proses setup backend yang terkontrol.
- Password disimpan sebagai hash adaptif dengan salt, tidak pernah plaintext.
- Secret JWT dan credential bootstrap hanya melalui environment/secret configuration; jangan pernah di-commit.
- Token/session memiliki masa berlaku dan mekanisme revocation yang sesuai dengan kontrak.
- Web, Mobile, dan Desktop mempunyai strategi penyimpanan token yang sesuai platform masing-masing.

## 8. Prinsip Draft Order dan Penjualan Resmi

- Draft pesanan adalah data sementara untuk proses assisted selling.
- Draft bukan record pada tabel `penjualan` dan tidak menambah omzet.
- Draft tidak mengurangi atau memesan stok.
- SPG hanya dapat mengubah draft yang menjadi kewenangannya dan belum masuk tahap pemrosesan Kasir.
- Setelah draft dikirim, Kasir harus mengklaimnya sebelum memproses checkout.
- Backend wajib memvalidasi ulang produk aktif, harga terkini, dan stok terkini.
- Perubahan harga perlu persetujuan pelanggan melalui proses yang ditangani Kasir.
- Checkout mengonversi draft menjadi satu transaksi resmi dan detail penjualan dalam satu proses atomik.
- Penjualan resmi dan pengurangan stok hanya berhasil jika keseluruhan proses checkout berhasil.
- Permintaan duplikat/retry tidak boleh membuat lebih dari satu penjualan untuk draft yang sama.

## 9. Definition of Done

Fitur tidak dinyatakan selesai hanya karena UI sudah dibuat atau endpoint mengembalikan HTTP sukses.

Fitur selesai setelah:
- source code diimplementasikan;
- kontrak request/response diperbarui;
- role dan kepemilikan resource diperiksa di backend;
- skenario sukses dan gagal diuji;
- regression test modul terkait lulus;
- hasil pengujian aktual dicatat;
- tidak ada secret atau credential di repository;
- dokumentasi dan checklist status diperbarui.

## 10. Aturan Git dan dokumentasi

- Jangan mengerjakan fitur langsung di `main`.
- Gunakan branch terpisah per fitur/anggota, misalnya `feat/api-auth`, `feat/web-auth`, `feat/mobile-auth`, `feat/desktop-auth`, dan `feat/draft-orders`.
- Gunakan `git add` pada file yang memang terkait; hindari staging file build/cache atau file environment.
- Buka Pull Request ke `main`, review perubahan, dan jalankan pemeriksaan yang relevan sebelum merge.
- README dan kontrak API/database harus mencerminkan implementasi aktual. Checklist tidak boleh dicentang hanya karena fitur direncanakan.

## 11. Dokumen acuan

- [Kontrak API](docs/api-contract.md)
- [Kontrak Database](docs/database-contract.md)
- [Kontrak Authentication & Authorization](docs/authentication-contract.md)

Dokumen ini adalah roadmap dan ringkasan status. Dokumen kontrak masing-masing menjadi sumber detail teknis untuk implementasi.
