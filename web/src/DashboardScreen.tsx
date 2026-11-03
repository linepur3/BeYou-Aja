import { useMemo } from "react";

type Props = { onOpenProducts: () => void };

const sales = [
  { day: "Sen", amount: 1250000 },
  { day: "Sel", amount: 1680000 },
  { day: "Rab", amount: 1420000 },
  { day: "Kam", amount: 2130000 },
  { day: "Jum", amount: 1870000 },
  { day: "Sab", amount: 2680000 },
  { day: "Min", amount: 2240000 },
];

const transactions = [
  { id: "PJ-00028", customer: "Nadia Putri", time: "Hari ini, 11:42", amount: 278000, status: "Selesai", method: "QRIS" },
  { id: "PJ-00027", customer: "Rizky Pratama", time: "Hari ini, 10:18", amount: 179000, status: "Selesai", method: "Tunai" },
  { id: "PJ-00026", customer: "Clara Wijaya", time: "Hari ini, 09:56", amount: 498000, status: "Selesai", method: "Kartu debit" },
  { id: "PJ-00025", customer: "Andi Saputra", time: "Kemarin, 17:21", amount: 89000, status: "Dibatalkan", method: "QRIS" },
];

const money = (value: number) => new Intl.NumberFormat("id-ID", {
  style: "currency", currency: "IDR", maximumFractionDigits: 0,
}).format(value);

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    chart: <><path d="M3 3v18h18" /><path d="m7 14 4-4 4 3 5-7" /></>,
    box: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="M3 8v8l9 5 9-5V8M12 13v8" /></>,
    receipt: <><path d="M4 3h16v18l-3-2-3 2-4-2-3 2-3-2V3Z" /><path d="M8 8h8M8 12h8M8 16h4" /></>,
    arrow: <><path d="M7 17 17 7M7 7h10v10" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] ?? paths.chart}</svg>;
}

