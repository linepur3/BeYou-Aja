# Panduan Login dan Akun Pengguna BeYou

Dokumen ini menjelaskan login awal Admin, pembuatan akun SPG dan Kasir, serta platform yang digunakan setiap role.

## 1. Login pertama sebagai Admin

Saat database masih kosong, server development membuat akun Admin awal:

| Informasi | Nilai |
|---|---|
| Username awal | `admin` |
| Password awal | `admin12345` |
| Role | `ADMIN` |

Langkah login pertama:

1. Pastikan Server API sudah berjalan.
2. Buka Web Admin melalui alamat Vite, biasanya `http://localhost:5173`.
3. Masukkan username `admin` dan password `admin12345`.
4. Karena ini login pertama, sistem belum langsung membuka workspace. Sistem akan menampilkan proses pengaturan akun awal.
5. Isi username Admin yang akan digunakan selanjutnya.
6. Isi email pemulihan yang valid.
7. Buat password baru minimal 8 karakter. Password baru harus berbeda dari password awal.
8. Selesaikan pengaturan. Setelah berhasil, sistem akan melanjutkan login Admin.

Setelah pengaturan selesai, gunakan username dan password baru tersebut untuk login berikutnya. Password awal tidak lagi berlaku.

**Penting:** kredensial awal hanya dibuat otomatis jika tabel pengguna masih kosong. Jika database sudah memiliki akun pengguna, jangan menganggap akun `admin / admin12345` pasti tersedia.

## 2. Membuat akun SPG dan KASIR

Akun SPG dan KASIR dibuat oleh Admin, bukan menggunakan kredensial default Admin.

1. Login ke Web Admin sebagai Admin.
2. Buka menu **Pengguna**.
3. Gunakan fitur tambah/daftar pengguna.
4. Isi nama/username, email, password awal, dan role yang sesuai.
5. Pilih role **SPG** untuk pengguna Mobile SPG atau **KASIR** untuk pengguna Desktop Kasir.
6. Simpan akun dan sampaikan username serta password awal kepada pemilik akun secara aman.

Ketentuan password saat pembuatan akun adalah minimal 8 karakter. Username dan email harus valid dan tidak boleh sudah digunakan akun lain.

## 3. Platform login berdasarkan role

| Role | Platform | Kegunaan |
|---|---|---|
| ADMIN | Web Admin | Mengelola pengguna, produk, pelanggan, persediaan, penjualan, dan laporan |
| SPG | Mobile SPG | Melihat katalog, mengelola pelanggan, dan membuat/mengirim draft pesanan |
| KASIR | Desktop Kasir | Memproses draft pesanan dan checkout |

Gunakan akun dengan role yang sesuai. Akun Admin tidak dimaksudkan sebagai akun login SPG atau Kasir.

## 4. Jika lupa password

- Jika masih bisa login, pengguna dapat mengubah password sendiri melalui pengaturan akun. Sistem meminta password saat ini dan password baru.
- Admin dapat mengatur password baru untuk akun pengguna lain melalui menu Pengguna / Atur akun. Tindakan ini mencabut sesi lama pengguna tersebut.
- Reset password melalui email hanya dapat digunakan jika server sudah dikonfigurasi dengan Gmail App Password dan akun pengguna memiliki email pemulihan yang valid.
- Jika email belum dikonfigurasi, hubungi Admin untuk mengatur ulang password.

## 5. Catatan keamanan

- Jangan menggunakan password awal `admin12345` untuk penggunaan online atau deployment.
- Segera ganti password Admin setelah login pertama.
- Jangan membagikan password atau Gmail App Password melalui repository.
- Gunakan password yang berbeda dan sulit ditebak untuk setiap akun.
- Nonaktifkan akun pengguna yang sudah tidak berhak mengakses sistem.
