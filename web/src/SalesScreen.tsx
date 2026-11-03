import { useMemo, useState } from "react";

type SaleStatus = "Selesai" | "Tertunda" | "Dibatalkan";
type Sale = {
  id: string;
  date: string;
  customer: string;
  items: number;
  total: number;
  method: "Tunai" | "QRIS" | "Debit" | "Kredit";
  status: SaleStatus;
};

const initialSales: Sale[] = [
  { id: "PJ-00028", date: "3 Nov 2026, 11:42", customer: "Nadia Putri", items: 3, total: 278000, method: "QRIS", status: "Selesai" },
  { id: "PJ-00027", date: "3 Nov 2026, 10:18", customer: "Rizky Pratama", items: 2, total: 179000, method: "Tunai", status: "Selesai" },
  { id: "PJ-00026", date: "3 Nov 2026, 09:56", customer: "Clara Wijaya", items: 4, total: 498000, method: "Debit", status: "Selesai" },
  { id: "PJ-00025", date: "2 Nov 2026, 17:21", customer: "Andi Saputra", items: 1, total: 89000, method: "QRIS", status: "Dibatalkan" },
  { id: "PJ-00024", date: "2 Nov 2026, 15:06", customer: "Maya Lestari", items: 2, total: 238000, method: "Tunai", status: "Selesai" },
  { id: "PJ-00023", date: "2 Nov 2026, 13:40", customer: "Dimas Prakoso", items: 1, total: 119000, method: "QRIS", status: "Selesai" },
  { id: "PJ-00022", date: "1 Nov 2026, 16:12", customer: "Salsa Amelia", items: 3, total: 427000, method: "Kartu debit", status: "Selesai" },
  { id: "PJ-00021", date: "1 Nov 2026, 12:03", customer: "Fajar Nugraha", items: 2, total: 168000, method: "Tunai", status: "Dibatalkan" },
  { id: "PJ-00020", date: "31 Okt 2026, 16:48", customer: "Nabila Sari", items: 2, total: 218000, method: "Kredit", status: "Tertunda" },
];
const money = (value: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);

