# BeYou Aja — PBAD

Sistem Informasi Penjualan Toko BeYou Prestige Apparel.

Proyek ini mengembangkan sistem penjualan yang menggunakan Web Admin, aplikasi Mobile untuk SPG, dan aplikasi Desktop untuk Kasir. Ketiga aplikasi dirancang menggunakan satu REST API dan satu database SQLite agar data yang digunakan tetap sama.

> **Keterangan status:** dokumen ini membedakan fitur yang sudah tersedia dengan fitur yang masih direncanakan. Pengecekan source code mengacu pada commit `746bb86` tanggal 9 Desember 2026. Perubahan setelah commit tersebut hanya memperbarui dokumentasi, bukan source code aplikasi.

## 1. Gambaran sistem

| Bagian | Teknologi | Pengguna | Kegunaan |
|---|---|---|---|
| Web Admin | React + TypeScript | Admin | Mengelola produk dan pelanggan, melihat transaksi, dashboard, dan laporan |
| Mobile SPG | React Native + TypeScript | SPG | Melihat produk, membantu pelanggan, dan mengirim pesanan sementara kepada Kasir |
| Desktop Kasir | C# Windows Forms | Kasir | Memeriksa pesanan dari SPG, menyelesaikan transaksi, menerima pembayaran, dan mencetak nota |
| Server API | Node.js + Express | Ketiga aplikasi | Mengatur proses, memeriksa data, dan menghubungkan aplikasi dengan database |
| Database | SQLite | Diakses melalui server API | Menyimpan data produk, pelanggan, dan transaksi |

Web, Mobile, dan Desktop tidak mengakses database secara langsung. Semua pertukaran data dilakukan melalui server API.

## 2. Kondisi implementasi saat ini

Pada branch `main` commit `746bb86`, bagian yang sudah tersedia adalah:

| Bagian | Kondisi |
|---|---|
| Web Admin | Sudah tersedia. Modul Produk, Pelanggan, Penjualan, Dashboard, dan Laporan menggunakan API |
| Server API | Sudah tersedia untuk data Produk, Pelanggan, dan Penjualan |
| Database SQLite | Sudah memiliki empat tabel: `produk`, `pelanggan`, `penjualan`, dan `penjualan_detail` |
| Mobile SPG | Belum tersedia sebagai aplikasi pada repository |
| Desktop Kasir | Belum tersedia sebagai aplikasi pada repository |
| Login dan hak akses | Belum diterapkan pada server maupun aplikasi |
| Pesanan sementara dari SPG | Belum tersedia pada database dan API |

Pemeriksaan lokal pada 9 Desember 2026 sebelumnya menunjukkan Web berhasil di-build, health check API berhasil, dan data produk yang dibuat melalui Web tetap tersimpan setelah halaman dimuat ulang. Pemeriksaan tersebut belum membuktikan seluruh skenario transaksi dan seluruh fungsi sudah lulus pengujian.

## 3. Pengguna dan tanggung jawabnya

Sistem direncanakan memiliki tiga jenis pengguna:

| Pengguna | Aplikasi utama | Tanggung jawab |
|---|---|---|
| **Admin** (`ADMIN`) | Web Admin | Mengelola data produk dan pelanggan, memantau transaksi, melihat laporan, serta mengelola akun pengguna |
| **SPG** (`SPG`) | Mobile SPG | Melihat produk, membantu pelanggan memilih barang, memilih pelanggan yang sudah terdaftar atau menambahkan pelanggan baru, membuat pesanan sementara, dan mengirimkannya kepada Kasir |
| **Kasir** (`KASIR`) | Desktop Kasir | Memeriksa pesanan yang dikirim SPG, memastikan harga dan stok, mencatat transaksi resmi, menerima pembayaran, dan mencetak nota |

Nama `ADMIN`, `SPG`, dan `KASIR` adalah kode peran yang akan digunakan sistem. Pengguna tidak memilih perannya sendiri saat login. Akun dibuat dan dikelola oleh Admin.

## 4. Alur penjualan

Bagian ini menjelaskan dua kondisi yang berbeda: cara kerja yang sudah tersedia pada Web saat ini dan alur yang akan digunakan setelah aplikasi Mobile SPG serta Desktop Kasir dikembangkan.

### 4.1 Alur yang sudah berjalan pada Web