export default function DashboardScreen({ onOpenProducts }: Props) {
  const max = useMemo(() => Math.max(...sales.map((item) => item.amount)), []);
  const total = sales.reduce((sum, item) => sum + item.amount, 0);
  return <div className="content dashboard-content">
    <div className="page-heading dashboard-heading">
      <div>
        <div className="eyebrow">RINGKASAN TOKO</div>
        <h1>Dashboard</h1>
        <p className="page-description">Pantau performa penjualan dan aktivitas toko hari ini.</p>
      </div>
      <button className="primary-button" type="button" onClick={onOpenProducts}><Icon name="box" size={17} />Kelola produk</button>
    </div>

    <section className="dashboard-kpis" aria-label="Ringkasan bisnis">
      <article className="dashboard-kpi">
        <div className="dashboard-kpi-top"><span>Penjualan hari ini</span><span className="dashboard-kpi-icon blue"><Icon name="chart" /></span></div>
        <strong>{money(1246000)}</strong>
        <div className="dashboard-kpi-foot"><span className="trend-up"><Icon name="arrow" size={13} />12,8%</span><span>dibanding kemarin</span></div>
      </article>
      <article className="dashboard-kpi">
        <div className="dashboard-kpi-top"><span>Transaksi hari ini</span><span className="dashboard-kpi-icon violet"><Icon name="receipt" /></span></div>
        <strong>18</strong>
        <div className="dashboard-kpi-foot"><span className="trend-neutral">12 selesai</span><span>6 lainnya diproses</span></div>
      </article>
      <article className="dashboard-kpi">
        <div className="dashboard-kpi-top"><span>Total produk</span><span className="dashboard-kpi-icon cyan"><Icon name="box" /></span></div>
        <strong>128</strong>
        <div className="dashboard-kpi-foot"><button className="dashboard-inline-link" type="button" onClick={onOpenProducts}>Lihat katalog <Icon name="arrow" size={12} /></button></div>
      </article>
      <article className="dashboard-kpi">
        <div className="dashboard-kpi-top"><span>Perlu perhatian</span><span className="dashboard-kpi-icon amber"><Icon name="clock" /></span></div>
        <strong>5</strong>
        <div className="dashboard-kpi-foot"><span className="trend-warning">Stok menipis atau habis</span></div>
      </article>
    </section>

    <section className="dashboard-main-grid">
      <article className="dashboard-panel sales-overview">
        <div className="dashboard-panel-heading">
          <div><h2>Ringkasan penjualan</h2><p>Performa penjualan selama 7 hari terakhir.</p></div>
          <span className="period-chip">7 hari terakhir</span>
        </div>
        <div className="sales-total"><strong>{money(total)}</strong><span><span className="trend-up"><Icon name="arrow" size={12} />8,4%</span> dari periode sebelumnya</span></div>
        <div className="sales-chart" role="img" aria-label="Grafik batang penjualan selama tujuh hari terakhir">
          <div className="chart-gridlines"><span>{money(3000000)}</span><span>{money(2000000)}</span><span>{money(1000000)}</span><span>Rp0</span></div>
          <div className="chart-bars">{sales.map((item) => <div className="chart-bar-column" key={item.day}><div className="chart-bar-track"><div className={"chart-bar" + (item.day === "Sab" ? " chart-bar-highlight" : "")} style={{ height: (item.amount / max * 100) + "%" }} title={money(item.amount)} /></div><span>{item.day}</span></div>)}</div>
        </div>
      </article>

      <article className="dashboard-panel stock-panel">
        <div className="dashboard-panel-heading"><div><h2>Perhatian stok</h2><p>Produk yang perlu diperiksa.</p></div><span className="attention-count">5</span></div>
        <div className="stock-alert-list">
          <div className="stock-alert-item"><span className="stock-alert-thumb thumb-hoodie">H</span><div className="stock-alert-copy"><strong>Heavyweight Hoodie</strong><span>HDY-GRY-L · Abu-abu / L</span></div><span className="stock-alert-count low">4 unit</span></div>
          <div className="stock-alert-item"><span className="stock-alert-thumb thumb-cap">A</span><div className="stock-alert-copy"><strong>Everyday Cap</strong><span>CAP-OLV-OS · Olive</span></div><span className="stock-alert-count low">3 unit</span></div>
          <div className="stock-alert-item"><span className="stock-alert-thumb thumb-tee">T</span><div className="stock-alert-copy"><strong>Daily Relaxed Tee</strong><span>TSH-CRM-S · Cream / S</span></div><span className="stock-alert-count empty">0 unit</span></div>
        </div>
        <button className="dashboard-panel-link" type="button" onClick={onOpenProducts}>Buka pengelolaan produk <Icon name="arrow" size={14} /></button>
      </article>
    </section>

    <section className="dashboard-panel recent-transactions">
      <div className="dashboard-panel-heading">
        <div><h2>Transaksi terbaru</h2><p>Aktivitas penjualan terbaru yang tercatat.</p></div>
        <span className="period-chip">4 transaksi</span>
      </div>
      <div className="dashboard-table-wrap"><table className="dashboard-table">
        <thead><tr><th>NO. TRANSAKSI</th><th>PELANGGAN</th><th>WAKTU</th><th>METODE PEMBAYARAN</th><th>TOTAL</th><th>STATUS</th></tr></thead>
        <tbody>{transactions.map((trx) => <tr key={trx.id}>
          <td><strong className="transaction-id">{trx.id}</strong></td><td>{trx.customer}</td><td className="transaction-time">{trx.time}</td><td>{trx.method}</td><td className="transaction-amount">{money(trx.amount)}</td><td><span className={"transaction-status" + (trx.status === "Selesai" ? " complete" : " cancelled")}><span />{trx.status}</span></td>
        </tr>)}</tbody>
      </table></div>
    </section>
    <footer className="page-footer"><span>BeYou Prestige Apparel</span><span>Ringkasan aktivitas toko</span></footer>
  </div>;
}
