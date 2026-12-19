import { useEffect, useState, type FormEvent } from "react";
import Icon from "../components/Icon";
import ProductGlyph from "../components/ProductGlyph";
import { formatRupiah } from "../utils/format";
import { formatSaleDate, type Sale } from "../utils/salesData";
import {
  adjustProductStock,
  getProductStockHistory,
  type Product,
  type StockHistoryEntry,
} from "../api/productApi";

const formatStockDate = (value: string) => {
  const normalized = value.includes("T") ? value : `${value.replace(" ", "T")}Z`;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
};

const stockMovementLabel: Record<StockHistoryEntry["jenis"], string> = {
  PENJUALAN: "Penjualan",
  PEMBATALAN: "Pembatalan",
  PENYESUAIAN: "Penyesuaian manual",
};

export default function ProductDetailScreen({
  product,
  image,
  sales,
  onBack,
  onEdit,
  onOpenSale,
  onStockUpdated,
}: {
  product: Product;
  image?: string;
  sales: Sale[];
  onBack: () => void;
  onEdit: () => void;
  onOpenSale: (saleNo: string) => void;
  onStockUpdated: (product: Product) => void;
}) {
  const [stockHistory, setStockHistory] = useState<StockHistoryEntry[]>([]);
  const [loadingStockHistory, setLoadingStockHistory] = useState(true);
  const [stockHistoryError, setStockHistoryError] = useState("");
  const [stockModalOpen, setStockModalOpen] = useState(false);
  const [newStock, setNewStock] = useState(String(product.stok));
  const [stockReason, setStockReason] = useState("");
  const [stockFormError, setStockFormError] = useState("");
  const [savingStock, setSavingStock] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingStockHistory(true);
    setStockHistoryError("");
    getProductStockHistory(product.id)
      .then((entries) => {
        if (active) setStockHistory(entries);
      })
      .catch((error: unknown) => {
        if (active) setStockHistoryError(error instanceof Error ? error.message : "Riwayat stok gagal dimuat.");
      })
      .finally(() => {
        if (active) setLoadingStockHistory(false);
      });
    return () => { active = false; };
  }, [product.id]);

  const history = sales
    .map((sale) => ({
      sale,
      line: sale.lines.find((item) => item.productId === product.id),
    }))
    .filter((entry): entry is { sale: Sale; line: Sale["lines"][number] } => entry.line !== undefined);
  const completedSales = history.filter(({ sale }) => sale.status === "Selesai");
  const unitsSold = completedSales.reduce((total, { line }) => total + line.qty, 0);
  const revenue = completedSales.reduce((total, { line }) => total + line.unitPrice * line.qty, 0);
  const stockLabel = product.stok === 0 ? "Habis" : product.stok <= 5 ? "Menipis" : "Tersedia";

  const refreshStockHistory = async () => {
    setLoadingStockHistory(true);
    setStockHistoryError("");
    try {
      setStockHistory(await getProductStockHistory(product.id));
    } catch (error) {
      setStockHistoryError(error instanceof Error ? error.message : "Riwayat stok gagal dimuat.");
    } finally {
      setLoadingStockHistory(false);
    }
  };

  const openStockModal = () => {
    setNewStock(String(product.stok));
    setStockReason("");
    setStockFormError("");
    setStockModalOpen(true);
  };

  const saveStockAdjustment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsedStock = Number(newStock);
    const reason = stockReason.trim();
    if (!Number.isInteger(parsedStock) || parsedStock < 0 || parsedStock > 1000000) {
      setStockFormError("Stok harus berupa bilangan bulat 0–1.000.000.");
      return;
    }
    if (parsedStock === product.stok) {
      setStockFormError("Jumlah stok sama dengan stok saat ini. Masukkan jumlah yang berbeda.");
      return;
    }
    if (!reason || reason.length > 300) {
      setStockFormError("Isi alasan perubahan stok, maksimal 300 karakter.");
      return;
    }

    setSavingStock(true);
    setStockFormError("");
    try {
      const updatedProduct = await adjustProductStock(product.id, parsedStock, reason);
      onStockUpdated(updatedProduct);
      setStockModalOpen(false);
      setStockReason("");
      setNewStock(String(updatedProduct.stok));
      await refreshStockHistory();
    } catch (error) {
      setStockFormError(error instanceof Error ? error.message : "Stok gagal diperbarui.");
    } finally {
      setSavingStock(false);
    }
  };

  return (
    <div className="content">
      <div className="page-heading product-detail-heading">
        <div>
          <button className="back-button" type="button" onClick={onBack}><Icon name="chevron" size={15} />Kembali ke katalog</button>
          <div className="eyebrow">KATALOG / DETAIL PRODUK</div>
          <h1>Detail Produk</h1>
        </div>
        <div className="product-detail-actions">
          <button className="outline-button" type="button" onClick={openStockModal}><Icon name="package" size={15} />Ubah stok</button>
          <button className="outline-button" type="button" onClick={onEdit}><Icon name="edit" size={15} />Edit produk</button>
        </div>
      </div>

      <section className="product-detail-hero" aria-label="Informasi produk">
        <div className="product-detail-identity">
          <ProductGlyph category={product.kategori} image={image} />
          <div>
            <span className="product-detail-sku">{product.sku}</span>
            <h2>{product.nama_produk}</h2>
            <div className="product-detail-badges">
              <span className={"status-pill " + (product.is_aktif ? "is-active" : "is-inactive")}><span />{product.is_aktif ? "Aktif" : "Nonaktif"}</span>
              <span className={"product-stock-pill " + (product.stok === 0 ? "out" : product.stok <= 5 ? "low" : "available")}>Stok {stockLabel.toLowerCase()}</span>
            </div>
          </div>
        </div>
        <dl className="product-detail-fields">
          <div><dt>Kategori</dt><dd>{product.kategori}</dd></div>
          <div><dt>Warna</dt><dd className="variant-cell"><span className={"color-dot color-" + product.warna.toLowerCase().replaceAll(" ", "-")} />{product.warna}</dd></div>
          <div><dt>Ukuran</dt><dd>{product.ukuran}</dd></div>
          <div><dt>Harga jual</dt><dd>{formatRupiah(product.harga_jual)}</dd></div>
          <div><dt>Stok saat ini</dt><dd className={product.stok === 0 ? "stock-empty" : product.stok <= 5 ? "stock-low" : ""}>{product.stok} pcs</dd></div>
          <div><dt>Status produk</dt><dd>{product.is_aktif ? "Aktif" : "Nonaktif"}</dd></div>
        </dl>
      </section>

      {product.stok <= 5 && (
        <div className={"product-stock-alert " + (product.stok === 0 ? "out" : "low")} role="status">
          <span className="product-stock-alert-icon"><Icon name="package" size={18} /></span>
          <div><strong>{product.stok === 0 ? "Stok habis" : "Stok menipis"}</strong><p>{product.stok === 0 ? "Produk ini tidak dapat dipilih di kasir sampai stok ditambahkan." : `Sisa ${product.stok} pcs, di bawah ambang 5 pcs. Pertimbangkan pengisian ulang.`} Catat perubahan melalui tombol Ubah stok.</p></div>
        </div>
      )}

      <section className="product-panel product-stock-history">
        <div className="panel-heading"><div><h2>Riwayat stok</h2><p>Perubahan stok produk ini, termasuk penjualan, pembatalan, dan penyesuaian manual.</p></div></div>
        {loadingStockHistory ? (
          <div className="empty-state"><strong>Memuat riwayat stok…</strong></div>
        ) : stockHistoryError ? (
          <div className="empty-state"><strong>Riwayat stok belum dapat dimuat</strong><p>{stockHistoryError}</p><button className="text-button" type="button" onClick={() => void refreshStockHistory()}>Coba lagi</button></div>
        ) : stockHistory.length === 0 ? (
          <div className="empty-state"><div className="empty-icon"><Icon name="package" size={21} /></div><strong>Belum ada perubahan stok</strong><p>Perubahan stok berikutnya akan tampil di sini beserta waktu, jumlah, dan alasannya.</p></div>
        ) : (
          <div className="table-wrap">
            <table aria-label={"Riwayat stok " + product.nama_produk}>
              <thead><tr><th>WAKTU</th><th>JENIS</th><th>PERUBAHAN</th><th>STOK SEBELUM</th><th>STOK SESUDAH</th><th>KETERANGAN</th><th>DICATAT OLEH</th></tr></thead>
              <tbody>{stockHistory.map((entry) => (
                <tr key={entry.id_riwayat}>
                  <td>{formatStockDate(entry.waktu)}</td>
                  <td>{stockMovementLabel[entry.jenis]}</td>
                  <td><strong className={"stock-movement " + (entry.qty_perubahan > 0 ? "increase" : "decrease")}>{entry.qty_perubahan > 0 ? "+" : ""}{entry.qty_perubahan} pcs</strong></td>
                  <td>{entry.stok_sebelum} pcs</td>
                  <td>{entry.stok_sesudah} pcs</td>
                  <td>{entry.no_penjualan ? <button className="text-button" type="button" onClick={() => onOpenSale(entry.no_penjualan!)}>{entry.keterangan || "Transaksi"} · {entry.no_penjualan}</button> : entry.keterangan || "—"}</td>
                  <td>{entry.nama_pengguna || "Sistem"}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>

      <section className="product-detail-stats" aria-label="Ringkasan penjualan produk">
        <article className="summary-card"><div className="summary-top"><span>Terjual (transaksi selesai)</span><span className="summary-icon blue"><Icon name="box" size={17} /></span></div><div className="summary-value">{unitsSold.toLocaleString("id-ID")} pcs</div></article>
        <article className="summary-card"><div className="summary-top"><span>Jumlah transaksi</span><span className="summary-icon amber"><Icon name="receipt" size={17} /></span></div><div className="summary-value">{history.length.toLocaleString("id-ID")}</div></article>
        <article className="summary-card"><div className="summary-top"><span>Omzet produk</span><span className="summary-icon green"><Icon name="chart" size={17} /></span></div><div className="summary-value">{formatRupiah(revenue)}</div></article>
      </section>

      <section className="product-panel product-history">
        <div className="panel-heading"><div><h2>Riwayat transaksi produk</h2><p>Transaksi penjualan yang memuat SKU {product.sku}.</p></div></div>
        {history.length === 0 ? (
          <div className="empty-state"><div className="empty-icon"><Icon name="receipt" size={21} /></div><strong>Belum ada transaksi</strong><p>Produk ini belum pernah tercatat dalam penjualan.</p></div>
        ) : (
          <div className="table-wrap">
            <table aria-label={"Riwayat transaksi " + product.nama_produk}>
              <thead><tr><th>NO. TRANSAKSI</th><th>TANGGAL</th><th>QTY</th><th>SUBTOTAL</th><th>STATUS</th></tr></thead>
              <tbody>{history.map(({ sale, line }) => (
                <tr key={sale.no}>
                  <td><button className="text-button" type="button" onClick={() => onOpenSale(sale.no)}>{sale.no}</button></td>
                  <td>{formatSaleDate(sale.date)}</td>
                  <td>{line.qty}</td>
                  <td className="price-cell">{formatRupiah(line.qty * line.unitPrice)}</td>
                  <td><span className={"product-sale-status " + sale.status.toLowerCase()}>{sale.status}</span></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>
      <footer className="page-footer"><span>BeYou Prestige Apparel</span><span>Detail produk</span></footer>

      {stockModalOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !savingStock) setStockModalOpen(false); }}>
        <section className="product-modal stock-adjust-modal" role="dialog" aria-modal="true" aria-labelledby="stock-adjust-title">
          <div className="modal-header"><div><span className="eyebrow">PENGELOLAAN PRODUK</span><h2 id="stock-adjust-title">Ubah stok</h2><p>{product.nama_produk} · Stok saat ini {product.stok} pcs</p></div><button className="icon-button modal-close" type="button" onClick={() => setStockModalOpen(false)} aria-label="Tutup" disabled={savingStock}><Icon name="close" size={19} /></button></div>
          <form className="stock-adjust-form" onSubmit={(event) => void saveStockAdjustment(event)}>
            <label className="form-field"><span>Stok baru <b>*</b></span><input type="number" min="0" max="1000000" step="1" value={newStock} onChange={(event) => setNewStock(event.target.value)} required /></label>
            <label className="form-field"><span>Alasan perubahan <b>*</b></span><textarea value={stockReason} onChange={(event) => setStockReason(event.target.value)} maxLength={300} rows={3} placeholder="Contoh: stok opname, barang masuk, atau koreksi pencatatan" required /><small>{stockReason.length}/300 karakter</small></label>
            {stockFormError && <p className="form-error" role="alert">{stockFormError}</p>}
            <div className="modal-footer"><span><b>*</b> Wajib diisi</span><div><button className="outline-button" type="button" onClick={() => setStockModalOpen(false)} disabled={savingStock}>Batal</button><button className="primary-button" type="submit" disabled={savingStock}>{savingStock ? "Menyimpan…" : "Simpan perubahan"}</button></div></div>
          </form>
        </section>
      </div>}
    </div>
  );
}