1. Petugas membuka menu Penjualan pada Web Admin.
2. Petugas memilih pelanggan dan produk, lalu mengisi jumlah barang, metode pembayaran, status, dan jumlah pembayaran. Keranjang pada form Web hanya tersimpan sementara di tampilan aplikasi; sebelum dikirim, data tersebut belum menjadi pesanan di server.
3. Web mengirim data transaksi ke server API.
4. Server memeriksa pelanggan, produk, stok, dan pembayaran. Harga serta total dihitung berdasarkan data di database.
5. Jika data valid, server menyimpan transaksi beserta rinciannya dan mengurangi stok.
6. Petugas dapat melihat detail transaksi, mengubah status, atau membatalkan transaksi sesuai aturan yang tersedia.

Pada implementasi saat ini, transaksi berstatus **Tertunda maupun Selesai sama-sama mengurangi stok saat transaksi dibuat**. Ketika transaksi dibatalkan melalui API, stok dikembalikan satu kali.

### 4.2 Alur yang disepakati untuk penggunaan Mobile SPG dan Desktop Kasir

1. SPG membantu pelanggan memilih produk dan mencatat pilihan pelanggan melalui aplikasi Mobile.
2. SPG memilih pelanggan yang sudah terdaftar atau menambahkan data pelanggan baru melalui Mobile, lalu membuat **pesanan sementara** beserta produk dan jumlahnya.
3. SPG mengirim pesanan sementara tersebut kepada Kasir.
4. Kasir melihat daftar pesanan yang masuk melalui aplikasi Desktop dan mulai memproses pesanan.
5. Kasir memeriksa kembali produk, harga, dan stok yang tersedia. Jika harga berbeda dari informasi saat pesanan dibuat, Kasir perlu menyampaikan perbedaan tersebut kepada pelanggan. Cara meminta dan mencatat persetujuan pelanggan masih perlu disepakati.
6. Setelah pesanan disetujui, Kasir membuat transaksi resmi dan memproses pembayaran.
7. Server menyimpan transaksi dan rinciannya, kemudian mengurangi stok.
8. Admin dapat memantau transaksi resmi melalui Web Admin.

**Aturan penting untuk alur ini:**
- Pesanan sementara belum dianggap sebagai transaksi penjualan dan belum dihitung sebagai omzet.
- Pesanan sementara tidak mengurangi stok.
- Stok diperiksa kembali ketika Kasir akan menyelesaikan transaksi.
- Satu pesanan sementara hanya boleh menghasilkan satu transaksi resmi.
- Pencatatan transaksi resmi dan pengurangan stok harus berhasil sebagai satu proses. Jika gagal, data tidak boleh tersimpan sebagian.
- Web Admin berfokus pada pengelolaan dan pemantauan. Pembuatan transaksi resmi pada alur Mobile SPG dan Desktop Kasir dilakukan oleh Kasir.

Alur pada bagian 4.2 merupakan tujuan pengembangan berikutnya. Fitur pesanan sementara, aplikasi Mobile SPG, dan aplikasi Desktop Kasir belum tersedia pada source code saat ini.

## 5. Pembagian tugas tim

Pembagian tugas berdasarkan dokumen proyek:

| Anggota | Tanggung jawab |
|---|---|
| **Kevin Federline** | Pengembangan API Produk dan Web Admin berbasis React + TypeScript |
| **Jeffrey Kosasi** | Pengembangan API Pelanggan dan perancangan aplikasi Mobile SPG berbasis React Native + TypeScript |
| **Calvin Louis** | Pengembangan API Penjualan dan Penjualan Detail, perancangan database, serta perancangan aplikasi Desktop Kasir berbasis C# Windows Forms |

Ketiga anggota perlu menyelaraskan nama field, format data, alamat API, dan aturan proses agar seluruh aplikasi menggunakan data yang sama. Pembagian tugas ini menjelaskan penanggung jawab pekerjaan, bukan jenis pengguna aplikasi.

## 6. Struktur data yang tersedia

Database saat ini memiliki empat tabel utama:

| Tabel | Kegunaan |
|---|---|
| `produk` | Menyimpan SKU, nama, kategori, warna, ukuran, harga, stok, dan status produk |
| `pelanggan` | Menyimpan nama, nomor telepon, dan alamat pelanggan |
| `penjualan` | Menyimpan nomor transaksi, pelanggan, tanggal, metode pembayaran, status, total, dan jumlah bayar |
| `penjualan_detail` | Menyimpan produk, jumlah, harga satuan saat transaksi, dan subtotal |

Tabel akun pengguna dan pesanan sementara belum ditambahkan. Penambahannya perlu dilakukan setelah rancangan login dan alur pesanan disepakati serta diselaraskan dengan database yang sudah ada.

## 7. Pengembangan berikutnya

### Tahap 1 — Melengkapi Web Admin dan server API

