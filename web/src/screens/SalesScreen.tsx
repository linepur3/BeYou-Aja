import { useEffect, useMemo, useState } from "react";
import { formatSaleDate, rupiah, saleTotal, type Sale } from "../utils/salesData";
import StatusFilter from "../components/StatusFilter";

type Props = {
  sales: Sale[];
  loading: boolean;
  customers: Array<{ id: string; name: string }>;
  onCancel: (no: string) => Promise<void>;
  initialSelectedNo?: string;
  onInitialSelectionHandled: () => void;
};

export default function SalesScreen({ sales, loading, customers, onCancel, initialSelectedNo, onInitialSelectionHandled }: Props) {
  const [selectedNo, setSelectedNo] = useState<string | null>(initialSelectedNo ?? null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("Semua status");
  const [error, setError] = useState("");
  const [busyNo, setBusyNo] = useState<string | null>(null);
  const selected = sales.find((sale) => sale.no === selectedNo);
  useEffect(() => {
    if (!initialSelectedNo) return;
    setSelectedNo(initialSelectedNo);
    onInitialSelectionHandled();
  }, [initialSelectedNo, onInitialSelectionHandled]);
  const visible = useMemo(() => sales.filter((sale) => {
    const customer = customers.find((item) => item.id === sale.customerId)?.name ?? "Tanpa pelanggan";
    return (filter === "Semua status" || sale.status === filter) && `${sale.no} ${customer}`.toLocaleLowerCase("id-ID").includes(query.trim().toLocaleLowerCase("id-ID"));
  }), [sales, customers, filter, query]);
  const finished = sales.filter((sale) => sale.status === "Selesai");

  const open = (number: string) => {
    setSelectedNo(number);
    onInitialSelectionHandled();
  };

  return <div className="content sales-content">
    {selected ? <>
      <div className="page-heading">
        <div><div className="eyebrow">RIWAYAT PENJUALAN</div><h1>Detail transaksi</h1><p className="page-description">{selected.no} · {formatSaleDate(selected.date)}</p></div>
        <button className="outline-button" type="button" onClick={() => setSelectedNo(null)}>Kembali ke riwayat</button>
      </div>
      <section className="sales-detail-card">
        <div className="sales-detail-actions">
          {selected.status !== "Dibatalkan" && <button className="danger-button" type="button" disabled={busyNo === selected.no} onClick={async () => {
            if (!window.confirm(`Batalkan transaksi ${selected.no}? Stok akan dikembalikan.`)) return;
            setBusyNo(selected.no); setError("");
            try { await onCancel(selected.no); } catch (cause) { setError(cause instanceof Error ? cause.message : "Transaksi gagal dibatalkan."); }
            finally { setBusyNo(null); }
          }}>{busyNo === selected.no ? "Memproses…" : "Batalkan transaksi"}</button>}
        </div>
        <div className="sales-detail-list">
          <div><dt>Status</dt><dd>{selected.status}</dd></div>
          <div><dt>Tanggal</dt><dd>{formatSaleDate(selected.date)}</dd></div>
          <div><dt>Pelanggan</dt><dd>{customers.find((customer) => customer.id === selected.customerId)?.name ?? "Tanpa pelanggan"}</dd></div>
          <div><dt>Metode bayar</dt><dd>{selected.method}</dd></div>
        </div>
        <div className="table-wrap"><table className="sales-table"><thead><tr><th>PRODUK</th><th>SKU</th><th>HARGA</th><th>QTY</th><th>SUBTOTAL</th></tr></thead><tbody>{selected.lines.map((line) => <tr key={line.productId}><td>{line.name}<small className="sales-subtitle">{line.color} / {line.size}</small></td><td>{line.sku}</td><td>{rupiah(line.unitPrice)}</td><td>{line.qty}</td><td>{rupiah(line.qty * line.unitPrice)}</td></tr>)}</tbody></table></div>
        <div className="sales-payment-summary"><div><dt>Total</dt><dd>{rupiah(saleTotal(selected))}</dd></div><div><dt>Dibayar</dt><dd>{rupiah(selected.paid)}</dd></div>{selected.status === "Tertunda" && <div><dt>Sisa</dt><dd>{rupiah(Math.max(0, saleTotal(selected) - selected.paid))}</dd></div>}</div>
        {error && <p className="form-error" role="alert">{error}</p>}
      </section>
    </> : <>
      <div className="page-heading"><div><div className="eyebrow">ADMINISTRASI</div><h1>Riwayat penjualan</h1><p className="page-description">Transaksi resmi yang telah diselesaikan di Desktop Kasir.</p></div></div>
      <section className="sales-summary-grid" aria-label="Ringkasan penjualan">
        <article className="summary-card"><div className="summary-top"><span>Total transaksi</span></div><div className="summary-value">{sales.length.toLocaleString("id-ID")}</div></article>
        <article className="summary-card"><div className="summary-top"><span>Transaksi selesai</span></div><div className="summary-value">{finished.length.toLocaleString("id-ID")}</div></article>
        <article className="summary-card"><div className="summary-top"><span>Menunggu kasir</span></div><div className="summary-value">{sales.filter((sale) => sale.status === "Tertunda").length.toLocaleString("id-ID")}</div></article>
        <article className="summary-card"><div className="summary-top"><span>Omzet tercatat</span></div><div className="summary-value">{rupiah(finished.reduce((sum, sale) => sum + saleTotal(sale), 0))}</div></article>
      </section>
      <section className="sales-table-card">
        <div className="sales-toolbar"><label className="sales-search"><input aria-label="Cari transaksi" placeholder="Cari no. transaksi atau pelanggan" value={query} onChange={(event) => setQuery(event.target.value)} /></label><StatusFilter value={filter} options={[
          { value: "Semua status", label: "Semua status" },
          { value: "Tertunda", label: "Tertunda" },
          { value: "Selesai", label: "Selesai" },
          { value: "Dibatalkan", label: "Dibatalkan" },
        ]} onChange={setFilter} /></div>
        {loading ? <div className="empty-state">Memuat riwayat transaksi…</div> : visible.length === 0 ? <div className="empty-state"><strong>Belum ada transaksi</strong><p>Transaksi resmi dari kasir akan muncul di sini.</p></div> : <div className="table-wrap"><table className="sales-table"><thead><tr><th>NO. TRANSAKSI</th><th>TANGGAL</th><th>PELANGGAN</th><th>QTY</th><th>TOTAL</th><th>METODE</th><th>STATUS</th></tr></thead><tbody>{visible.map((sale) => <tr key={sale.no}><td><button className="text-button" type="button" onClick={() => open(sale.no)}>{sale.no}</button></td><td>{formatSaleDate(sale.date)}</td><td>{customers.find((customer) => customer.id === sale.customerId)?.name ?? "Tanpa pelanggan"}</td><td>{sale.lines.reduce((sum, line) => sum + line.qty, 0)}</td><td className="price-cell">{rupiah(saleTotal(sale))}</td><td>{sale.method}</td><td><span className={`sales-status ${sale.status === "Selesai" ? "done" : sale.status === "Dibatalkan" ? "void" : "pending"}`}><span />{sale.status}</span></td></tr>)}</tbody></table></div>}
      </section>
    </>}
  </div>;
}
