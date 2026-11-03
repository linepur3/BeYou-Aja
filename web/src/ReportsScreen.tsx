import { useState } from "react";
import { Icon } from "./ReportIcon";
import { rupiah, saleDateKey, saleTotal, shiftDateKey, todayDateKey, type Sale } from "./salesData";

type Props = {
  sales: Sale[];
};

type ReportGroup = {
  label: string;
  transactions: Set<string>;
  units: number;
  gross: number;
  refund: number;
};

export default function ReportsScreen({ sales }: Props) {
  const [period, setPeriod] = useState("Bulan ini");
  const [dimension, setDimension] = useState("Produk");
  const [startDate, setStartDate] = useState(() => `${todayDateKey().slice(0, 7)}-01`);
  const [endDate, setEndDate] = useState(todayDateKey);
  const today = todayDateKey();
  const invalidDateRange = period === "Rentang tanggal" && (!startDate || !endDate || startDate > endDate);
  const periodSales = sales.filter((sale) => {
    const date = saleDateKey(sale.date);
    if (period === "Hari ini") return date === today;
    if (period === "7 hari terakhir") return date >= shiftDateKey(today, -6) && date <= today;
    if (period === "Bulan ini") return date.slice(0, 7) === today.slice(0, 7);
    return date >= startDate && date <= endDate;
  }).filter((sale) => sale.status !== "Tertunda" && !invalidDateRange);
  const completedSales = periodSales.filter((sale) => sale.status === "Selesai");
  const cancelledSales = periodSales.filter((sale) => sale.status === "Dibatalkan");
  const gross = completedSales.reduce((total, sale) => total + saleTotal(sale), 0);
  const refund = cancelledSales.reduce((total, sale) => total + sale.paid, 0);
  const units = completedSales.reduce((total, sale) =>
    total + sale.lines.reduce((lineTotal, line) => lineTotal + line.qty, 0), 0);

  const groups = new Map<string, ReportGroup>();
  periodSales.forEach((sale) => {
    const total = saleTotal(sale);
    let remainingRefund = sale.status === "Dibatalkan" ? sale.paid : 0;
    sale.lines.forEach((line, index) => {
      const lineTotal = line.unitPrice * line.qty;
      const lineRefund = sale.status !== "Dibatalkan" ? 0
        : index === sale.lines.length - 1 ? remainingRefund
          : total > 0 ? Math.floor(sale.paid * lineTotal / total) : 0;
      remainingRefund -= lineRefund;
      const label = dimension === "Kategori" ? line.category
        : dimension === "Metode pembayaran" ? sale.method
          : `${line.name} · ${line.sku}`;
      const group = groups.get(label) ?? {
        label,
        transactions: new Set<string>(),
        units: 0,
        gross: 0,
        refund: 0,
      };
      group.transactions.add(sale.no);
      if (sale.status === "Selesai") {
        group.units += line.qty;
        group.gross += lineTotal;
      }
      group.refund += lineRefund;
      groups.set(label, group);
    });
  });
  const reportRows = [...groups.values()].sort((left, right) =>
    right.gross + right.refund - left.gross - left.refund);
  const chartRows = reportRows.filter((row) => row.gross > 0).slice(0, 6);
  const highestGross = Math.max(...chartRows.map((row) => row.gross), 1);
  const periodLabel = period === "Rentang tanggal"
    ? `${startDate || "…"} – ${endDate || "…"}`
    : period.toLowerCase();

  const exportReport = () => {
    const rows = [
      ["Periode", periodLabel],
      ["Kelompokkan berdasarkan", dimension],
      [],
      [dimension, "Jumlah transaksi", "Unit terjual", "Penjualan kotor (Rp)", "Refund (Rp)"],
      ...reportRows.map((row) => [
        row.label,
        row.transactions.size,
        row.units,
        row.gross,
        row.refund,
      ]),
      [],
      ["TOTAL", periodSales.length, units, gross, refund],
    ];
    const csv = rows
      .map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a");
    const filenamePeriod = period === "Rentang tanggal"
      ? `${startDate}-${endDate}`
      : period.toLowerCase().replaceAll(" ", "-");
    link.href = url;
    link.download = `laporan-penjualan-${filenamePeriod}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return <div className="content reports-content">
    <div className="page-heading">
      <div>
        <div className="eyebrow">ANALITIK</div>
        <h1>Laporan Penjualan</h1>
        <p className="page-description">Pantau performa penjualan dan ringkasan transaksi berdasarkan periode.</p>
      </div>
      <div className="report-heading-actions">
        <button className="outline-button report-export-button" type="button" onClick={exportReport} disabled={invalidDateRange}>
          <Icon name="download" size={16} />Ekspor CSV
        </button>
        <button className="outline-button" type="button" onClick={() => window.print()}>Cetak laporan</button>
      </div>
    </div>

    <div className="report-toolbar">
      <label>Periode
        <select id="reports-period" value={period} onChange={(event) => setPeriod(event.target.value)}>
          <option>Hari ini</option>
          <option>7 hari terakhir</option>
          <option>Bulan ini</option>
          <option>Rentang tanggal</option>
        </select>
      </label>
      {period === "Rentang tanggal" && <>
        <label>Tanggal mulai
          <input type="date" aria-label="Tanggal mulai" value={startDate} max={endDate} onChange={(event) => setStartDate(event.target.value)} />
        </label>
        <label>Tanggal akhir
          <input type="date" aria-label="Tanggal akhir" value={endDate} min={startDate} onChange={(event) => setEndDate(event.target.value)} />
        </label>
      </>}
      <label>Kelompokkan berdasarkan
        <select value={dimension} onChange={(event) => setDimension(event.target.value)}>
          <option>Produk</option>
          <option>Kategori</option>
          <option>Metode pembayaran</option>
        </select>
      </label>
      <span className="report-preview-note">{completedSales.length} transaksi selesai · data demo lokal</span>
    </div>
    {invalidDateRange && <div className="report-date-error" role="alert">Tanggal mulai tidak boleh melewati tanggal akhir.</div>}

    <section className="summary-grid report-summary" aria-label="Ringkasan laporan">
      <article className="summary-card">
        <div className="summary-top"><span>Penjualan kotor</span><span className="summary-icon blue">Rp</span></div>
        <div className="summary-value report-value">{rupiah(gross)}</div>
        <div className="summary-foot"><span className="foot-neutral">Transaksi selesai</span></div>
      </article>
      <article className="summary-card">
        <div className="summary-top"><span>Pengembalian dana</span><span className="summary-icon amber">↩</span></div>
        <div className="summary-value report-value">{rupiah(refund)}</div>
        <div className="summary-foot"><span className="foot-neutral">Pembayaran transaksi batal</span></div>
      </article>
      <article className="summary-card">
        <div className="summary-top"><span>Penjualan bersih</span><span className="summary-icon green">↗</span></div>
        <div className="summary-value report-value">{rupiah(gross - refund)}</div>
        <div className="summary-foot"><span className="foot-green">Kotor dikurangi refund</span></div>
      </article>
      <article className="summary-card">
        <div className="summary-top"><span>Unit terjual</span><span className="summary-icon blue">#</span></div>
        <div className="summary-value">{units.toLocaleString("id-ID")}</div>
        <div className="summary-foot"><span className="foot-neutral">Transaksi selesai</span></div>
      </article>
    </section>

    <section className="report-panels">
      <article className="panel report-chart-panel">
        <div className="panel-heading">
          <div>
            <h2>Penjualan berdasarkan {dimension.toLowerCase()}</h2>
            <p>Kontribusi transaksi selesai untuk {periodLabel}.</p>
          </div>
        </div>
        {chartRows.length === 0 ? <div className="reports-chart-empty">
          <div className="reports-empty-icon"><Icon name="chart" size={20} /></div>
          <strong>Belum ada penjualan selesai</strong>
          <p>Transaksi yang selesai pada periode ini akan dirangkum di sini.</p>
        </div> : <div className="report-bars">
          {chartRows.map((row) => <div className="report-bar-row" key={row.label}>
            <div className="report-bar-label"><span>{row.label}</span><strong>{rupiah(row.gross)}</strong></div>
            <div className="report-bar-track" role="img" aria-label={`${row.label}: ${rupiah(row.gross)}`}>
              <span style={{ width: `${row.gross / highestGross * 100}%` }} />
            </div>
          </div>)}
        </div>}
      </article>

      <article className="panel report-table-panel">
        <div className="panel-heading">
          <div>
            <h2>Rincian penjualan</h2>
            <p>Rincian sesuai pengelompokan yang dipilih.</p>
          </div>
          <span className="table-count">{reportRows.length} data</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>{dimension}</th><th>Transaksi</th><th>Unit</th><th>Penjualan kotor</th><th>Refund</th></tr></thead>
            <tbody>{reportRows.length === 0 ? <tr><td colSpan={5}>
              <div className="reports-table-empty">
                <strong>Tidak ada transaksi pada periode ini</strong>
                <p>Pilih periode lain untuk melihat ringkasan.</p>
              </div>
            </td></tr> : reportRows.map((row) => <tr key={row.label}>
              <td>{row.label}</td>
              <td>{row.transactions.size}</td>
              <td>{row.units}</td>
              <td>{rupiah(row.gross)}</td>
              <td>{rupiah(row.refund)}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </article>
    </section>
  </div>;
}
