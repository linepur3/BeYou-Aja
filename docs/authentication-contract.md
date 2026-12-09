# Kontrak Login dan Hak Akses — BeYou

> **Status: RANCANGAN, BELUM DIIMPLEMENTASIKAN.** Repository saat ini belum memiliki tabel akun, halaman login, endpoint login, token, maupun pemeriksaan hak akses. Dokumen ini menjelaskan kebutuhan yang telah disepakati dan hal teknis yang masih perlu ditentukan sebelum dibuat.

## 1. Tujuan

Login digunakan untuk memastikan siapa yang sedang menggunakan aplikasi. Hak akses digunakan untuk menentukan fungsi apa yang boleh digunakan oleh pengguna tersebut.

Pemeriksaan login dan hak akses harus dilakukan oleh server API. Menyembunyikan menu pada Web, Mobile, atau Desktop saja tidak cukup, karena request tetap dapat dikirim langsung ke server.

## 2. Jenis pengguna dan aplikasi

| Pengguna | Aplikasi utama | Kegiatan utama |
|---|---|---|
| `ADMIN` | Web Admin | Mengelola produk dan pelanggan, melihat transaksi dan laporan, serta mengelola akun |
| `SPG` | Mobile SPG | Membantu pelanggan, melihat produk, dan membuat serta mengirim pesanan sementara |
| `KASIR` | Desktop Kasir | Memeriksa pesanan SPG, menyelesaikan transaksi resmi, memproses pembayaran, dan mencetak nota |

Peran pengguna ditetapkan pada akun. Pengguna tidak boleh memilih peran sendiri saat login.

## 3. Ketentuan akun

Ketentuan yang sudah disepakati:
- Sistem digunakan oleh staf internal.
- Tidak ada pendaftaran akun secara bebas oleh pengguna.
- Admin membuat dan mengelola akun SPG, Kasir, dan Admin lainnya sesuai kewenangannya.
- Akun yang dinonaktifkan tidak boleh digunakan untuk login.

Akun Admin pertama belum dapat dibuat melalui halaman manajemen akun karena belum ada akun yang bisa masuk. Cara membuat akun Admin pertama harus ditentukan oleh penanggung jawab backend melalui proses setup yang aman. Username dan password awal tidak boleh ditanam langsung di source code atau diunggah ke repository.

## 4. Alur login yang direncanakan

Penggunaan username sebagai nama login merupakan usulan awal. Tim masih perlu memastikan apakah pengguna cukup memakai username atau dapat menggunakan email.

1. Pengguna membuka aplikasi sesuai tugasnya.
2. Pengguna mengisi nama login yang disepakati dan password.
3. Aplikasi mengirim data login ke server API.
4. Server memeriksa akun, password, status akun, dan peran pengguna.
5. Jika benar, server mengirim informasi pengguna dan token login.
6. Aplikasi menggunakan token tersebut ketika meminta data atau menjalankan fungsi yang membutuhkan login.
7. Server memeriksa token dan hak akses sebelum memproses request.
8. Saat logout atau sesi berakhir, aplikasi menghapus status login dan meminta pengguna login kembali sesuai aturan yang ditetapkan.

Password tidak boleh disimpan dalam bentuk teks biasa. Server harus menyimpan hasil proses pengamanan password (password hash).

## 5. Alamat API login yang diusulkan

Alamat berikut adalah rancangan untuk dibahas bersama, belum tersedia pada server.

| Method | Alamat | Kegunaan |
|---|---|---|
| POST | `/api/auth/login` | Memeriksa username dan password |
| GET | `/api/auth/me` | Mengambil informasi pengguna yang sedang login |
| POST | `/api/auth/logout` | Mengakhiri sesi login |

### 5.1 Contoh request login

Contoh bentuk request jika username dipilih sebagai nama login:

~~~json
{
  "username": "nama-pengguna",
  "password": "password"
}
~~~

### 5.2 Contoh response login

Bentuk response yang diusulkan:

~~~json
{
  "success": true,
  "data": {
    "access_token": "<token>",
    "token_type": "Bearer",
    "user": {
      "id_user": "<id-pengguna>",
      "username": "nama-pengguna",
      "nama_lengkap": "Nama Pengguna",
      "role": "ADMIN"
    }
  }
}
~~~

Nama field dan bentuk token masih perlu disesuaikan dengan implementasi backend. Contoh di atas bukan response dari server yang sudah berjalan.

## 6. Hak akses utama

