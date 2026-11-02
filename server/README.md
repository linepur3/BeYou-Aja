# Centralized REST API

API direncanakan menggunakan Node.js dan Express dengan SQLite sebagai database bersama.

## Struktur yang dituju
```text
server/
├── src/
│   ├── routes/
│   ├── controllers/
│   ├── models/
│   ├── middleware/
│   ├── config/
│   └── app.js
├── database/
│   └── init.sql
├── tests/
├── .env.example
└── package.json
```

Ini adalah rancangan awal, bukan implementasi jadi. Sesuaikan dengan template dosen setelah memeriksa ketentuan tugas.

## Pembagian endpoint
- Role A — Produk: `/api/produk`
- Role B — Pelanggan: `/api/pelanggan`
- Role C — Penjualan dan Penjualan Detail: `/api/penjualan`

Format respons yang direncanakan: `{ "success": boolean, "message": string, "data": ... }`.

Query dan aturan transaksi database harus dikoordinasikan bersama; Role C bertanggung jawab atas schema SQL sesuai pembagian tugas.