export default function SalesScreen() {
  const [sales, setSales] = useState(initialSales);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("Semua status");
  const [method, setMethod] = useState("Semua metode");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Sale | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Sale | null>(null);
  const [notice, setNotice] = useState("");
  const pageSize = 6;
  const filtered = useMemo(() => sales.filter((sale) => {
    const term = query.trim().toLowerCase();
    return (!term || [sale.id, sale.customer].some((v) => v.toLowerCase().includes(term))) &&
      (status === "Semua status" || sale.status === status) &&
      (method === "Semua metode" || sale.method === method);
  }), [sales, query, status, method]);
  const completed = sales.filter((sale) => sale.status === "Selesai");
  const cancelled = sales.filter((sale) => sale.status === "Dibatalkan");
  const pending = sales.filter((sale) => sale.status === "Tertunda");
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const shown = filtered.slice((page - 1) * pageSize, page * pageSize);
  const changeFilter = (setter: (value: string) => void, value: string) => { setter(value); setPage(1); };
  const cancelSale = () => {
    if (!cancelTarget) return;
    setSales((current) => current.map((sale) => sale.id === cancelTarget.id ? { ...sale, status: "Dibatalkan" } : sale));
    setNotice("Transaksi " + cancelTarget.id + " dibatalkan.");
    setCancelTarget(null);
    setSelected(null);
  };
  return <div className="content sales-content">
    <div className="page-heading">
      <div><div className="eyebrow">OPERASIONAL TOKO</div><h1>Penjualan</h1><p className="page-description">Telusuri transaksi, periksa detail pembayaran, dan kelola riwayat penjualan.</p></div>
      <button className="primary-button" type="button" onClick={() => setNotice("Pembuatan transaksi dilakukan melalui aplikasi Desktop Kasir.")}><Icon name="plus" size={18} />Transaksi baru</button>
    </div>
    {notice && <div className="sales-notice" role="status"><span>{notice}</span><button type="button" onClick={() => setNotice("")} aria-label="Tutup pemberitahuan"><Icon name="close" size={14}/></button></div>}
    <section className="sales-summary-grid" aria-label="Ringkasan penjualan">
      <article className="sales-summary-card"><span>Total transaksi</span><strong>{sales.length}</strong><small>Seluruh riwayat tercatat</small></article>
      <article className="sales-summary-card"><span>Transaksi selesai</span><strong>{completed.length}</strong><small className="sales-positive">Pembayaran berhasil</small></article>
      <article className="sales-summary-card"><span>Dibatalkan</span><strong>{cancelled.length}</strong><small className="sales-muted">Tertunda: {pending.length} transaksi</small></article>
      <article className="sales-summary-card"><span>Omzet tercatat</span><strong>{money(completed.reduce((sum, sale) => sum + sale.total, 0))}</strong><small className="sales-muted">Dari transaksi selesai</small></article>
    </section>
    <section className="sales-table-card">
      <div className="sales-toolbar">
        <label className="sales-search"><Icon name="search" size={17}/><input id="sales-search" value={query} onChange={(e) => changeFilter(setQuery, e.target.value)} placeholder="Cari nomor transaksi atau pelanggan…" /></label>
        <div className="sales-filter"><label htmlFor="sales-status">Status</label><select id="sales-status" value={status} onChange={(e) => changeFilter(setStatus, e.target.value)}><option>Semua status</option><option>Selesai</option><option>Tertunda</option><option>Dibatalkan</option></select><Icon name="down" size={14}/></div>
        <div className="sales-filter"><label htmlFor="sales-method">Metode bayar</label><select id="sales-method" value={method} onChange={(e) => changeFilter(setMethod, e.target.value)}><option>Semua metode</option><option>Tunai</option><option>Debit</option><option>Kredit</option><option>QRIS</option></select><Icon name="down" size={14}/></div>
        {(query || status !== "Semua status" || method !== "Semua metode") && <button className="clear-filter" type="button" onClick={() => { setQuery(""); setStatus("Semua status"); setMethod("Semua metode"); setPage(1); }}>Reset</button>}
        <span className="sales-result-count">{filtered.length} transaksi</span>
      </div>
      <div className="table-wrap">
        <table className="sales-table"><thead><tr><th>NO. TRANSAKSI</th><th>TANGGAL & WAKTU</th><th>PELANGGAN</th><th>ITEM</th><th>TOTAL</th><th>METODE BAYAR</th><th>STATUS</th><th><span className="sr-only">Aksi</span></th></tr></thead>
          <tbody>{shown.map((sale) => <tr key={sale.id}>
            <td><strong className="sales-id">{sale.id}</strong></td><td className="sales-date">{sale.date}</td><td className="sales-customer">{sale.customer}</td><td>{sale.items} item</td><td className="sales-amount">{money(sale.total)}</td><td>{sale.method}</td><td><span className={"sales-status " + (sale.status === "Selesai" ? "done" : sale.status === "Tertunda" ? "pending" : "void")}><span/>{sale.status}</span></td>
            <td><div className="sales-row-actions"><button type="button" onClick={() => setSelected(sale)} aria-label={"Lihat transaksi " + sale.id} title="Lihat detail"><Icon name="eye" size={16}/></button>{sale.status !== "Dibatalkan" && <button type="button" onClick={() => setCancelTarget(sale)} aria-label={"Batalkan transaksi " + sale.id} title="Batalkan transaksi"><Icon name="close" size={15}/></button>}</div></td>
          </tr>)}
          {shown.length === 0 && <tr><td colSpan={8}><div className="empty-state"><div className="empty-icon"><Icon name="search" size={22}/></div><strong>Transaksi tidak ditemukan</strong><p>Coba kata kunci atau filter yang berbeda.</p></div></td></tr>}
          </tbody>
        </table>
      </div>
      <div className="table-footer"><span>Menampilkan <strong>{filtered.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, filtered.length)}</strong> dari <strong>{filtered.length}</strong> transaksi</span><div className="pagination"><button type="button" className="page-button" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} aria-label="Halaman sebelumnya"><Icon name="chevron" size={15}/></button>{Array.from({length:pages},(_,i)=><button key={i+1} type="button" className={"page-button"+(page===i+1?" current":"")} onClick={()=>setPage(i+1)}>{i+1}</button>)}<button type="button" className="page-button next-page" disabled={page >= pages} onClick={() => setPage((p) => Math.min(pages,p+1))} aria-label="Halaman berikutnya"><Icon name="chevron" size={15}/></button></div></div>
    </section>
    <footer className="page-footer"><span>BeYou Prestige Apparel</span><span>Riwayat transaksi penjualan</span></footer>
    {selected && <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null); }}><section className="product-modal sales-detail-modal" role="dialog" aria-modal="true" aria-labelledby="sales-detail-title"><div className="modal-header"><div><span className="eyebrow">RINCIAN TRANSAKSI</span><h2 id="sales-detail-title">{selected.id}</h2><p>Informasi transaksi dan pembayaran pelanggan.</p></div><button className="icon-button modal-close" type="button" onClick={() => setSelected(null)} aria-label="Tutup"><Icon name="close" size={19}/></button></div><div className="sales-detail-list"><div><span>Pelanggan</span><strong>{selected.customer}</strong></div><div><span>Tanggal & waktu</span><strong>{selected.date}</strong></div><div><span>Jumlah item</span><strong>{selected.items} item</strong></div><div><span>Metode pembayaran</span><strong>{selected.method}</strong></div><div><span>Status</span><strong>{selected.status}</strong></div><div className="sales-detail-total"><span>Total transaksi</span><strong>{money(selected.total)}</strong></div></div><div className="modal-footer"><span>Data transaksi</span><div><button className="outline-button" type="button" onClick={() => setSelected(null)}>Tutup</button>{selected.status !== "Dibatalkan" && <button className="primary-button" type="button" onClick={() => setCancelTarget(selected)}>Batalkan transaksi</button>}</div></div></section></div>}
    {cancelTarget && <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setCancelTarget(null); }}><section className="product-modal cancel-modal" role="dialog" aria-modal="true" aria-labelledby="cancel-title"><div className="modal-header"><div><span className="eyebrow">KONFIRMASI</span><h2 id="cancel-title">Batalkan transaksi?</h2><p>Transaksi {cancelTarget.id} akan ditandai sebagai dibatalkan.</p></div><button className="icon-button modal-close" type="button" onClick={() => setCancelTarget(null)} aria-label="Tutup"><Icon name="close" size={19}/></button></div><div className="modal-footer"><span>Tindakan ini mengubah status transaksi.</span><div><button className="outline-button" type="button" onClick={() => setCancelTarget(null)}>Kembali</button><button className="danger-button" type="button" onClick={cancelSale}>Ya, batalkan</button></div></div></section></div>}
  </div>;
}

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/></>,
    close: <><path d="m6 6 12 12M18 6 6 18"/></>,
    down: <path d="m7 10 5 5 5-5"/>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/></>,
    chevron: <path d="m9 18 6-6-6-6"/>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] ?? paths.search}</svg>;
}