- [x] API Produk tersedia.
- [x] API Pelanggan tersedia.
- [x] API Penjualan dan Penjualan Detail tersedia.
- [x] Web Admin terhubung dengan API untuk Produk, Pelanggan, dan Penjualan.
- [x] Dashboard dan Laporan menggunakan data transaksi dari aplikasi.
- [ ] Melakukan pengujian ulang seluruh proses pada lingkungan tim dan mencatat hasilnya.

### Tahap 2 — Login dan hak akses pengguna

- [ ] Menambahkan data akun pengguna pada database.
- [ ] Membuat proses login untuk Admin, SPG, dan Kasir.
- [ ] Menambahkan pemeriksaan hak akses pada server API.
- [ ] Menyediakan pengelolaan akun oleh Admin.
- [ ] Menghubungkan login pada Web Admin.
- [ ] Menghubungkan login pada Mobile SPG.
- [ ] Menghubungkan login pada Desktop Kasir.
- [ ] Menguji pengguna yang berhak dan tidak berhak mengakses setiap fungsi.

Ketentuan yang sudah disepakati: tidak ada pendaftaran akun secara bebas. Akun dibuat dan dikelola oleh Admin. Cara membuat akun Admin pertama serta rincian teknis token/sesi masih perlu ditetapkan sebelum implementasi.

### Tahap 3 — Pesanan sementara untuk SPG dan Kasir

- [ ] Menambahkan penyimpanan pesanan sementara tanpa mengubah stok.
- [ ] Menyediakan fungsi SPG untuk membuat, mengubah, dan mengirim pesanan sementara.
- [ ] Menyediakan daftar pesanan masuk untuk Kasir.
- [ ] Menyediakan fungsi Kasir untuk memeriksa dan memproses pesanan.
- [ ] Memeriksa kembali harga dan stok sebelum transaksi resmi dibuat.
- [ ] Mencegah satu pesanan dibuat menjadi lebih dari satu transaksi resmi.

### Tahap 4 — Aplikasi Mobile dan Desktop

- [ ] Mengembangkan Mobile SPG menggunakan React Native + TypeScript.
- [ ] Mengembangkan Desktop Kasir menggunakan C# Windows Forms.
- [ ] Menghubungkan kedua aplikasi ke server API yang sama.
- [ ] Memastikan data pelanggan, produk, pesanan, transaksi, dan stok tetap konsisten antar aplikasi.

### Tahap 5 — Pengujian akhir

- [ ] Menguji login dan hak akses setiap pengguna.
- [ ] Menguji pembuatan dan pengiriman pesanan sementara.
- [ ] Menguji pemrosesan pesanan oleh Kasir.
- [ ] Menguji perubahan harga dan ketersediaan stok.
- [ ] Menguji penyimpanan transaksi dan perubahan stok.
- [ ] Menguji pembatalan transaksi sesuai aturan.
- [ ] Menguji kembali fitur Produk, Pelanggan, Penjualan, Dashboard, dan Laporan.

## 8. Hal yang perlu diputuskan sebelum implementasi

Beberapa rincian belum ditetapkan secara final dan tidak boleh dianggap sudah berjalan:

- Apakah login menggunakan username saja atau dapat menggunakan email.
- Masa berlaku token dan cara mengakhiri sesi login dari server.
- Cara aman menyimpan token pada Web, Mobile, dan Desktop.
- Rincian izin untuk mengubah atau menghapus data pelanggan oleh SPG atau Kasir.
- Nama status dan aturan perubahan status pesanan sementara.
- Apakah perubahan harga memerlukan persetujuan pelanggan dan bagaimana persetujuan tersebut dicatat.
- Kebijakan pembatalan dan batas waktu pesanan sementara.

## 9. Aturan pengembangan repository

- Kerjakan fitur pada branch tersendiri, bukan langsung di `main`.
- Pisahkan perubahan berdasarkan fitur agar mudah diperiksa.
- Pastikan file hasil build, cache, dan file rahasia tidak ikut di-commit.
- Buat Pull Request ke `main` dan periksa perubahannya sebelum digabungkan.
- Perbarui dokumentasi jika alamat API, bentuk data, atau alur proses berubah.
- Tandai fitur selesai hanya setelah implementasi dan pengujiannya benar-benar dilakukan.

## 10. Dokumen teknis

- [Kontrak API](docs/api-contract.md)
- [Kontrak Database](docs/database-contract.md)
- [Kontrak Login dan Hak Akses](docs/authentication-contract.md)

README ini menjelaskan gambaran proyek dan status pengembangannya. Rincian field database dan request/response API dijelaskan pada dokumen teknis masing-masing.
