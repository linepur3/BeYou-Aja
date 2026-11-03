# BeYou Aja — PBAD
[](https://github.com/linepur3/BeYou-Aja---PBAD/tree/cb64b59564a41fbb025dd6fe63b8538a23cdd32c#beyou-aja--pbad)
Sistem Informasi Penjualan Toko BeYou Prestige Apparel.

Repositori ini dimulai sebagai scaffold baru. Kode hasil ekspor Figma Make dari repositori lama tidak disalin ke sini.

## Arsitektur
[](https://github.com/linepur3/BeYou-Aja---PBAD/tree/cb64b59564a41fbb025dd6fe63b8538a23cdd32c#arsitektur)

- Web Admin: React + TypeScript
- Mobile Sales Assistant: React Native + TypeScript
- Desktop Kasir: C# WinForms
- Centralized REST API: Node.js + Express
- Database bersama: SQLite
- Komunikasi client-server: HTTP/JSON
Ketiga client mengakses data melalui REST API; client tidak mengakses SQLite secara langsung.

## Entitas utama
[](https://github.com/linepur3/BeYou-Aja---PBAD/tree/cb64b59564a41fbb025dd6fe63b8538a23cdd32c#entitas-utama)
Produk, Pelanggan, Penjualan, dan Penjualan Detail. Lihat [kontrak data](https://github.com/linepur3/BeYou-Aja---PBAD/blob/cb64b59564a41fbb025dd6fe63b8538a23cdd32c/docs/database-contract.md).

## Pembagian tugas
[](https://github.com/linepur3/BeYou-Aja---PBAD/tree/cb64b59564a41fbb025dd6fe63b8538a23cdd32c#pembagian-tugas)

- Kevin Federline — Role A: endpoint Produk dan Web Client React TypeScript.
- Jeffrey Kosasi — Role B: endpoint Pelanggan dan Mobile Client React Native TypeScript.
- Calvin Louis — Role C: endpoint Penjualan dan Penjualan Detail, schema SQL, serta Desktop Client C# WinForms.

## Status
[](https://github.com/linepur3/BeYou-Aja---PBAD/tree/cb64b59564a41fbb025dd6fe63b8538a23cdd32c#status)

- Scaffold bersih dan dokumentasi awal.
- Tim menyepakati kontrak API dan database.
- Implementasi API, database, dan setiap client.
- Pengujian CRUD dan integrasi lintas platform.
Fitur hanya boleh ditandai selesai setelah diimplementasikan dan diuji oleh tim.
