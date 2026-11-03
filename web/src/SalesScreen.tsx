import { useState } from "react";

export default function SalesScreen() {
  const [notice, setNotice] = useState("");

  return <div className="content sales-content">
    <div className="page-heading">
      <div>
        <div className="eyebrow">OPERASIONAL TOKO</div>
        <h1>Penjualan</h1>
        <p className="page-description">Telusuri transaksi, periksa detail pembayaran, dan kelola riwayat penjualan.</p>
      </div>
      <button className="primary-button" type="button" onClick={() => setNotice("Pembuatan transaksi dilakukan melalui aplikasi Desktop Kasir.")}>
        <Icon name="plus" size={18} />Transaksi baru
      </button>
    </div>

    {notice && <div className="sales-notice" role="status">
      <span>{notice}</span>
      <button type="button" onClick={() => setNotice("")} aria-label="Tutup pemberitahuan"><Icon name="close" size={14} /></button>
    </div>}

    <div className="sales-data-notice" role="status">
      <strong>Data transaksi belum tersedia</strong>
      <span>Riwayat transaksi akan ditampilkan ketika data penjualan tersedia.</span>
    </div>

    <section className="sales-summary-grid" aria-label="Ringkasan penjualan">
      <article className="sales-summary-card"><span>Total transaksi</span><strong>—</strong><small className="sales-muted">Belum tersedia</small></article>
      <article className="sales-summary-card"><span>Transaksi selesai</span><strong>—</strong><small className="sales-muted">Belum tersedia</small></article>
      <article className="sales-summary-card"><span>Dibatalkan</span><strong>—</strong><small className="sales-muted">Belum tersedia</small></article>
      <article className="sales-summary-card"><span>Omzet tercatat</span><strong>—</strong><small className="sales-muted">Belum tersedia</small></article>
    </section>

    <section className="sales-table-card">
      <div className="sales-toolbar">
        <label className="sales-search"><Icon name="search" size={17} /><input disabled placeholder="Cari transaksi" aria-label="Cari transaksi" /></label>
        <div className="sales-filter"><label htmlFor="sales-status">Status</label><select id="sales-status" disabled defaultValue="Semua status"><option>Semua status</option></select><Icon name="down" size={14} /></div>
        <div className="sales-filter"><label htmlFor="sales-method">Metode bayar</label><select id="sales-method" disabled defaultValue="Semua metode"><option>Semua metode</option></select><Icon name="down" size={14} /></div>
        <span className="sales-result-count">0 transaksi</span>
      </div>
      <div className="table-wrap">
        <table className="sales-table">
          <thead><tr><th>NO. TRANSAKSI</th><th>TANGGAL & WAKTU</th><th>PELANGGAN</th><th>ITEM</th><th>TOTAL</th><th>METODE BAYAR</th><th>STATUS</th><th><span className="sr-only">Aksi</span></th></tr></thead>
          <tbody><tr><td colSpan={8}>
            <div className="empty-state sales-empty-state">
              <div className="empty-icon"><Icon name="receipt" size={22} /></div>
              <strong>Riwayat penjualan belum tersedia</strong>
              <p>Transaksi akan muncul di sini ketika data penjualan tersedia.</p>
            </div>
          </td></tr></tbody>
        </table>
      </div>
      <div className="table-footer">
        <span>Belum ada data transaksi untuk ditampilkan.</span>
        <div className="pagination"><button type="button" className="page-button" disabled aria-label="Halaman sebelumnya"><Icon name="chevron" size={15} /></button><button type="button" className="page-button current" disabled>1</button><button type="button" className="page-button next-page" disabled aria-label="Halaman berikutnya"><Icon name="chevron" size={15} /></button></div>
      </div>
    </section>
    <footer className="page-footer"><span>BeYou Prestige Apparel</span><span>Riwayat transaksi penjualan</span></footer>
  </div>;
}

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    down: <path d="m7 10 5 5 5-5" />,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    receipt: <><path d="M4 3h16v18l-3-2-3 2-4-2-3 2-3-2V3Z" /><path d="M8 8h8M8 12h8M8 16h4" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] ?? paths.search}</svg>;
}