| Kegiatan | Admin | SPG | Kasir |
|---|:---:|:---:|:---:|
| Mengelola produk | Ya | Tidak | Tidak |
| Melihat produk dan informasi stok | Ya | Ya | Ya |
| Melihat dan memilih pelanggan yang sudah terdaftar | Ya | Ya | Ya |\n| Menambahkan pelanggan baru | Ya | Ya | Tidak |\n| Mengubah atau menghapus data pelanggan | Ya | Tidak | Tidak |
| Membuat dan mengirim pesanan sementara | Tidak | Ya | Tidak |
| Melihat pesanan yang dikirim SPG | Memantau | Pesanan yang dibuat sendiri | Ya |
| Memproses pesanan dan membuat transaksi resmi | Tidak | Tidak | Ya |
| Memproses pembayaran dan mencetak nota | Tidak | Tidak | Ya |
| Melihat laporan penjualan | Ya | Tidak | Belum ditetapkan |
| Mengelola akun pengguna | Ya | Tidak | Tidak |

Matriks ini menetapkan bahwa SPG dapat menambahkan pelanggan baru untuk kebutuhan pesanan sementara, tetapi tidak mengubah atau menghapus data pelanggan yang sudah tersimpan. Pengelolaan data pelanggan secara keseluruhan tetap menjadi tanggung jawab Admin. Kasir menggunakan dan memeriksa data pelanggan yang terhubung dengan pesanan.\n\nHak akses untuk operasi lain—misalnya melihat seluruh riwayat transaksi, membatalkan transaksi, dan melihat laporan—harus ditetapkan sebelum diterapkan pada setiap alamat API.

## 7. Pengelolaan akun

Pengelolaan akun dilakukan oleh Admin dari Web Admin. Fungsi yang dibutuhkan:
- melihat daftar akun;
- menambahkan akun baru;
- mengubah informasi akun yang diizinkan;
- mengubah peran jika memiliki kewenangan;
- mengaktifkan atau menonaktifkan akun;
- mengatur ulang password sesuai prosedur yang disepakati.

Alamat API untuk fungsi tersebut belum ditetapkan. Server juga harus memastikan bahwa password tidak pernah dikirim kembali dalam response dan akun yang dinonaktifkan tidak dapat digunakan.

## 8. Token dan sesi login

Token digunakan sebagai bukti bahwa pengguna sudah login. Rencana awal adalah menggunakan token bertanda tangan (misalnya JWT) yang dikirim aplikasi pada request ke server API.

Hal yang belum diputuskan:
- apakah nama login menggunakan username saja atau dapat menggunakan email;
- berapa lama token berlaku;
- apakah server perlu menyimpan catatan sesi agar token dapat langsung dicabut saat logout;
- apakah pengguna harus login kembali saat token kedaluwarsa atau tersedia mekanisme perpanjangan sesi;
- bagaimana token disimpan dengan aman pada Web, Mobile, dan Desktop.

Jangan menetapkan masa berlaku tertentu atau cara penyimpanan token sebelum keputusan ini disepakati. Apabila logout harus langsung membatalkan token di server, mekanisme pencabutan sesi perlu disediakan oleh backend.

## 9. Pengamanan password dan akun

- Password disimpan dalam bentuk hash, bukan teks biasa.
- Proses pembuatan dan pemeriksaan hash dilakukan pada server.
- Password dan token tidak boleh dicatat ke log.
- Secret yang digunakan untuk menandatangani token disimpan di konfigurasi rahasia/environment, bukan di source code.
- Pesan login gagal sebaiknya tidak memberi tahu apakah username terdaftar atau password yang salah.
- Percobaan login perlu dibatasi untuk mengurangi percobaan password berulang.
- Semua request yang membutuhkan login harus diperiksa di server API.

Algoritma pengamanan password, aturan password awal, dan batas percobaan login ditentukan oleh penanggung jawab backend sebelum fitur dibuat.

## 10. Kriteria login dan hak akses dinyatakan selesai

- [ ] Admin, SPG, dan Kasir dapat login pada aplikasi masing-masing.
- [ ] Username/password yang salah ditolak.
- [ ] Akun yang dinonaktifkan tidak dapat login.
- [ ] Request tanpa token atau token tidak valid ditolak server.
- [ ] Pengguna tidak dapat menjalankan fungsi di luar hak aksesnya.
- [ ] Hak akses diperiksa oleh server, bukan hanya oleh tampilan aplikasi.
- [ ] Logout dan token kedaluwarsa ditangani dengan benar.
- [ ] Admin dapat membuat dan mengelola akun.
- [ ] Password tidak disimpan atau dicatat sebagai teks biasa.
- [ ] Proses login diuji pada Web, Mobile, dan Desktop.

## 11. Pembagian pengerjaan

| Penanggung jawab | Bagian pengerjaan |
|---|---|
| Calvin Louis | Login, penyimpanan akun, pemeriksaan token, dan pemeriksaan hak akses pada server API |
| Kevin Federline | Halaman login, pengelolaan status login, pembatasan halaman Admin, dan pengelolaan akun pada Web Admin |
| Jeffrey Kosasi | Halaman login, penyimpanan token, dan pembatasan halaman sesuai tugas SPG pada Mobile |

Pembagian ini mengikuti tanggung jawab aplikasi masing-masing. Bentuk akhir endpoint, data akun, dan aturan token perlu disepakati sebelum tiap aplikasi mulai diintegrasikan.
