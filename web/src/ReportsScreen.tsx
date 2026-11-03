import { useState } from "react";
import { Icon } from "./ReportIcon";

const rupiahPlaceholder = "—";

export default function ReportsScreen() {
  const [period, setPeriod] = useState("Bulan ini");
  const [dimension, setDimension] = useState("Produk");

  return <div className="content reports-content">
    <div className="page-heading">
      <div>
        <div className="eyebrow">ANALITIK</div>
        <h1>Laporan Penjualan</h1>
        <p className="page-description">Pantau performa penjualan dan ringkasan transaksi berdasarkan periode.</p>
      </div>
      <button className="outline-button" type="button" onClick={() => window.print()}>Cetak laporan</button>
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
      <label>Kelompokkan berdasarkan
        <select value={dimension} onChange={(event) => setDimension(event.target.value)}>
          <option>Produk</option>
          <option>Kategori</option>
          <option>Metode pembayaran</option>
        </select>
      </label>
      <span className="report-preview-note">Data laporan belum tersedia</span>
    </div>

    <section className="summary-grid report-summary" aria-label="Ringkasan laporan">
      <article className="summary-card">
        <div className="summary-top"><span>Penjualan kotor</span><span className="summary-icon blue">Rp</span></div>
        <div className="summary-value report-value">{rupiahPlaceholder}</div>
        <div className="summary-foot"><span className="foot-neutral">Sebelum pengembalian dana</span></div>
      </article>
      <article className="summary-card">
        <div className="summary-top"><span>Pengembalian dana</span><span className="summary-icon amber">↩</span></div>
        <div className="summary-value report-value">{rupiahPlaceholder}</div>
        <div className="summary-foot"><span className="foot-neutral">Retur / refund tercatat</span></div>
      </article>
      <article className="summary-card">
        <div className="summary-top"><span>Penjualan bersih</span><span className="summary-icon green">↗</span></div>
        <div className="summary-value report-value">{rupiahPlaceholder}</div>
        <div className="summary-foot"><span className="foot-green">Setelah pengembalian dana</span></div>
      </article>
      <article className="summary-card">
        <div className="summary-top"><span>Unit terjual</span><span className="summary-icon blue">#</span></div>
        <div className="summary-value">{rupiahPlaceholder}</div>
        <div className="summary-foot"><span className="foot-neutral">Total kuantitas</span></div>
      </article>
    </section>

    <section className="report-panels">
      <article className="panel report-chart-panel">
        <div className="panel-heading">
          <div>
            <h2>Penjualan berdasarkan {dimension.toLowerCase()}</h2>
            <p>Ringkasan kontribusi penjualan untuk periode {period.toLowerCase()}.</p>
          </div>
        </div>
        <div className="reports-chart-empty">
          <div className="reports-empty-icon"><Icon name="chart" size={20} /></div>
          <strong>Belum ada data laporan</strong>
          <p>Grafik akan ditampilkan ketika data laporan tersedia.</p>
        </div>
      </article>

      <article className="panel report-table-panel">
        <div className="panel-heading">
          <div>
            <h2>Rincian penjualan</h2>
            <p>Rincian sesuai pengelompokan yang dipilih.</p>
          </div>
          <span className="table-count">0 data</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>{dimension}</th><th>Transaksi</th><th>Unit</th><th>Penjualan kotor</th><th>Refund</th></tr></thead>
            <tbody>
              <tr><td colSpan={5}>
                <div className="reports-table-empty">
                  <strong>Data belum tersedia</strong>
                  <p>Belum ada data transaksi untuk dirangkum.</p>
                </div>
              </td></tr>
            </tbody>
          </table>
        </div>
      </article>
    </section>
  </div>;
}
