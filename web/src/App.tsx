import { useMemo, useState, type FormEvent } from "react";

type Product = {
  id_produk: string;
  sku: string;
  nama_produk: string;
  kategori: string;
  warna: string;
  ukuran: string;
  harga_jual: number;
  stok: number;
  is_aktif: boolean;
};

type ProductForm = Omit<Product, "id_produk" | "is_aktif"> & { is_aktif: boolean };

const initialProducts: Product[] = [
  { id_produk: "PRD-001", sku: "TSH-BLK-M", nama_produk: "Basic T-Shirt", kategori: "Kaos", warna: "Hitam", ukuran: "M", harga_jual: 85000, stok: 24, is_aktif: true },
  { id_produk: "PRD-002", sku: "OVS-WHT-L", nama_produk: "Oversized Essential", kategori: "Kaos", warna: "Putih", ukuran: "L", harga_jual: 129000, stok: 8, is_aktif: true },
  { id_produk: "PRD-003", sku: "CRW-GRY-XL", nama_produk: "Classic Crewneck", kategori: "Sweatshirt", warna: "Abu-abu", ukuran: "XL", harga_jual: 185000, stok: 0, is_aktif: true },
  { id_produk: "PRD-004", sku: "PLO-NVY-M", nama_produk: "Daily Polo", kategori: "Polo", warna: "Navy", ukuran: "M", harga_jual: 115000, stok: 16, is_aktif: true },
  { id_produk: "PRD-005", sku: "TSH-SND-S", nama_produk: "Relaxed Cotton Tee", kategori: "Kaos", warna: "Sand", ukuran: "S", harga_jual: 99000, stok: 12, is_aktif: false },
  { id_produk: "PRD-006", sku: "HOD-OLV-L", nama_produk: "Utility Hoodie", kategori: "Hoodie", warna: "Olive", ukuran: "L", harga_jual: 225000, stok: 5, is_aktif: true },
];

const emptyForm: ProductForm = {
  sku: "", nama_produk: "", kategori: "Kaos", warna: "", ukuran: "",
  harga_jual: 0, stok: 0, is_aktif: true,
};

const formatRupiah = (value: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);

function Icon({ name }: { name: string }) {
  const paths: Record<string, string> = {
    grid: "M3 3h7v7H3z M14 3h7v7h-7z M14 14h7v7h-7z M3 14h7v7H3z",
    box: "M21 8l-9-5-9 5 9 5 9-5z M3 8v8l9 5 9-5V8 M12 13v8",
    users: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M20 8v6 M23 11h-6",
    receipt: "M4 2h16v20l-4-2-4 2-4-2-4 2z M8 7h8 M8 11h8 M8 15h4",
    chart: "M3 3v18h18 M8 15l4-4 4 3 5-7",
    search: "m21 21-4.3-4.3 M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0z",
    bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4",
    plus: "M12 5v14 M5 12h14",
    close: "M18 6 6 18 M6 6l12 12",
    edit: "M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z",
    more: "M12 5h.01 M12 12h.01 M12 19h.01",
    filter: "M4 5h16 M7 12h10 M10 19h4",
    chevron: "m9 18 6-6-6-6",
  };
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name] ?? paths.grid} /></svg>;
}

