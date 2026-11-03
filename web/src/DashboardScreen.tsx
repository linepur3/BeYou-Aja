import { formatSaleDate, saleDateKey, saleTotal, shiftDateKey, todayDateKey, rupiah, type Sale, type SaleCustomer } from "./salesData";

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
  onOpenSales: () => void;
  products: ProductSummary[];
  loadingProducts: boolean;
  sales: Sale[];
  customers: SaleCustomer[];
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

export default function DashboardScreen({ onOpenProducts, onOpenSales, products, loadingProducts, sales, customers }: Props) {
  const lowStock = products.filter((product) => product.stok > 0 && product.stok <= 5);
  const outOfStock = products.filter((product) => product.stok === 0);
  const attentionProducts = [...outOfStock, ...lowStock].slice(0, 4);
  const today = todayDateKey();
  const todaySales = sales.filter((sale) => sale.status === "Selesai" && saleDateKey(sale.date) === today);
  const todayRevenue = todaySales.reduce((total, sale) => total + saleTotal(sale), 0);
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = shiftDateKey(today, index - 6);
    const revenue = sales
      .filter((sale) => sale.status === "Selesai" && saleDateKey(sale.date) === date)
      .reduce((total, sale) => total + saleTotal(sale), 0);
    const label = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      weekday: "short",
      day: "numeric",
    }).format(new Date(`${date}T12:00:00+07:00`));
    return { date, label, revenue };
  });
  const weekRevenue = week.reduce((total, day) => total + day.revenue, 0);
  const highestDayRevenue = Math.max(...week.map((day) => day.revenue));
  const customerNames = new Map(customers.map((customer) => [customer.id, customer.name]));
  const recentSales = sales.slice(0, 5);

  return <div className="content dashboard-content">
    <div className="page-heading dashboard-heading">
      <div>
        <div className="eyebrow">RINGKASAN TOKO</div>
        <h1>Dashboard</h1>
        <p className="page-description">Pantau penjualan, transaksi terbaru, dan kondisi stok produk.</p>
      </div>
      <button className="primary-button" type="button" onClick={onOpenProducts}><Icon name="box" size={17} />Kelola produk</button>
    </div>

    <section className="dashboard-kpis" aria-label="Ringkasan bisnis">
      <article className="dashboard-kpi">
        <div className="dashboard-kpi-top"><span>Penjualan hari ini</span><span className="dashboard-kpi-icon blue"><Icon name="chart" /></span></div>
        <strong>{rupiah(todayRevenue)}</strong><div className="dashboard-kpi-foot"><span>{todaySales.length} transaksi selesai</span></div>
      </article>
      <article className="dashboard-kpi">
        <div className="dashboard-kpi-top"><span>Transaksi hari ini</span><span className="dashboard-kpi-icon violet"><Icon name="receipt" /></span></div>
        <strong>{todaySales.length.toLocaleString("id-ID")}</strong><div className="dashboard-kpi-foot"><span>Transaksi berstatus selesai</span></div>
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
        <div className="sales-total"><strong>{rupiah(weekRevenue)}</strong><span>Transaksi selesai</span></div>
        <div className="sales-chart" role="img" aria-label={`Grafik penjualan 7 hari terakhir, total ${rupiah(weekRevenue)}`}>
          <div className="chart-gridlines" aria-hidden="true"><span>{rupiah(highestDayRevenue)}</span><span>{rupiah(Math.round(highestDayRevenue / 2))}</span><span>Rp0</span></div>
          <div className="chart-bars">
            {week.map((day, index) => <div className="chart-bar-column" key={day.date}>
              <div className="chart-bar-track" title={`${day.label}: ${rupiah(day.revenue)}`}>
                <span className={"chart-bar" + (index === week.length - 1 ? " chart-bar-highlight" : "")} style={{ height: `${day.revenue === 0 ? 0 : Math.max(4, day.revenue / highestDayRevenue * 100)}%` }} />
              </div>
              <span>{day.label}</span>
            </div>)}
          </div>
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
        <span className="period-chip">{sales.length} data</span>
      </div>
      {recentSales.length === 0 ? <div className="dashboard-empty-state compact">
        <span className="dashboard-empty-icon"><Icon name="receipt" size={22} /></span>
        <strong>Belum ada data transaksi</strong>
        <p>Transaksi yang dibuat akan muncul di sini.</p>
      </div> : <div className="dashboard-table-wrap">
        <table className="dashboard-table">
          <thead><tr><th>TRANSAKSI</th><th>PELANGGAN</th><th>TANGGAL</th><th>STATUS</th><th>TOTAL</th></tr></thead>
          <tbody>{recentSales.map((sale) => <tr key={sale.no}>
            <td><span className="transaction-id">{sale.no}</span></td>
            <td>{customerNames.get(sale.customerId) ?? "Pelanggan"}</td>
            <td className="transaction-time">{formatSaleDate(sale.date)}</td>
            <td><span className={`transaction-status ${sale.status === "Selesai" ? "complete" : sale.status === "Dibatalkan" ? "cancelled" : "pending"}`}><span />{sale.status}</span></td>
            <td className="transaction-amount">{rupiah(saleTotal(sale))}</td>
          </tr>)}</tbody>
        </table>
      </div>}
      <button className="dashboard-panel-link" type="button" onClick={onOpenSales}>Buka semua transaksi <Icon name="arrow" size={14} /></button>
    </section>
    <footer className="page-footer"><span>BeYou Prestige Apparel</span><span>Ringkasan aktivitas toko</span></footer>
  </div>;
}
