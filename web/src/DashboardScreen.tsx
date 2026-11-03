import { useState } from "react";
import { formatSaleDate, saleDateKey, saleTotal, shiftDateKey, todayDateKey, rupiah, type Sale } from "./salesData";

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

export default function DashboardScreen({ onOpenProducts, onOpenSales, products, loadingProducts, sales }: Props) {
  const [period, setPeriod] = useState<"7 hari" | "30 hari" | "Bulan ini">("7 hari");
  const today = todayDateKey();
  const lowStock = products
    .filter((product) => product.is_aktif && product.stok <= 5)
    .sort((left, right) => left.stok - right.stok)
    .slice(0, 5);
  const lowStockCount = products.filter((product) => product.is_aktif && product.stok <= 5).length;
  const periodStart = period === "Bulan ini"
    ? `${today.slice(0, 7)}-01`
    : shiftDateKey(today, period === "7 hari" ? -6 : -29);
  const periodSales = sales.filter((sale) =>
    sale.status === "Selesai" &&
    saleDateKey(sale.date) >= periodStart &&
    saleDateKey(sale.date) <= today,
  );
  const revenue = periodSales.reduce((total, sale) => total + saleTotal(sale), 0);
  const unitsSold = periodSales.reduce((total, sale) =>
    total + sale.lines.reduce((lineTotal, line) => lineTotal + line.qty, 0), 0);
  const dayCount = period === "Bulan ini"
    ? Number(today.slice(8, 10))
    : period === "7 hari" ? 7 : 30;
  const salesSeries = Array.from({ length: dayCount }, (_, index) => {
    const date = shiftDateKey(today, index - dayCount + 1);
    const value = sales
      .filter((sale) => sale.status === "Selesai" && saleDateKey(sale.date) === date)
      .reduce((total, sale) => total + saleTotal(sale), 0);
    const label = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      ...(period === "7 hari" ? { weekday: "short" as const } : {}),
    }).format(new Date(`${date}T12:00:00+07:00`));
    return { date, label, value };
  });
  const highestDayRevenue = Math.max(...salesSeries.map((day) => day.value), 1);
  const chartWidth = 640;
  const chartHeight = 200;
  const chartPoints = salesSeries.map((day, index) => ({
    ...day,
    x: salesSeries.length === 1 ? chartWidth / 2 : index * chartWidth / (salesSeries.length - 1),
    y: chartHeight - (day.value / (highestDayRevenue * 1.25)) * (chartHeight - 16),
  }));
  const chartLine = chartPoints.map((point, index) =>
    `${index === 0 ? "M" : "L"}${point.x},${point.y}`,
  ).join(" ");
  const chartArea = `${chartLine} L${chartWidth},${chartHeight} L0,${chartHeight} Z`;
  const chartTicks = [1, 0.75, 0.5, 0.25, 0];
  const recentSales = sales.slice(0, 5);

  return <div className="content dashboard-content">
    <div className="page-heading dashboard-heading">
      <div>
        <div className="eyebrow">RINGKASAN TOKO</div>
        <h1>Dashboard Penjualan</h1>
        <p className="page-description">Ringkasan performa toko dan transaksi penjualan pada periode berjalan.</p>
      </div>
    </div>

    <section className="dashboard-kpis" aria-label="Ringkasan bisnis">
      <article className="dashboard-kpi">
        <div className="dashboard-kpi-top"><span>Total penjualan</span><span className="dashboard-kpi-icon blue"><Icon name="chart" /></span></div>
        <strong>{rupiah(revenue)}</strong><div className="dashboard-kpi-foot"><span>Transaksi selesai · {period.toLowerCase()}</span></div>
      </article>
      <article className="dashboard-kpi">
        <div className="dashboard-kpi-top"><span>Jumlah transaksi</span><span className="dashboard-kpi-icon violet"><Icon name="receipt" /></span></div>
        <strong>{periodSales.length.toLocaleString("id-ID")}</strong><div className="dashboard-kpi-foot"><span>Transaksi berstatus selesai</span></div>
      </article>
      <article className="dashboard-kpi">
        <div className="dashboard-kpi-top"><span>Produk terjual</span><span className="dashboard-kpi-icon cyan"><Icon name="box" /></span></div>
        <strong>{unitsSold.toLocaleString("id-ID")} pcs</strong>
        <div className="dashboard-kpi-foot"><span>Unit terjual · {period.toLowerCase()}</span></div>
      </article>
      <article className="dashboard-kpi">
        <div className="dashboard-kpi-top"><span>Rata-rata transaksi</span><span className="dashboard-kpi-icon amber"><Icon name="arrow" /></span></div>
        <strong>{rupiah(periodSales.length ? Math.round(revenue / periodSales.length) : 0)}</strong>
        <div className="dashboard-kpi-foot"><span>Penjualan per transaksi</span></div>
      </article>
    </section>

    <section className="dashboard-main-grid">
      <article className="dashboard-panel sales-overview">
        <div className="dashboard-panel-heading">
          <div><h2>Grafik penjualan</h2><p>Omzet harian · {period}</p></div>
          <div className="dashboard-period-tabs" role="tablist" aria-label="Periode grafik penjualan">
            {(["7 hari", "30 hari", "Bulan ini"] as const).map((item) =>
              <button key={item} type="button" role="tab" aria-selected={period === item} onClick={() => setPeriod(item)}>{item}</button>,
            )}
          </div>
        </div>
        <div className="sales-total"><strong>{rupiah(revenue)}</strong><span>Total penjualan periode ini</span></div>
        <div className="dashboard-line-chart" role="img" aria-label={`Grafik omzet harian periode ${period}, total ${rupiah(revenue)}`}>
          <div className="dashboard-chart-axis" aria-hidden="true">
            {chartTicks.map((tick) => <span key={tick}>{compactRupiah(highestDayRevenue * tick)}</span>)}
          </div>
          <div className="dashboard-chart-plot">
            <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} preserveAspectRatio="none" aria-hidden="true">
              {chartTicks.map((tick) => {
                const y = chartHeight - tick * (chartHeight - 16);
                return <line key={tick} x1="0" x2={chartWidth} y1={y} y2={y} className="dashboard-chart-gridline" />;
              })}
              <path d={chartArea} className="dashboard-chart-area" />
              <path d={chartLine} className="dashboard-chart-line" />
              {chartPoints.map((point) => <circle key={point.date} cx={point.x} cy={point.y} r="3" className="dashboard-chart-point"><title>{`${point.label}: ${rupiah(point.value)}`}</title></circle>)}
            </svg>
            <div className="dashboard-chart-labels" aria-hidden="true">
              {chartPoints.map((point, index) => {
                const labelStride = Math.max(1, Math.ceil(chartPoints.length / 7));
                return <span key={point.date} className={index % labelStride !== 0 && index !== chartPoints.length - 1 ? "is-hidden" : ""}>{point.label}</span>;
              })}
            </div>
          </div>
        </div>
      </article>

      <article className="dashboard-panel stock-panel">
        <div className="dashboard-panel-heading"><div><h2>Stok menipis</h2><p>Produk aktif dengan stok 5 pcs atau kurang.</p></div><span className="attention-count">{loadingProducts ? "…" : lowStockCount}</span></div>
        <div className="stock-alert-list">
          {!loadingProducts && lowStock.length === 0 && <div className="dashboard-empty-inline">Tidak ada produk aktif dengan stok menipis atau habis.</div>}
          {lowStock.map((product) => <div className="stock-alert-item" key={product.id}>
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
        <div><h2>Transaksi terbaru</h2><p>Transaksi penjualan yang baru dicatat.</p></div>
        <button className="dashboard-panel-link" type="button" onClick={onOpenSales}>Lihat semua <Icon name="arrow" size={14} /></button>
      </div>
      {recentSales.length === 0 ? <div className="dashboard-empty-state compact">
        <span className="dashboard-empty-icon"><Icon name="receipt" size={22} /></span>
        <strong>Belum ada data transaksi</strong>
        <p>Transaksi yang dibuat akan muncul di sini.</p>
      </div> : <div className="dashboard-table-wrap">
        <table className="dashboard-table">
          <thead><tr><th>NO. TRANSAKSI</th><th>TANGGAL</th><th>JUMLAH ITEM</th><th>TOTAL</th><th>STATUS</th></tr></thead>
          <tbody>{recentSales.map((sale) => <tr key={sale.no}>
            <td><button className="transaction-id" type="button" onClick={onOpenSales}>{sale.no}</button></td>
            <td className="transaction-time">{formatSaleDate(sale.date)}</td>
            <td>{sale.lines.reduce((total, line) => total + line.qty, 0)}</td>
            <td className="transaction-amount">{rupiah(saleTotal(sale))}</td>
            <td><span className={`transaction-status ${sale.status === "Selesai" ? "complete" : sale.status === "Dibatalkan" ? "cancelled" : "pending"}`}><span />{sale.status}</span></td>
          </tr>)}</tbody>
        </table>
      </div>}
    </section>
    <footer className="page-footer"><span>BeYou Prestige Apparel</span><span>Ringkasan aktivitas toko</span></footer>
  </div>;
}

function compactRupiah(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
  if (value >= 1_000) return `${Math.round(value / 1_000)} rb`;
  return "0";
}
