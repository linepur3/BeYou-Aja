PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS pengguna (
    id_pengguna TEXT PRIMARY KEY,
    username TEXT NOT NULL COLLATE NOCASE UNIQUE,
    password_hash TEXT NOT NULL,
    nama_lengkap TEXT NOT NULL,
    email TEXT COLLATE NOCASE,
    role TEXT NOT NULL CHECK (role IN ('ADMIN', 'SPG', 'KASIR')),
    is_aktif INTEGER NOT NULL DEFAULT 1 CHECK (is_aktif IN (0, 1)),
    initial_setup_required INTEGER NOT NULL DEFAULT 0 CHECK (initial_setup_required IN (0, 1)),
    token_version INTEGER NOT NULL DEFAULT 0,
    dibuat_pada TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_pengguna_role ON pengguna(role);

CREATE TABLE IF NOT EXISTS role (
    id_role TEXT PRIMARY KEY,
    nama_role TEXT NOT NULL UNIQUE CHECK (nama_role IN ('ADMIN', 'SPG', 'KASIR'))
);

INSERT OR IGNORE INTO role (id_role, nama_role) VALUES
    ('ADMIN', 'ADMIN'), ('SPG', 'SPG'), ('KASIR', 'KASIR');

CREATE TABLE IF NOT EXISTS pengguna_role (
    id_pengguna TEXT NOT NULL,
    id_role TEXT NOT NULL,
    PRIMARY KEY (id_pengguna, id_role),
    FOREIGN KEY (id_pengguna) REFERENCES pengguna(id_pengguna) ON DELETE CASCADE,
    FOREIGN KEY (id_role) REFERENCES role(id_role) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_pengguna_role_user ON pengguna_role(id_pengguna);

CREATE TABLE IF NOT EXISTS auth_password_resets (
    id_pengguna TEXT PRIMARY KEY,
    token_hash TEXT NOT NULL,
    otp_hash TEXT,
    otp_attempts INTEGER NOT NULL DEFAULT 0,
    expires_at INTEGER NOT NULL,
    FOREIGN KEY (id_pengguna) REFERENCES pengguna(id_pengguna) ON DELETE CASCADE
);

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
    is_aktif INTEGER NOT NULL DEFAULT 1 CHECK (is_aktif IN (0, 1))
);

CREATE TABLE IF NOT EXISTS pelanggan (
    id_pelanggan TEXT PRIMARY KEY,
    nama_pelanggan TEXT NOT NULL,
    no_telepon TEXT,
    alamat TEXT
);

CREATE TABLE IF NOT EXISTS pesanan_sementara (
    id_pesanan_sementara TEXT PRIMARY KEY,
    id_pelanggan TEXT,
    id_pengguna_spg TEXT NOT NULL,
    id_kasir TEXT,
    catatan TEXT,
    status TEXT NOT NULL DEFAULT 'DRAFT'
        CHECK (status IN ('DRAFT', 'MENUNGGU_KASIR', 'DIPROSES_KASIR', 'DIKONVERSI', 'DIBATALKAN')),
    alasan_batal TEXT,
    dibuat_pada TEXT NOT NULL DEFAULT (datetime('now')),
    diubah_pada TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (id_pelanggan) REFERENCES pelanggan(id_pelanggan)
        ON UPDATE CASCADE ON DELETE SET NULL,
    FOREIGN KEY (id_pengguna_spg) REFERENCES pengguna(id_pengguna)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (id_kasir) REFERENCES pengguna(id_pengguna)
        ON UPDATE CASCADE ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_pesanan_status_dibuat
    ON pesanan_sementara(status, dibuat_pada DESC);
CREATE INDEX IF NOT EXISTS idx_pesanan_spg_status
    ON pesanan_sementara(id_pengguna_spg, status);

CREATE TABLE IF NOT EXISTS pesanan_sementara_detail (
    id_detail_sementara TEXT PRIMARY KEY,
    id_pesanan_sementara TEXT NOT NULL,
    id_produk TEXT NOT NULL,
    qty INTEGER NOT NULL CHECK (qty > 0),
    harga_satuan_draft INTEGER NOT NULL CHECK (harga_satuan_draft >= 0),
    UNIQUE (id_pesanan_sementara, id_produk),
    FOREIGN KEY (id_pesanan_sementara) REFERENCES pesanan_sementara(id_pesanan_sementara)
        ON UPDATE CASCADE ON DELETE CASCADE,
    FOREIGN KEY (id_produk) REFERENCES produk(id_produk)
        ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_detail_pesanan
    ON pesanan_sementara_detail(id_pesanan_sementara);

CREATE TABLE IF NOT EXISTS penjualan (
    id_penjualan TEXT PRIMARY KEY,
    no_penjualan TEXT NOT NULL UNIQUE,
    id_pelanggan TEXT,
    id_kasir TEXT,
    id_pesanan_sementara TEXT UNIQUE,
    tanggal_penjualan TEXT NOT NULL,
    metode_bayar TEXT NOT NULL CHECK (metode_bayar IN ('Tunai', 'QRIS', 'Debit', 'Kredit')),
    status TEXT NOT NULL CHECK (status IN ('Tertunda', 'Selesai', 'Dibatalkan')),
    total_penjualan INTEGER NOT NULL CHECK (total_penjualan >= 0),
    jumlah_bayar INTEGER NOT NULL CHECK (jumlah_bayar >= 0),
    FOREIGN KEY (id_pelanggan) REFERENCES pelanggan(id_pelanggan)
        ON UPDATE CASCADE ON DELETE SET NULL,
    FOREIGN KEY (id_kasir) REFERENCES pengguna(id_pengguna)
        ON UPDATE CASCADE ON DELETE SET NULL,
    FOREIGN KEY (id_pesanan_sementara) REFERENCES pesanan_sementara(id_pesanan_sementara)
        ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS penjualan_detail (
    id_detail TEXT PRIMARY KEY,
    id_penjualan TEXT NOT NULL,
    id_produk TEXT NOT NULL,
    qty INTEGER NOT NULL CHECK (qty > 0),
    harga_satuan INTEGER NOT NULL CHECK (harga_satuan >= 0),
    subtotal INTEGER NOT NULL CHECK (subtotal = qty * harga_satuan),
    FOREIGN KEY (id_penjualan) REFERENCES penjualan(id_penjualan)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (id_produk) REFERENCES produk(id_produk)
        ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS riwayat_stok (
    id_riwayat TEXT PRIMARY KEY,
    id_produk TEXT NOT NULL,
    id_penjualan TEXT,
    id_pengguna TEXT,
    jenis TEXT NOT NULL CHECK (jenis IN ('PENJUALAN', 'PEMBATALAN', 'PENYESUAIAN')),
    qty_perubahan INTEGER NOT NULL CHECK (qty_perubahan != 0),
    stok_sebelum INTEGER NOT NULL CHECK (stok_sebelum >= 0),
    stok_sesudah INTEGER NOT NULL CHECK (stok_sesudah >= 0),
    keterangan TEXT,
    waktu TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (id_produk) REFERENCES produk(id_produk)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (id_penjualan) REFERENCES penjualan(id_penjualan)
        ON UPDATE CASCADE ON DELETE SET NULL,
    FOREIGN KEY (id_pengguna) REFERENCES pengguna(id_pengguna)
        ON UPDATE CASCADE ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_penjualan_pelanggan ON penjualan(id_pelanggan);
CREATE INDEX IF NOT EXISTS idx_penjualan_tanggal ON penjualan(tanggal_penjualan);
CREATE INDEX IF NOT EXISTS idx_penjualan_kasir ON penjualan(id_kasir);
CREATE INDEX IF NOT EXISTS idx_detail_penjualan ON penjualan_detail(id_penjualan);
CREATE INDEX IF NOT EXISTS idx_detail_produk ON penjualan_detail(id_produk);
CREATE INDEX IF NOT EXISTS idx_riwayat_produk_waktu ON riwayat_stok(id_produk, waktu DESC);


CREATE TABLE IF NOT EXISTS notifications (
    id_notifikasi TEXT PRIMARY KEY,
    id_pengguna TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('auth', 'users', 'orders', 'sales', 'products', 'stock', 'customers', 'system')),
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    entity_type TEXT,
    entity_id TEXT,
    actor_id TEXT,
    is_read INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (id_pengguna) REFERENCES pengguna(id_pengguna) ON DELETE CASCADE,
    FOREIGN KEY (actor_id) REFERENCES pengguna(id_pengguna) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON notifications(id_pengguna, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications(id_pengguna, is_read, created_at DESC);

CREATE TABLE IF NOT EXISTS notification_preferences (
    id_pengguna TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('auth', 'users', 'orders', 'sales', 'products', 'stock', 'customers', 'system')),
    enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
    PRIMARY KEY (id_pengguna, category),
    FOREIGN KEY (id_pengguna) REFERENCES pengguna(id_pengguna) ON DELETE CASCADE
);
