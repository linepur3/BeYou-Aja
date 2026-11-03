type ProductSummary = {
  id: string;
  sku: string;
  nama_produk: string;
  kategori: string;
  warna: string;
  ukuran: string;
  harga_jual: number;
  stok: number;
  is_aktif: boolean;
};

type Props = {
  onOpenProducts: () => void;
  products: ProductSummary[];
  loadingProducts: boolean;
};

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    chart: <><path d="M3 3v18h18" /><path d="m7 14 4-4 4 3 5-7" /></>,
    box: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="M3 8v8l9 5 9-5V8M12 13v8" /></>,
    receipt: <><path d="M4 3h16v18l-3-2-3 2-4-2-3 2-3-2V3Z" /><path d="M8 8h8M8 12h8M8 16h4" /></>,
    arrow: <><path d="M7 17 17 7M7 7h10v10" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] ?? paths.chart}</svg>;
}

export default function DashboardScreen({ onOpenProducts, products, loadingProducts }: Props) {
  const lowStock = products.filter((product) => product.stok > 0 && product.stok <= 5);
  const outOfStock = products.filter((product) => product.stok === 0);
  const attentionProducts = [...outOfStock, ...lowStock].slice(0, 4);

  return <div className="content dashboard-content">
    <div className="page-heading dashboard-heading">
      <div>
        <div className="eyebrow">RINGKASAN TOKO</div>
        <h1>Dashboard</h1>
        <p className="page-description">Ringkasan katalog tersedia. Ringkasan katalog dan kondisi stok produk.</p>
      </div>
      <button className="primary-button" type="button" onClick={onOpenProducts}><Icon name="box" size={17} />Kelola produk</button>
    </div>

    <div className="sales-data-notice" role="status">
      <strong>Ringkasan penjualan belum tersedia</strong>
      <span>Informasi penjualan akan ditampilkan ketika data transaksi tersedia.</span>
    </div>

    <section className="dashboard-kpis" aria-label="Ringkasan bisnis">
      <article className="dashboard-kpi">
        <div className="dashboard-kpi-top"><span>Penjualan hari ini</span><span className="dashboard-kpi-icon blue"><Icon name="chart" /></span></div>
        <strong>—</strong><div className="dashboard-kpi-foot"><span>Belum tersedia</span></div>
      </article>
      <article className="dashboard-kpi">
        <div className="dashboard-kpi-top"><span>Transaksi hari ini</span><span className="dashboard-kpi-icon violet"><Icon name="receipt" /></span></div>
        <strong>—</strong><div className="dashboard-kpi-foot"><span>Belum tersedia</span></div>
      </article>
      <article className="dashboard-kpi">
        <div className="dashboard-kpi-top"><span>Total produk</span><span className="dashboard-kpi-icon cyan"><Icon name="box" /></span></div>
        <strong>{loadingProducts ? "…" : products.length.toLocaleString("id-ID")}</strong>
        <div className="dashboard-kpi-foot"><button className="dashboard-inline-link" type="button" onClick={onOpenProducts}>Lihat katalog <Icon name="arrow" size={12} /></button></div>
      </article>
      <article className="dashboard-kpi">
        <div className="dashboard-kpi-top"><span>Perlu perhatian</span><span className="dashboard-kpi-icon amber"><Icon name="clock" /></span></div>
        <strong>{loadingProducts ? "…" : (lowStock.length + outOfStock.length).toLocaleString("id-ID")}</strong>
        <div className="dashboard-kpi-foot"><span className="trend-warning">{loadingProducts ? "Memuat stok…" : "Stok menipis atau habis"}</span></div>
      </article>
    </section>

    <section className="dashboard-main-grid">
      <article className="dashboard-panel sales-overview">
        <div className="dashboard-panel-heading">
          <div><h2>Ringkasan penjualan</h2><p>Performa penjualan selama 7 hari terakhir.</p></div>
          <span className="period-chip">7 hari terakhir</span>
        </div>
        <div className="dashboard-empty-state">
          <span className="dashboard-empty-icon"><Icon name="chart" size={22} /></span>
          <strong>Grafik belum tersedia</strong>
          <p>Grafik akan ditampilkan ketika data penjualan tersedia.</p>
        </div>
      </article>

      <article className="dashboard-panel stock-panel">
        <div className="dashboard-panel-heading"><div><h2>Perhatian stok</h2><p>Produk yang perlu diperiksa.</p></div><span className="attention-count">{loadingProducts ? "…" : attentionProducts.length}</span></div>
        <div className="stock-alert-list">
          {!loadingProducts && attentionProducts.length === 0 && <div className="dashboard-empty-inline">Tidak ada produk dengan stok menipis atau habis.</div>}
          {attentionProducts.map((product) => <div className="stock-alert-item" key={product.id}>
            <span className="stock-alert-thumb">{product.kategori.slice(0, 1).toUpperCase()}</span>
            <div className="stock-alert-copy"><strong>{product.nama_produk}</strong><span>{product.sku} · {product.warna} / {product.ukuran}</span></div>
            <span className={"stock-alert-count " + (product.stok === 0 ? "empty" : "low")}>{product.stok} unit</span>
          </div>)}
        </div>
        <button className="dashboard-panel-link" type="button" onClick={onOpenProducts}>Buka pengelolaan produk <Icon name="arrow" size={14} /></button>
      </article>
    </section>

    <section className="dashboard-panel recent-transactions">
      <div className="dashboard-panel-heading">
        <div><h2>Transaksi terbaru</h2><p>Aktivitas penjualan terbaru yang tercatat.</p></div>
        <span className="period-chip">Belum tersedia</span>
      </div>
      <div className="dashboard-empty-state compact">
        <span className="dashboard-empty-icon"><Icon name="receipt" size={22} /></span>
        <strong>Belum ada data transaksi</strong>
        <p>Riwayat transaksi akan ditampilkan ketika data transaksi tersedia.</p>
      </div>
    </section>
    <footer className="page-footer"><span>BeYou Prestige Apparel</span><span>Ringkasan aktivitas toko</span></footer>
  </div>;
}
