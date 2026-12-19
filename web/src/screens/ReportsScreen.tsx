import { useState } from "react";
import { Icon } from "../components/ReportIcon";
import { rupiah, saleDateKey, saleTotal, shiftDateKey, todayDateKey, type Sale } from "../utils/salesData";
import { downloadCsv } from "../utils/csv";

type Props = {
  sales: Sale[];
};

type ReportGroup = {
  label: string;
  sub?: string;
  transactions: Set<string>;
  units: number;
  gross: number;
  refund: number;
};

type ReportMetricKey = "transactions" | "units" | "gross" | "refund" | "net";
type ReportRow = ReportGroup & { net: number };
type ReportSortKey = "label" | ReportMetricKey;

const reportDimensions = [
  { value: "Produk", label: "Per produk (SKU)", column: "Produk", title: "Penjualan Bruto oleh Produk (SKU)" },
  { value: "Model", label: "Per nama produk", column: "Nama produk", title: "Penjualan Bruto oleh Nama Produk" },
  { value: "Kategori", label: "Per kategori", column: "Kategori", title: "Penjualan Bruto oleh Kategori" },
  { value: "Metode pembayaran", label: "Per metode bayar", column: "Metode bayar", title: "Penjualan oleh Metode Bayar" },
] as const;

const reportMetrics: Array<{ key: ReportMetricKey; label: string }> = [
  { key: "transactions", label: "Transaksi" },
  { key: "units", label: "Unit terjual" },
  { key: "gross", label: "Penjualan kotor" },
  { key: "refund", label: "Pengembalian dana" },
  { key: "net", label: "Penjualan bersih" },
];

const formatDateKey = (dateKey: string) => {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
};

