# Database SQLite

File `init.sql` belum dibuat pada scaffold ini. Berdasarkan pembagian tugas, schema SQL diimplementasikan oleh Role C (Calvin Louis).

Gunakan [kontrak data](../../docs/database-contract.md) sebagai acuan. Sepakati:
- kewajiban `id_pelanggan` dan record pelanggan “Umum”;
- aturan foreign key dan penghapusan data yang sudah digunakan transaksi;
- transaksi atomik saat membuat atau membatalkan penjualan;
- kolom audit seperti `created_at` dan `updated_at`, jika digunakan.

Server menginisialisasi SQLite; semua client mengaksesnya melalui REST API.
