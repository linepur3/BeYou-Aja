# Web Admin — React + TypeScript

Scaffold ini dibuat mandiri dan tidak menggunakan kode hasil ekspor Figma Make.

## Struktur yang dituju
```text
web/
├── public/
├── src/
│   ├── components/
│   ├── pages/
│   ├── services/
│   ├── types/
│   ├── hooks/
│   ├── utils/
│   ├── App.tsx
│   ├── main.tsx
│   └── styles.css
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## Ruang lingkup
- Dashboard dan laporan penjualan per periode.
- CRUD Produk: daftar, pencarian/filter, detail, tambah, ubah, nonaktifkan/hapus sesuai aturan API.
- CRUD Pelanggan.
- Riwayat dan detail penjualan, nota, serta pembatalan transaksi sesuai aturan.

Web memanggil API melalui lapisan service; komponen UI tidak mengakses SQLite. Implementasikan fitur bertahap dan uji terhadap API yang tersedia.