export default function ReportsScreen({ sales }: Props) {
  const [period, setPeriod] = useState("Bulan ini");
  const [dimension, setDimension] = useState<(typeof reportDimensions)[number]["value"]>("Produk");
  const [method, setMethod] = useState<"Semua metode" | Sale["method"]>("Semua metode");
  const [startDate, setStartDate] = useState(() => `${todayDateKey().slice(0, 7)}-01`);
  const [endDate, setEndDate] = useState(todayDateKey);
  const [visibleMetrics, setVisibleMetrics] = useState<ReportMetricKey[]>(reportMetrics.map((metric) => metric.key));
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [reportSort, setReportSort] = useState<{ key: ReportSortKey; direction: "asc" | "desc" } | null>(null);
  const today = todayDateKey();
  const invalidDateRange = period === "Rentang tanggal" && (!startDate || !endDate || startDate > endDate);
  const periodSales = sales.filter((sale) => {
    const date = saleDateKey(sale.date);
    if (period === "Hari ini") return date === today;
    if (period === "Kemarin") return date === shiftDateKey(today, -1);
    if (period === "7 hari terakhir") return date >= shiftDateKey(today, -6) && date <= today;
    if (period === "Bulan ini") return date.slice(0, 7) === today.slice(0, 7);
    return date >= startDate && date <= endDate;
  }).filter((sale) => (method === "Semua metode" || sale.method === method) && sale.status !== "Tertunda" && !invalidDateRange);
  const completedSales = periodSales.filter((sale) => sale.status === "Selesai");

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
      const key = dimension === "Kategori" ? line.category
        : dimension === "Model" ? line.name
          : dimension === "Metode pembayaran" ? sale.method
            : line.sku;
      const label = dimension === "Produk" ? `${line.name} — ${line.color} / ${line.size}`
        : dimension === "Metode pembayaran" ? sale.method
          : dimension === "Kategori" ? line.category
            : line.name;
      const group = groups.get(key) ?? {
        label,
        sub: dimension === "Produk" ? line.sku : undefined,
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
      groups.set(key, group);
    });
  });
  const reportRows: ReportRow[] = [...groups.values()]
    .map((row) => ({ ...row, net: row.gross - row.refund }))
    .sort((left, right) => right.gross - left.gross);
  const sortedReportRows = reportSort
    ? [...reportRows].sort((left, right) => {
        const leftValue = reportSort.key === "label" ? left.label
          : reportSort.key === "transactions" ? left.transactions.size
            : left[reportSort.key];
        const rightValue = reportSort.key === "label" ? right.label
          : reportSort.key === "transactions" ? right.transactions.size
            : right[reportSort.key];
        const comparison = typeof leftValue === "number" && typeof rightValue === "number"
          ? leftValue - rightValue
          : String(leftValue).localeCompare(String(rightValue), "id");
        return comparison * (reportSort.direction === "asc" ? 1 : -1);
      })
    : reportRows;
  const totals = reportRows.reduce((total, row) => ({
    units: total.units + row.units,
    gross: total.gross + row.gross,
    refund: total.refund + row.refund,
    net: total.net + row.net,
  }), { units: 0, gross: 0, refund: 0, net: 0 });
  const periodTransactionCount = new Set(periodSales.map((sale) => sale.no)).size;
  const dimensionLabel = reportDimensions.find((item) => item.value === dimension)?.column ?? "Produk";
  const dimensionTitle = reportDimensions.find((item) => item.value === dimension)?.title ?? "Laporan Penjualan";
  const metricValue = (row: ReportRow, key: ReportMetricKey) =>
    key === "transactions" ? row.transactions.size : row[key];
  const totalMetricValue = (key: ReportMetricKey) =>
    key === "transactions" ? periodTransactionCount : totals[key];
  const formatMetric = (key: ReportMetricKey, value: number) =>
    key === "gross" || key === "refund" || key === "net" ? rupiah(value) : value.toLocaleString("id-ID");
  const periodLabel = period === "Rentang tanggal"
    ? `${startDate ? formatDateKey(startDate) : "Awal"} – ${endDate ? formatDateKey(endDate) : "Akhir"}`
    : period.toLowerCase();

  const exportReport = () => {
    const rows = [
      ["Periode", periodLabel],
      ["Metode pembayaran", method],
      ["Kelompokkan berdasarkan", dimension],
      [],
      [dimensionLabel, "Jumlah transaksi", "Unit terjual", "Penjualan kotor (Rp)", "Refund (Rp)", "Penjualan bersih (Rp)"],
      ...sortedReportRows.map((row) => [
        row.label,
        row.transactions.size,
        row.units,
        row.gross,
        row.refund,
        row.net,
      ]),
      [],
      ["TOTAL", periodTransactionCount, totals.units, totals.gross, totals.refund, totals.net],
    ];
    const filenamePeriod = period === "Rentang tanggal"
      ? `${startDate}-${endDate}`
      : period.toLowerCase().replaceAll(" ", "-");
    downloadCsv(rows, `laporan-penjualan-${filenamePeriod}.csv`);
  };

  const sortBy = (key: ReportSortKey) => {
    setReportSort((current) => ({
      key,
      direction: current?.key === key && current.direction === "asc" ? "desc" : "asc",
    }));
  };

  const sortHeading = (label: string, key: ReportSortKey, numeric = false) => (
    <th key={key} aria-sort={reportSort?.key === key ? reportSort.direction === "asc" ? "ascending" : "descending" : "none"} className={numeric ? "report-number-heading" : undefined}>
      <button className="report-sort-heading" type="button" onClick={() => sortBy(key)}>
        {label}<span aria-hidden="true">{reportSort?.key === key ? reportSort.direction === "asc" ? " ↑" : " ↓" : " ↕"}</span>
      </button>
    </th>
  );

  return <div className="content reports-content">
    <div className="page-heading">
      <div>
        <div className="eyebrow">ANALITIK</div>
        <h1>{dimensionTitle}</h1>
        <p className="page-description">Periode: {periodLabel} · Sumber: transaksi penjualan dari API/SQLite · Nilai dalam Rupiah.</p>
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
          <option>Kemarin</option>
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
      <label>Metode bayar
        <select aria-label="Filter metode bayar laporan" value={method} onChange={(event) => setMethod(event.target.value as typeof method)}>
          {["Semua metode", "Tunai", "Debit", "Kredit", "QRIS"].map((item) => <option key={item}>{item}</option>)}
        </select>
      </label>
      <span className="report-preview-note">{completedSales.length} transaksi selesai · data database</span>
    </div>
    {invalidDateRange && <div className="report-date-error" role="alert">Tanggal mulai tidak boleh melewati tanggal akhir.</div>}

    <section className="report-data-card" aria-label="Rincian laporan penjualan">
      <div className="report-data-toolbar">
        <div className="report-dimension-tabs" role="tablist" aria-label="Kelompok laporan">
          {reportDimensions.map((item) => <button key={item.value} type="button" role="tab" aria-selected={dimension === item.value} onClick={() => { setDimension(item.value); setReportSort(null); }}>
            {item.label}
          </button>)}
        </div>
        <div className="report-metric-control">
          <button className="outline-button" type="button" aria-expanded={columnsOpen} aria-controls="report-metric-menu" onClick={() => setColumnsOpen((open) => !open)}>
            Atur metrik<Icon name="down" size={14} />
          </button>
          {columnsOpen && <div className="report-metric-menu" id="report-metric-menu" role="group" aria-label="Kolom laporan">
            {reportMetrics.map((metric) => {
              const checked = visibleMetrics.includes(metric.key);
              return <label key={metric.key}>
                <input type="checkbox" checked={checked} disabled={checked && visibleMetrics.length === 1} onChange={() => setVisibleMetrics((current) => checked ? current.filter((key) => key !== metric.key) : reportMetrics.map((item) => item.key).filter((key) => current.includes(key) || key === metric.key))} />
                <span>{metric.label}</span>
              </label>;
            })}
          </div>}
        </div>
      </div>

      <div className="panel-heading report-table-heading">
        <div><h2>Rincian penjualan</h2><p>Rincian transaksi untuk {periodLabel}.</p></div>
        <span className="table-count">{reportRows.length} data</span>
      </div>
      {reportRows.length === 0 ? <div className="report-table-empty">
        <strong>Tidak ada penjualan</strong>
        <p>Belum ada transaksi pada periode dan filter yang dipilih.</p>
      </div> : <div className="table-wrap report-table-wrap">
        <table className="report-data-table">
          <thead><tr>
            {sortHeading(dimensionLabel, "label")}
            {reportMetrics.filter((metric) => visibleMetrics.includes(metric.key)).map((metric) => sortHeading(metric.label + (["gross", "refund", "net"].includes(metric.key) ? " (Rp)" : ""), metric.key, true))}
          </tr></thead>
          <tbody>{sortedReportRows.map((row) => <tr key={row.label}>
            <td><span className="report-row-label">{row.label}</span>{row.sub && <small>{row.sub}</small>}</td>
            {reportMetrics.filter((metric) => visibleMetrics.includes(metric.key)).map((metric) => {
              const value = metricValue(row, metric.key);
              return <td className={metric.key === "refund" && value > 0 ? "report-refund" : ""} key={metric.key}>{metric.key === "refund" && value > 0 ? "− " : ""}{formatMetric(metric.key, value)}</td>;
            })}
          </tr>)}</tbody>
          <tfoot><tr>
            <th>Total</th>
            {reportMetrics.filter((metric) => visibleMetrics.includes(metric.key)).map((metric) => {
              const value = totalMetricValue(metric.key);
              return <td className={metric.key === "refund" && value > 0 ? "report-refund" : ""} key={metric.key}>{metric.key === "refund" && value > 0 ? "− " : ""}{formatMetric(metric.key, value)}</td>;
            })}
          </tr></tfoot>
        </table>
      </div>}
      <div className="report-table-footer"><span>{reportRows.length} baris</span><span>Refund adalah pembayaran transaksi yang dibatalkan.</span></div>
    </section>
  </div>;
}
