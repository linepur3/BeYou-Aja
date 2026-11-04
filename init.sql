PRAGMA foreign_keys = ON;

-- 1. Tabel Produk
CREATE TABLE IF NOT EXISTS produk (
    id_produk TEXT PRIMARY KEY,
    sku TEXT NOT NULL UNIQUE,
    nama_produk TEXT NOT NULL,
    kategori TEXT NOT NULL,
    warna TEXT NOT NULL,
    ukuran TEXT NOT NULL,
    gambar_url TEXT,
    harga_jual INTEGER NOT NULL CHECK (harga_jual >= 0),
    stok INTEGER NOT NULL CHECK (stok >= 0),
    is_aktif INTEGER NOT NULL DEFAULT 1
        CHECK (is_aktif IN (0, 1))
);

-- 2. Tabel Pelanggan
CREATE TABLE IF NOT EXISTS pelanggan (
    id_pelanggan TEXT PRIMARY KEY,
    nama_pelanggan TEXT NOT NULL,
    no_telepon TEXT,
    alamat TEXT
);

-- 3. Tabel Penjualan
CREATE TABLE IF NOT EXISTS penjualan (
    id_penjualan TEXT PRIMARY KEY,
    no_penjualan TEXT NOT NULL UNIQUE,
    id_pelanggan TEXT NOT NULL,
    tanggal_penjualan TEXT NOT NULL,
    metode_bayar TEXT NOT NULL
        CHECK (metode_bayar IN ('Tunai', 'QRIS', 'Debit', 'Kredit')),
    status TEXT NOT NULL
        CHECK (status IN ('Tertunda', 'Selesai', 'Dibatalkan')),
    total_penjualan INTEGER NOT NULL
        CHECK (total_penjualan >= 0),
    jumlah_bayar INTEGER NOT NULL
        CHECK (jumlah_bayar >= 0),

    FOREIGN KEY (id_pelanggan)
        REFERENCES pelanggan(id_pelanggan)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
);

-- 4. Tabel Detail Penjualan
CREATE TABLE IF NOT EXISTS penjualan_detail (
    id_detail TEXT PRIMARY KEY,
    id_penjualan TEXT NOT NULL,
    id_produk TEXT NOT NULL,
    qty INTEGER NOT NULL CHECK (qty > 0),
    harga_satuan INTEGER NOT NULL CHECK (harga_satuan >= 0),
    subtotal INTEGER NOT NULL
        CHECK (subtotal = qty * harga_satuan),

    FOREIGN KEY (id_penjualan)
        REFERENCES penjualan(id_penjualan)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    FOREIGN KEY (id_produk)
        REFERENCES produk(id_produk)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
);

-- Indeks untuk membantu pencarian dan join data.
CREATE INDEX IF NOT EXISTS idx_penjualan_pelanggan
    ON penjualan(id_pelanggan);

CREATE INDEX IF NOT EXISTS idx_penjualan_tanggal
    ON penjualan(tanggal_penjualan);

CREATE INDEX IF NOT EXISTS idx_detail_penjualan
    ON penjualan_detail(id_penjualan);

CREATE INDEX IF NOT EXISTS idx_detail_produk
    ON penjualan_detail(id_produk);