function App() {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Semua kategori");
  const [stockFilter, setStockFilter] = useState("Semua stok");
  const [statusFilter, setStatusFilter] = useState("Semua status");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductForm>(emptyForm);
  const [notice, setNotice] = useState("");

  const categories = useMemo(() => ["Semua kategori", ...Array.from(new Set(products.map((p) => p.kategori)))], [products]);
  const filteredProducts = useMemo(() => {
    const term = query.trim().toLowerCase();
    return products.filter((p) => {
      const matchesQuery = !term || [p.nama_produk, p.sku, p.kategori, p.warna].some((v) => v.toLowerCase().includes(term));
      const matchesCategory = category === "Semua kategori" || p.kategori === category;
      const matchesStock = stockFilter === "Semua stok" || (stockFilter === "Tersedia" ? p.stok > 0 : p.stok === 0);
      const matchesStatus = statusFilter === "Semua status" || (statusFilter === "Aktif" ? p.is_aktif : !p.is_aktif);
      return matchesQuery && matchesCategory && matchesStock && matchesStatus;
    });
  }, [products, query, category, stockFilter, statusFilter]);

  const activeCount = products.filter((p) => p.is_aktif).length;
  const stockCount = products.reduce((sum, p) => sum + p.stok, 0);
  const lowStockCount = products.filter((p) => p.is_aktif && p.stok > 0 && p.stok <= 8).length;

  function openCreate() {
    setEditingId(null);
    setForm({ ...emptyForm });
    setModalOpen(true);
  }

  function openEdit(product: Product) {
    setEditingId(product.id_produk);
    setForm({ sku: product.sku, nama_produk: product.nama_produk, kategori: product.kategori, warna: product.warna, ukuran: product.ukuran, harga_jual: product.harga_jual, stok: product.stok, is_aktif: product.is_aktif });
    setModalOpen(true);
  }

  function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const sku = form.sku.trim();
    if (products.some((p) => p.sku.toLowerCase() === sku.toLowerCase() && p.id_produk !== editingId)) {
      setNotice("SKU sudah digunakan. Gunakan SKU yang unik.");
      return;
    }
    if (editingId) {
      setProducts((current) => current.map((p) => p.id_produk === editingId ? { ...p, ...form, sku, nama_produk: form.nama_produk.trim() } : p));
      setNotice("Perubahan produk tersimpan pada data demo.");
    } else {
      const newProduct: Product = { ...form, sku, nama_produk: form.nama_produk.trim(), id_produk: `DRAFT-${Date.now()}` };
      setProducts((current) => [newProduct, ...current]);
      setNotice("Produk ditambahkan ke data demo.");
    }
    setModalOpen(false);
  }

  function toggleStatus(product: Product) {
    setProducts((current) => current.map((p) => p.id_produk === product.id_produk ? { ...p, is_aktif: !p.is_aktif } : p));
    setNotice(`Status ${product.nama_produk} diubah pada data demo.`);
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#dashboard" aria-label="BeYou Admin">
          <span className="brand-mark">b.</span>
          <span className="brand-copy"><strong>BeYou</strong><small>PRESTIGE APPAREL</small></span>
        </a>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="nav-list" aria-label="Navigasi utama">
          <a className="nav-item" href="#dashboard" onClick={(e) => { e.preventDefault(); setNotice("Dashboard belum dibuat."); }}><Icon name="grid" /><span>Dashboard</span></a>
          <a className="nav-item active" href="#produk"><Icon name="box" /><span>Produk</span><span className="nav-count">{products.length}</span></a>
          <a className="nav-item" href="#pelanggan" onClick={(e) => { e.preventDefault(); setNotice("Halaman Pelanggan belum dibuat."); }}><Icon name="users" /><span>Pelanggan</span></a>
          <a className="nav-item" href="#penjualan" onClick={(e) => { e.preventDefault(); setNotice("Halaman Penjualan belum dibuat."); }}><Icon name="receipt" /><span>Penjualan</span></a>
          <a className="nav-item" href="#laporan" onClick={(e) => { e.preventDefault(); setNotice("Halaman Laporan belum dibuat."); }}><Icon name="chart" /><span>Laporan</span></a>
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card"><span className="help-dot" /><div><strong>Mode pengembangan</strong><small>Data demo · belum terhubung API</small></div></div>
          <div className="profile-row"><div className="avatar">KF</div><div className="profile-copy"><strong>Admin BeYou</strong><small>Web Administrator</small></div><button className="icon-button" aria-label="Menu profil"><Icon name="more" /></button></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">Workspace <Icon name="chevron" /> <strong>Produk</strong></div>
          <div className="topbar-actions"><span className="env-pill"><span /> DEMO ENVIRONMENT</span><button className="icon-button notification-button" aria-label="Notifikasi"><Icon name="bell" /><i /></button><div className="avatar top-avatar">KF</div></div>
        </header>

        <div className="page-content">
          <div className="page-heading">
            <div><p className="eyebrow">KATALOG & INVENTARIS</p><h1>Produk</h1><p className="page-subtitle">Kelola katalog, harga, dan ketersediaan produk BeYou.</p></div>
            <button className="primary-button" onClick={openCreate}><Icon name="plus" /> Tambah produk</button>
          </div>

          {notice && <div className="notice" role="status"><span>{notice}</span><button onClick={() => setNotice("")} aria-label="Tutup notifikasi"><Icon name="close" /></button></div>}

          <section className="stats-grid" aria-label="Ringkasan produk">
            <article className="stat-card"><div className="stat-top"><span>Total produk</span><span className="stat-icon blue"><Icon name="box" /></span></div><div className="stat-value">{products.length}<span className="stat-unit">SKU</span></div><div className="stat-foot">Seluruh katalog terdaftar</div></article>
            <article className="stat-card"><div className="stat-top"><span>Produk aktif</span><span className="stat-icon green"><Icon name="grid" /></span></div><div className="stat-value">{activeCount}<span className="stat-unit">produk</span></div><div className="stat-foot"><span className="tiny-dot green-dot" /> Ditampilkan untuk penjualan</div></article>
            <article className="stat-card"><div className="stat-top"><span>Total stok</span><span className="stat-icon violet"><Icon name="box" /></span></div><div className="stat-value">{stockCount}<span className="stat-unit">unit</span></div><div className="stat-foot">Akumulasi stok semua SKU</div></article>
            <article className="stat-card"><div className="stat-top"><span>Stok menipis</span><span className="stat-icon amber"><Icon name="chart" /></span></div><div className="stat-value">{lowStockCount}<span className="stat-unit">SKU</span></div><div className="stat-foot">Stok 1–8 unit, produk aktif</div></article>
          </section>

          <section className="catalog-card" id="produk">
            <div className="catalog-header"><div><h2>Daftar produk</h2><p>Kelola informasi produk per SKU.</p></div><span className="result-count">{filteredProducts.length} produk</span></div>
            <div className="toolbar">
              <label className="search-box"><Icon name="search" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari nama produk, SKU, warna..." aria-label="Cari produk" /></label>
              <div className="filter-control"><Icon name="filter" /><select aria-label="Filter kategori" value={category} onChange={(e) => setCategory(e.target.value)}>{categories.map((item) => <option key={item}>{item}</option>)}</select></div>
              <select className="select-control" aria-label="Filter stok" value={stockFilter} onChange={(e) => setStockFilter(e.target.value)}><option>Semua stok</option><option>Tersedia</option><option>Habis</option></select>
              <select className="select-control" aria-label="Filter status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option>Semua status</option><option>Aktif</option><option>Nonaktif</option></select>
            </div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>PRODUK</th><th>SKU</th><th>KATEGORI</th><th>VARIAN</th><th>HARGA JUAL</th><th>STOK</th><th>STATUS</th><th><span className="sr-only">Aksi</span></th></tr></thead>
                <tbody>
                  {filteredProducts.map((product) => <tr key={product.id_produk}>
                    <td><div className="product-cell"><div className={`product-thumb thumb-${product.kategori.toLowerCase().replace(/[^a-z]/g, "")}`}><span>{product.kategori === "Hoodie" ? "HD" : product.kategori === "Sweatshirt" ? "SW" : product.kategori === "Polo" ? "PL" : "TS"}</span></div><div className="product-info"><strong>{product.nama_produk}</strong><small>{product.warna} · Size {product.ukuran}</small></div></div></td>
                    <td><code className="sku">{product.sku}</code></td>
                    <td><span className="category-chip">{product.kategori}</span></td>
                    <td><span className="variant-text">{product.warna} / {product.ukuran}</span></td>
                    <td className="price-cell">{formatRupiah(product.harga_jual)}</td>
                    <td><span className={`stock-value ${product.stok === 0 ? "out" : product.stok <= 8 ? "low" : ""}`}>{product.stok}<small> unit</small></span></td>
                    <td><span className={`status-pill ${product.is_aktif ? "active" : "inactive"}`}><i />{product.is_aktif ? "Aktif" : "Nonaktif"}</span></td>
                    <td><div className="row-actions"><button className="text-action" onClick={() => openEdit(product)} aria-label={`Edit ${product.nama_produk}`} title="Edit produk"><Icon name="edit" /></button><button className="text-action" onClick={() => toggleStatus(product)} aria-label={product.is_aktif ? `Nonaktifkan ${product.nama_produk}` : `Aktifkan ${product.nama_produk}`} title={product.is_aktif ? "Nonaktifkan produk" : "Aktifkan produk"}><Icon name="more" /></button></div></td>
                  </tr>)}
                  {filteredProducts.length === 0 && <tr><td colSpan={8}><div className="empty-state"><strong>Produk tidak ditemukan</strong><span>Coba ubah kata kunci atau filter yang dipilih.</span><button className="secondary-button" onClick={() => { setQuery(""); setCategory("Semua kategori"); setStockFilter("Semua stok"); setStatusFilter("Semua status"); }}>Reset filter</button></div></td></tr>}
                </tbody>
              </table>
            </div>
            <div className="table-footer"><span>Menampilkan <strong>{filteredProducts.length ? 1 : 0}–{filteredProducts.length}</strong> dari <strong>{filteredProducts.length}</strong> hasil filter</span><span className="demo-note"><span /> Data simulasi lokal</span></div>
          </section>
          <footer className="page-footer"><span>© 2026 BeYou Prestige Apparel</span><span>Web Admin <b>·</b> PBAD</span></footer>
        </div>
      </main>

      {modalOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setModalOpen(false); }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-header"><div><p className="eyebrow">{editingId ? "PERBARUI KATALOG" : "KATALOG PRODUK"}</p><h2 id="modal-title">{editingId ? "Edit produk" : "Tambah produk"}</h2><p>Lengkapi detail produk berdasarkan SKU.</p></div><button className="icon-button" onClick={() => setModalOpen(false)} aria-label="Tutup"><Icon name="close" /></button></div>
        <form onSubmit={saveProduct}>
          <div className="form-grid">
            <label className="field full"><span>Nama produk <b>*</b></span><input required value={form.nama_produk} onChange={(e) => setForm({ ...form, nama_produk: e.target.value })} placeholder="Contoh: Basic T-Shirt" /></label>
            <label className="field"><span>SKU <b>*</b></span><input required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} placeholder="Contoh: TSH-BLK-M" /></label>
            <label className="field"><span>Kategori <b>*</b></span><input required value={form.kategori} onChange={(e) => setForm({ ...form, kategori: e.target.value })} placeholder="Contoh: Kaos" /></label>
            <label className="field"><span>Warna <b>*</b></span><input required value={form.warna} onChange={(e) => setForm({ ...form, warna: e.target.value })} placeholder="Contoh: Hitam" /></label>
            <label className="field"><span>Ukuran <b>*</b></span><input required value={form.ukuran} onChange={(e) => setForm({ ...form, ukuran: e.target.value })} placeholder="Contoh: M" /></label>
            <label className="field"><span>Harga jual (Rp) <b>*</b></span><input required type="number" min="0" step="1" value={form.harga_jual} onChange={(e) => setForm({ ...form, harga_jual: Number(e.target.value) })} /></label>
            <label className="field"><span>Stok awal (unit) <b>*</b></span><input required type="number" min="0" step="1" value={form.stok} onChange={(e) => setForm({ ...form, stok: Number(e.target.value) })} /></label>
          </div>
          <div className="form-note"><span className="info-mark">i</span> Form ini masih menyimpan perubahan di state browser. Belum ada data yang dikirim ke server.</div>
          <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setModalOpen(false)}>Batal</button><button type="submit" className="primary-button">{editingId ? "Simpan perubahan" : "Tambah produk"}</button></div>
        </form>
      </section></div>}
    </div>
  );
}

export default App;
