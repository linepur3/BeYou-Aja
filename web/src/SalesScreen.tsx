import { useEffect, useMemo, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  formatSaleDate,
  rupiah,
  saleTotal,
  saleDateKey,
  shiftDateKey,
  todayDateKey,
  type PaymentMethod,
  type Sale,
  type SaleCustomer,
  type SaleLine,
  type SaleStatus,
} from "./salesData";
import { downloadCsv } from "./csv";

type Product = {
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
  products: Product[];
  customers: SaleCustomer[];
  sales: Sale[];
  loading: boolean;
  onCreate: (sale: Sale, newCustomer?: SaleCustomer) => Promise<Sale>;
  onNotify: (message: string) => void;
  onCancel: (no: string) => Promise<void>;
  onComplete: (no: string, additionalPayment: number) => Promise<void>;
  initialSelectedNo?: string;
  onInitialSelectionHandled: () => void;
};

type Screen = "list" | "new" | "detail" | "receipt";
type SaleSortKey = "no" | "date" | "customer" | "qty" | "total" | "method" | "status";
type ProductSortKey = "Nama A–Z" | "Nama Z–A" | "Harga terendah" | "Harga tertinggi" | "Stok terbanyak" | "Stok tersedikit";

const methods: PaymentMethod[] = ["Tunai", "Debit", "Kredit", "QRIS"];
const datePeriods = ["Semua tanggal", "Hari ini", "7 hari terakhir", "Bulan ini", "Rentang tanggal"] as const;
const statuses: Array<"Semua status" | SaleStatus> = [
  "Semua status",
  "Tertunda",
  "Selesai",
  "Dibatalkan",
];
const statusClass: Record<SaleStatus, string> = {
  Tertunda: "pending",
  Selesai: "done",
  Dibatalkan: "void",
};

export default function SalesScreen({
  products,
  customers,
  sales,
  loading,
  onCreate,
  onNotify,
  onCancel,
  onComplete,
  initialSelectedNo,
  onInitialSelectionHandled,
}: Props) {
  const [screen, setScreen] = useState<Screen>("list");
  const [selectedNo, setSelectedNo] = useState<string>();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<(typeof statuses)[number]>("Semua status");
  const [method, setMethod] = useState<"Semua metode" | PaymentMethod>("Semua metode");
  const [datePeriod, setDatePeriod] = useState<(typeof datePeriods)[number]>("Semua tanggal");
  const [startDate, setStartDate] = useState(todayDateKey);
  const [endDate, setEndDate] = useState(todayDateKey);
  const [page, setPage] = useState(1);
  const [saleSort, setSaleSort] = useState<{ key: SaleSortKey; direction: "asc" | "desc" } | null>(null);
  const [customerId, setCustomerId] = useState("");
  const [customerQuery, setCustomerQuery] = useState("");
  const [customerListOpen, setCustomerListOpen] = useState(false);
  const [highlightedCustomerIndex, setHighlightedCustomerIndex] = useState(0);
  const [customerMode, setCustomerMode] = useState<"existing" | "new">("existing");
  const [newCustomer, setNewCustomer] = useState({ name: "", phone: "", address: "" });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Tunai");
  const [saleStatus, setSaleStatus] = useState<"Tertunda" | "Selesai">("Selesai");
  const [paidInput, setPaidInput] = useState("");
  const [productQuery, setProductQuery] = useState("");
  const [productSort, setProductSort] = useState<ProductSortKey>("Nama A–Z");

  useEffect(() => {
    if (!initialSelectedNo) return;
    if (sales.some((sale) => sale.no === initialSelectedNo)) {
      setSelectedNo(initialSelectedNo);
      setScreen("detail");
    }
    onInitialSelectionHandled();
  }, [initialSelectedNo, sales, onInitialSelectionHandled]);
  const [cart, setCart] = useState<SaleLine[]>([]);
  const [formError, setFormError] = useState("");
  const [paymentInput, setPaymentInput] = useState("");
  const [paymentError, setPaymentError] = useState("");
  const [cancelPrompt, setCancelPrompt] = useState(false);

  const customerName = (id: string) =>
    customers.find((customer) => customer.id === id)?.name ?? "Pelanggan";
  const selectedSale = sales.find((sale) => sale.no === selectedNo);
  const today = todayDateKey();
  const invalidDateRange = datePeriod === "Rentang tanggal" &&
    (!startDate || !endDate || startDate > endDate);
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return [...sales]
      .filter((sale) => {
        const searchText = `${sale.no} ${customerName(sale.customerId)}`.toLowerCase();
        const date = saleDateKey(sale.date);
        const matchesDate = datePeriod === "Semua tanggal" ? true
          : datePeriod === "Hari ini" ? date === today
            : datePeriod === "7 hari terakhir" ? date >= shiftDateKey(today, -6) && date <= today
              : datePeriod === "Bulan ini" ? date.slice(0, 7) === today.slice(0, 7)
                : !invalidDateRange && date >= startDate && date <= endDate;
        return (
          (!term || searchText.includes(term)) &&
          (status === "Semua status" || sale.status === status) &&
          (method === "Semua metode" || sale.method === method) &&
          matchesDate
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [sales, query, status, method, customers, datePeriod, today, startDate, endDate, invalidDateRange]);
  const sortedFiltered = useMemo(() => {
    if (!saleSort) return filtered;
    const valueFor = (sale: Sale, key: SaleSortKey): string | number => {
      switch (key) {
        case "no": return sale.no;
        case "date": return Date.parse(sale.date);
        case "customer": return customerName(sale.customerId);
        case "qty": return sale.lines.reduce((total, line) => total + line.qty, 0);
        case "total": return saleTotal(sale);
        case "method": return sale.method;
        case "status": return sale.status;
      }
    };
    const direction = saleSort.direction === "asc" ? 1 : -1;
    return [...filtered].sort((left, right) => {
      const leftValue = valueFor(left, saleSort.key);
      const rightValue = valueFor(right, saleSort.key);
      const comparison = typeof leftValue === "number" && typeof rightValue === "number"
        ? leftValue - rightValue
        : String(leftValue).localeCompare(String(rightValue), "id");
      return comparison * direction;
    });
  }, [filtered, saleSort, customers]);
  const availableProducts = useMemo(() => {
    const term = productQuery.trim().toLowerCase();
    const visible = products.filter((product) =>
      product.is_aktif &&
      (!term || `${product.nama_produk} ${product.sku}`.toLowerCase().includes(term)),
    );
    const comparators: Record<ProductSortKey, (left: Product, right: Product) => number> = {
      "Nama A–Z": (left, right) => left.nama_produk.localeCompare(right.nama_produk, "id"),
      "Nama Z–A": (left, right) => right.nama_produk.localeCompare(left.nama_produk, "id"),
      "Harga terendah": (left, right) => left.harga_jual - right.harga_jual,
      "Harga tertinggi": (left, right) => right.harga_jual - left.harga_jual,
      "Stok terbanyak": (left, right) => right.stok - left.stok,
      "Stok tersedikit": (left, right) => left.stok - right.stok,
    };
    return visible.sort(comparators[productSort]);
  }, [products, productQuery, productSort]);
  const filteredCustomers = useMemo(() => {
    const term = customerQuery.trim().toLocaleLowerCase("id");
    return customers.filter((customer) =>
      !term || `${customer.name} ${customer.phone}`.toLocaleLowerCase("id").includes(term),
    );
  }, [customers, customerQuery]);

  const pendingCount = sales.filter((sale) => sale.status === "Tertunda").length;
  const completedSales = sales.filter((sale) => sale.status === "Selesai");
  const amountDue = selectedSale
    ? Math.max(0, saleTotal(selectedSale) - selectedSale.paid)
    : 0;
  const cartTotal = cart.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);

  const startSale = () => {
    const firstCustomer = customers[0];
    setCustomerId(firstCustomer?.id ?? "");
    setCustomerQuery(firstCustomer ? `${firstCustomer.name} · ${firstCustomer.phone}` : "");
    setCustomerListOpen(false);
    setHighlightedCustomerIndex(0);
    setCustomerMode("existing");
    setNewCustomer({ name: "", phone: "", address: "" });
    setPaymentMethod("Tunai");
    setSaleStatus("Selesai");
    setPaidInput("");
    setProductQuery("");
    setProductSort("Nama A–Z");
    setCart([]);
    setFormError("");
    setScreen("new");
  };

  const addProduct = (product: Product) => {
    if (!product || !product.is_aktif || product.stok <= 0) return;
    setCart((items) => {
      const current = items.find((item) => item.productId === product.id);
      if (current) {
        if (current.qty >= product.stok) return items;
        return items.map((item) =>
          item.productId === product.id ? { ...item, qty: item.qty + 1 } : item,
        );
      }
      return [
        ...items,
        {
          productId: product.id,
          sku: product.sku,
          name: product.nama_produk,
          category: product.kategori,
          color: product.warna,
          size: product.ukuran,
          unitPrice: product.harga_jual,
          qty: 1,
        },
      ];
    });
    setFormError("");
  };

  const changeQuantity = (productId: string, quantity: number) => {
    const stock = products.find((product) => product.id === productId)?.stok ?? 0;
    if (quantity <= 0) {
      setCart((items) => items.filter((item) => item.productId !== productId));
      return;
    }
    setCart((items) =>
      items.map((item) =>
        item.productId === productId
          ? { ...item, qty: Math.min(quantity, stock) }
          : item,
      ),
    );
  };

  const submitSale = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saleStatus === "Tertunda" && paymentMethod !== "Tunai") {
      return setFormError("Transaksi tertunda hanya dapat menggunakan metode pembayaran Tunai.");
    }
    if (customerMode === "existing" && !customerId) return setFormError("Pilih pelanggan untuk transaksi ini.");
    if (customerMode === "new" && (!newCustomer.name.trim() || !newCustomer.phone.trim())) {
      return setFormError("Isi nama dan nomor telepon pelanggan baru.");
    }
    if (customerMode === "new" && !/^\d+$/.test(newCustomer.phone)) {
      return setFormError("Nomor telepon hanya boleh berisi angka.");
    }
    if (!cart.length) return setFormError("Tambahkan minimal satu produk.");
    if (
      cart.some(
        (line) =>
          !products.some(
            (product) =>
              product.id === line.productId &&
              product.is_aktif &&
              product.stok >= line.qty,
          ),
      )
    ) {
      return setFormError("Stok produk berubah atau tidak lagi mencukupi.");
    }

    const paid = saleStatus === "Selesai"
      ? paymentMethod === "Tunai" && paidInput ? Number(paidInput) : cartTotal
      : Number(paidInput || 0);
    if (saleStatus === "Tertunda" && (!/^\d+$/.test(paidInput || "0") || paid > cartTotal)) {
      return setFormError(`Pembayaran awal harus di antara Rp 0 dan ${rupiah(cartTotal)}.`);
    }
    if (saleStatus === "Selesai" && paymentMethod === "Tunai" && paidInput && (!/^\d+$/.test(paidInput) || paid < cartTotal)) {
      return setFormError(`Uang diterima minimal ${rupiah(cartTotal)}.`);
    }
    const nextNumber =
      Math.max(0, ...sales.map((sale) => Number(sale.no.replace(/\D/g, "")))) + 1;
    const createdCustomer: SaleCustomer | undefined = customerMode === "new"
      ? {
          id: `CUS-${String(Math.max(0, ...customers.map((customer) => Number(customer.id.replace(/\D/g, "")))) + 1).padStart(3, "0")}`,
          name: newCustomer.name.trim(),
          phone: newCustomer.phone.trim(),
          address: newCustomer.address.trim(),
        }
      : undefined;
    const newSale: Sale = {
      no: `PJ-${String(nextNumber).padStart(5, "0")}`,
      date: new Date().toISOString(),
      customerId: createdCustomer?.id ?? customerId,
      method: paymentMethod,
      status: saleStatus,
      paid,
      lines: cart,
    };
    try {
      const createdSale = await onCreate(newSale, createdCustomer);
      onNotify(`Transaksi ${createdSale.no} berhasil dibuat.`);
      setSelectedNo(createdSale.no);
      setScreen("detail");
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Transaksi gagal disimpan.");
    }
  };

  const selectCustomer = (customer: SaleCustomer) => {
    setCustomerId(customer.id);
    setCustomerQuery(`${customer.name} · ${customer.phone}`);
    setCustomerListOpen(false);
    setHighlightedCustomerIndex(0);
    setFormError("");
  };

  const handleCustomerKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setCustomerListOpen(false);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setCustomerListOpen(true);
      if (!filteredCustomers.length) return;
      setHighlightedCustomerIndex((current) => event.key === "ArrowDown"
        ? (current + 1) % filteredCustomers.length
        : (current - 1 + filteredCustomers.length) % filteredCustomers.length);
      return;
    }
    if (event.key === "Enter" && customerListOpen && filteredCustomers.length) {
      event.preventDefault();
      selectCustomer(filteredCustomers[highlightedCustomerIndex] ?? filteredCustomers[0]);
    }
  };

  const completeSale = async () => {
    if (!selectedSale || selectedSale.method !== "Tunai") {
      setPaymentError("Transaksi tertunda hanya berlaku untuk pembayaran Tunai.");
      return;
    }
    const additional = Number(paymentInput);
    if (!/^\d+$/.test(paymentInput) || additional < amountDue) {
      setPaymentError(`Pembayaran tambahan minimal ${rupiah(amountDue)}.`);
      return;
    }
    try {
      await onComplete(selectedSale.no, additional);
      setPaymentInput("");
      setPaymentError("");
    } catch (error) {
      setPaymentError(error instanceof Error ? error.message : "Transaksi gagal diselesaikan.");
    }
  };

  const exportFilteredSales = () => {
    const rows = [
      [
        "No. transaksi",
        "Tanggal",
        "Pelanggan",
        "Produk",
        "Jumlah item",
        "Total transaksi (Rp)",
        "Sudah dibayar (Rp)",
        "Sisa pembayaran (Rp)",
        "Metode pembayaran",
        "Status",
      ],
      ...filtered.map((sale) => [
        sale.no,
        sale.date,
        customerName(sale.customerId),
        sale.lines.map((line) => `${line.name} (${line.sku}) x ${line.qty}`).join("; "),
        sale.lines.reduce((total, line) => total + line.qty, 0),
        saleTotal(sale),
        sale.paid,
        sale.status === "Tertunda" ? Math.max(0, saleTotal(sale) - sale.paid) : 0,
        sale.method,
        sale.status,
      ]),
    ];
    downloadCsv(rows, "transaksi-penjualan.csv");
  };

  const sortBy = (key: SaleSortKey) => {
    setSaleSort((current) => ({
      key,
      direction: current?.key === key && current.direction === "asc" ? "desc" : "asc",
    }));
    setPage(1);
  };

  const sortHeading = (label: string, key: SaleSortKey) => (
    <th aria-sort={saleSort?.key === key ? saleSort.direction === "asc" ? "ascending" : "descending" : "none"}>
      <button className="sales-sort-heading" type="button" onClick={() => sortBy(key)}>
        {label}<span aria-hidden="true">{saleSort?.key === key ? saleSort.direction === "asc" ? " ↑" : " ↓" : " ↕"}</span>
      </button>
    </th>
  );

  return (
    <div className="content sales-content">
      {screen === "list" && (
        <>
          <div className="page-heading">
            <div>
              <div className="eyebrow">OPERASIONAL TOKO</div>
              <h1>Penjualan</h1>
              <p className="page-description">Catat transaksi dan kelola riwayat pembayaran melalui API.</p>
            </div>
            <button className="primary-button" type="button" onClick={startSale}>
              <Icon name="plus" size={18} /> Transaksi baru
            </button>
          </div>

          <section className="sales-summary-grid" aria-label="Ringkasan penjualan">
            <Summary label="Total transaksi" value={sales.length.toString()} />
            <Summary label="Transaksi selesai" value={completedSales.length.toString()} />
            <Summary label="Tertunda" value={pendingCount.toString()} />
            <Summary
              label="Omzet tercatat"
              value={rupiah(completedSales.reduce((sum, sale) => sum + saleTotal(sale), 0))}
            />
          </section>

          <section className="sales-table-card">
            <div className="sales-toolbar">
              <label className="sales-search">
                <Icon name="search" size={17} />
                <input
                  id="sales-search"
                  placeholder="Cari no. transaksi atau pelanggan"
                  aria-label="Cari transaksi"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setPage(1);
                  }}
                />
              </label>
              <Filter label="Status">
                <select
                  aria-label="Filter status"
                  value={status}
                  onChange={(event) => {
                    setStatus(event.target.value as (typeof statuses)[number]);
                    setPage(1);
                  }}
                >
                  {statuses.map((item) => <option key={item}>{item}</option>)}
                </select>
                <Icon name="down" size={14} />
              </Filter>
              <Filter label="Metode bayar">
                <select
                  aria-label="Filter metode bayar"
                  value={method}
                  onChange={(event) => {
                    setMethod(event.target.value as "Semua metode" | PaymentMethod);
                    setPage(1);
                  }}
                >
                  {["Semua metode", ...methods].map((item) => <option key={item}>{item}</option>)}
                </select>
                <Icon name="down" size={14} />
              </Filter>
              <Filter label="Periode">
                <select
                  aria-label="Filter periode"
                  value={datePeriod}
                  onChange={(event) => {
                    setDatePeriod(event.target.value as (typeof datePeriods)[number]);
                    setPage(1);
                  }}
                >
                  {datePeriods.map((item) => <option key={item}>{item}</option>)}
                </select>
                <Icon name="down" size={14} />
              </Filter>
              {datePeriod === "Rentang tanggal" && <>
                <label className="sales-date-filter">Dari
                  <input aria-label="Tanggal mulai transaksi" type="date" value={startDate} max={endDate} onChange={(event) => { setStartDate(event.target.value); setPage(1); }} />
                </label>
                <label className="sales-date-filter">Sampai
                  <input aria-label="Tanggal akhir transaksi" type="date" value={endDate} min={startDate} onChange={(event) => { setEndDate(event.target.value); setPage(1); }} />
                </label>
              </>}
              <button
                className="outline-button sales-export-button"
                type="button"
                onClick={exportFilteredSales}
                disabled={filtered.length === 0 || invalidDateRange}
              >
                <Icon name="download" size={15} />Ekspor CSV
              </button>
              <span className="sales-result-count">{filtered.length} transaksi</span>
            </div>
            {invalidDateRange && <p className="sales-date-error" role="alert">Tanggal mulai tidak boleh melewati tanggal akhir.</p>}
            <div className="table-wrap">
              <table className="sales-table">
                <thead>
                  <tr>
                    {sortHeading("NO. TRANSAKSI", "no")}{sortHeading("TANGGAL & WAKTU", "date")}{sortHeading("PELANGGAN", "customer")}
                      {sortHeading("ITEM", "qty")}{sortHeading("TOTAL", "total")}{sortHeading("METODE BAYAR", "method")}{sortHeading("STATUS", "status")}
                    <th><span className="sr-only">Aksi</span></th>
                  </tr>
                </thead>
                <tbody>
                    {sortedFiltered.slice((page - 1) * 6, page * 6).map((sale) => (
                    <tr key={sale.no}>
                      <td><button className="text-button sales-id" type="button" onClick={() => { setSelectedNo(sale.no); setScreen("detail"); }}>{sale.no}</button></td>
                      <td className="sales-date">{formatSaleDate(sale.date)}</td>
                      <td className="sales-customer">{customerName(sale.customerId)}</td>
                      <td>{sale.lines.reduce((sum, line) => sum + line.qty, 0)}</td>
                      <td className="sales-amount">{rupiah(saleTotal(sale))}</td>
                      <td>{sale.method}</td>
                      <td><span className={`sales-status ${statusClass[sale.status]}`}><span />{sale.status}</span></td>
                      <td><div className="sales-row-actions"><button type="button" aria-label={`Lihat detail ${sale.no}`} onClick={() => { setSelectedNo(sale.no); setScreen("detail"); }}><Icon name="eye" /></button><button type="button" aria-label={`Lihat nota ${sale.no}`} disabled={sale.status !== "Selesai"} onClick={() => { setSelectedNo(sale.no); setScreen("receipt"); }}><Icon name="receipt" /></button></div></td>
                    </tr>
                  ))}
                  {filtered.length === 0 && <tr><td colSpan={8}><div className="empty-state sales-empty-state"><div className="empty-icon"><Icon name="receipt" size={22} /></div><strong>Transaksi tidak ditemukan</strong><p>Ubah kata pencarian atau filter yang dipilih.</p></div></td></tr>}
                </tbody>
              </table>
            </div>
            <div className="table-footer">
              <span>Menampilkan {filtered.length ? (page - 1) * 6 + 1 : 0}–{Math.min(page * 6, filtered.length)} dari {filtered.length} transaksi</span>
              <div className="pagination">
                <button type="button" className="page-button" aria-label="Halaman sebelumnya" disabled={page === 1} onClick={() => setPage((value) => Math.max(1, value - 1))}><Icon name="chevron" size={15} /></button>
                <button type="button" className="page-button current" disabled>{page}</button>
                <button type="button" className="page-button next-page" aria-label="Halaman berikutnya" disabled={page * 6 >= filtered.length} onClick={() => setPage((value) => value + 1)}><Icon name="chevron" size={15} /></button>
              </div>
            </div>
          </section>
          <footer className="page-footer"><span>BeYou Prestige Apparel</span><span>Data transaksi dari database</span></footer>
        </>
      )}

      {screen === "new" && (
        <>
          <PageHeading eyebrow="TRANSAKSI BARU" title="Catat penjualan" onBack={() => setScreen("list")} />
          <form className="sales-new-grid" onSubmit={submitSale}>
            <section className="sales-product-panel" aria-labelledby="sales-products-title">
              <header className="sales-panel-header">
                <div><h2 id="sales-products-title">Pilih produk</h2><p>Cari produk aktif untuk ditambahkan ke transaksi.</p></div>
                <span className="sales-panel-count">{availableProducts.length} produk</span>
              </header>
              <div className="sales-product-toolbar">
                <label className="sales-search">
                  <Icon name="search" size={17} />
                  <input aria-label="Cari produk" placeholder="Cari nama atau SKU produk" value={productQuery} onChange={(event) => setProductQuery(event.target.value)} />
                </label>
                <label className="sales-product-sort"><span>Urutkan</span><select aria-label="Urutkan produk" value={productSort} onChange={(event) => setProductSort(event.target.value as ProductSortKey)}>{(["Nama A–Z", "Nama Z–A", "Harga terendah", "Harga tertinggi", "Stok terbanyak", "Stok tersedikit"] as const).map((option) => <option key={option}>{option}</option>)}</select></label>
              </div>
              <div className="sales-product-list">
                {availableProducts.map((product) => {
                  const quantityInCart = cart.find((item) => item.productId === product.id)?.qty ?? 0;
                  const remainingStock = product.stok - quantityInCart;
                  return (
                    <button className="sales-product-option" key={product.id} type="button" disabled={remainingStock <= 0} onClick={() => addProduct(product)} aria-label={`Tambah ${product.nama_produk} ke keranjang`}>
                      <span className="sales-product-avatar" aria-hidden="true">{product.nama_produk.slice(0, 1)}</span>
                      <span className="sales-product-info"><strong>{product.nama_produk}</strong><small>{product.sku} · {product.warna} / {product.ukuran}</small></span>
                      <span className="sales-product-price"><strong>{rupiah(product.harga_jual)}</strong><small>{remainingStock > 0 ? `Stok ${remainingStock}` : "Stok habis"}</small></span>
                      <span className="sales-product-add" aria-hidden="true"><Icon name="plus" size={16} /></span>
                    </button>
                  );
                })}
                {availableProducts.length === 0 && <div className="sales-product-empty"><strong>Produk tidak ditemukan</strong><span>Coba kata kunci atau SKU yang lain.</span></div>}
              </div>
            </section>

            <aside className="sales-cart-panel" aria-labelledby="sales-cart-title">
              <header className="sales-panel-header sales-cart-header">
                <div><h2 id="sales-cart-title">Keranjang</h2><p>{cart.reduce((total, item) => total + item.qty, 0)} item dalam transaksi</p></div>
                {cart.length > 0 && <button className="text-button" type="button" onClick={() => { setCart([]); setFormError(""); }}>Kosongkan</button>}
              </header>
              <div className="sales-cart-items">
                {cart.map((item) => {
                  const stock = products.find((product) => product.id === item.productId)?.stok ?? 0;
                  return <div className="sales-cart-item" key={item.productId}>
                    <div className="sales-cart-item-info"><strong>{item.name}</strong><small>{item.color} / {item.size} · {rupiah(item.unitPrice)}</small></div>
                    <div className="sales-cart-item-controls">
                      <input className="sales-quantity" type="number" min="1" max={stock} value={item.qty} aria-label={`Jumlah ${item.name}`} onChange={(event) => changeQuantity(item.productId, Number(event.target.value))} />
                      <button className="text-button" type="button" onClick={() => changeQuantity(item.productId, 0)} aria-label={`Hapus ${item.name}`}>Hapus</button>
                    </div>
                    <strong className="sales-cart-item-total">{rupiah(item.unitPrice * item.qty)}</strong>
                  </div>;
                })}
                {cart.length === 0 && <p className="sales-cart-empty">Belum ada produk. Pilih produk dari daftar untuk memulai.</p>}
              </div>

              <div className="sales-checkout-section">
                <h3>Pelanggan</h3>
                <div className="sales-choice-tabs" role="group" aria-label="Jenis pelanggan">
                  <button type="button" aria-pressed={customerMode === "existing"} className={customerMode === "existing" ? "selected" : ""} onClick={() => { setCustomerMode("existing"); setFormError(""); }}>Pelanggan lama</button>
                  <button type="button" aria-pressed={customerMode === "new"} className={customerMode === "new" ? "selected" : ""} onClick={() => { setCustomerMode("new"); setFormError(""); }}>Pelanggan baru</button>
                </div>
                {customerMode === "existing"
                  ? <div className="form-field sales-customer-picker">
                    <span id="sales-customer-label">Pilih pelanggan <b>*</b></span>
                    <input
                      id="sales-customer-search"
                      aria-labelledby="sales-customer-label"
                      role="combobox"
                      aria-autocomplete="list"
                      aria-expanded={customerListOpen}
                      aria-controls="sales-customer-options"
                      aria-activedescendant={customerListOpen && filteredCustomers[highlightedCustomerIndex] ? `sales-customer-option-${filteredCustomers[highlightedCustomerIndex].id}` : undefined}
                      autoComplete="off"
                      value={customerQuery}
                      placeholder="Ketik nama atau nomor telepon"
                      onFocus={(event) => {
                        if (customerId) event.currentTarget.select();
                        setCustomerListOpen(true);
                      }}
                      onBlur={() => window.setTimeout(() => setCustomerListOpen(false), 120)}
                      onKeyDown={handleCustomerKeyDown}
                      onChange={(event) => {
                        setCustomerQuery(event.target.value);
                        setCustomerId("");
                        setCustomerListOpen(true);
                        setHighlightedCustomerIndex(0);
                        setFormError("");
                      }}
                    />
                    {customerListOpen && <div className="sales-customer-options" id="sales-customer-options" role="listbox" aria-label="Pelanggan terdaftar">
                      {filteredCustomers.length
                        ? filteredCustomers.map((customer, index) => (
                          <button
                            id={`sales-customer-option-${customer.id}`}
                            key={customer.id}
                            type="button"
                            role="option"
                            aria-selected={customer.id === customerId}
                            className={index === highlightedCustomerIndex ? "highlighted" : ""}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => selectCustomer(customer)}
                          >
                            <strong>{customer.name}</strong><small>{customer.phone}</small>
                          </button>
                        ))
                        : <div className="sales-customer-empty">Pelanggan tidak ditemukan.</div>}
                    </div>}
                  </div>
                  : <div className="sales-new-customer-fields">
                    <label className="form-field"><span>Nama pelanggan <b>*</b></span><input value={newCustomer.name} onChange={(event) => setNewCustomer((current) => ({ ...current, name: event.target.value }))} placeholder="Nama lengkap" /></label>
                    <label className="form-field"><span>Nomor telepon <b>*</b></span><input
                        type="tel"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={30}
                        value={newCustomer.phone}
                        onChange={(event) =>
                          setNewCustomer((current) => ({
                            ...current,
                            phone: event.target.value.replace(/\D/g, ""),
                          }))
                        }
                        placeholder="081234567890"
                      /></label>
                    <label className="form-field"><span>Alamat <small>(opsional)</small></span><input value={newCustomer.address} onChange={(event) => setNewCustomer((current) => ({ ...current, address: event.target.value }))} placeholder="Alamat pelanggan" /></label>
                  </div>}
              </div>

              <div className="sales-checkout-section">
                <h3>Metode pembayaran</h3>
                <div className="sales-payment-methods" role="group" aria-label="Metode pembayaran">
                  {methods.map((item) => <button key={item} type="button" aria-pressed={paymentMethod === item} className={paymentMethod === item ? "selected" : ""} onClick={() => {
                    setPaymentMethod(item);
                    if (item !== "Tunai" && saleStatus === "Tertunda") {
                      setSaleStatus("Selesai");
                      setPaidInput("");
                    }
                    setFormError("");
                  }}>{item}</button>)}
                </div>
                <div className="sales-status-select"><span>Status transaksi</span>{(["Selesai", "Tertunda"] as const).map((item) => <button key={item} type="button" disabled={item === "Tertunda" && paymentMethod !== "Tunai"} aria-pressed={saleStatus === item} className={saleStatus === item ? "selected" : ""} onClick={() => { setSaleStatus(item); setFormError(""); }}>{item}</button>)}</div>
                {paymentMethod !== "Tunai" && <small className="sales-pending-hint">Transaksi tertunda hanya tersedia untuk pembayaran Tunai.</small>}
                {saleStatus === "Tertunda"
                  ? <label className="form-field sales-payment-field"><span>Jumlah dibayar saat ini (Rp)</span><input inputMode="numeric" value={paidInput} onChange={(event) => setPaidInput(event.target.value)} placeholder="0" /></label>
                  : paymentMethod === "Tunai" && <label className="form-field sales-payment-field"><span>Uang diterima (Rp)</span><input inputMode="numeric" value={paidInput} onChange={(event) => setPaidInput(event.target.value)} placeholder={String(cartTotal)} /></label>}
              </div>

              <div className="sales-cart-summary">
                <div><span>Subtotal</span><strong>{rupiah(cartTotal)}</strong></div>
                <div className="sales-cart-grand-total"><span>Total transaksi</span><strong>{rupiah(cartTotal)}</strong></div>
              </div>
              {formError && <p className="form-error sales-cart-error" role="alert">{formError}</p>}
              <div className="sales-cart-actions">
                <button className="outline-button" type="button" onClick={() => setScreen("list")}>Batal</button>
                <button className="primary-button" type="submit" disabled={loading}>{loading ? "Menyimpan..." : saleStatus === "Tertunda" ? "Simpan transaksi tertunda" : "Simpan transaksi"}</button>
              </div>
            </aside>
          </form>
        </>
      )}

      {screen === "detail" && selectedSale && (
        <>
          <PageHeading eyebrow={selectedSale.no} title="Detail transaksi" onBack={() => setScreen("list")} />
          <section className="sales-detail-card">
            <div className="sales-detail-actions">
              {selectedSale.status === "Tertunda" && <button className="primary-button" type="button" onClick={() => { setPaymentInput(String(amountDue)); setPaymentError(""); }}>Selesaikan pembayaran</button>}
              {selectedSale.status !== "Dibatalkan" && <button className="danger-button" type="button" onClick={() => setCancelPrompt(true)}>Batalkan transaksi</button>}
              <button className="outline-button" type="button" disabled={selectedSale.status !== "Selesai"} onClick={() => setScreen("receipt")}>Lihat nota</button>
            </div>
            <div className="sales-detail-list">
              <Detail label="Status"><span className={`sales-status ${statusClass[selectedSale.status]}`}><span />{selectedSale.status}</span></Detail>
              <Detail label="Tanggal penjualan">{formatSaleDate(selectedSale.date)}</Detail>
              <Detail label="Pelanggan">{customerName(selectedSale.customerId)}</Detail>
              <Detail label="Metode bayar">{selectedSale.method}</Detail>
            </div>
            <div className="table-wrap">
              <table className="sales-table"><thead><tr><th>PRODUK</th><th>SKU</th><th>HARGA</th><th>QTY</th><th>SUBTOTAL</th></tr></thead>
                <tbody>{selectedSale.lines.map((line) => <tr key={line.productId}><td>{line.name}<small className="sales-subtitle">{line.color} / {line.size}</small></td><td>{line.sku}</td><td>{rupiah(line.unitPrice)}</td><td>{line.qty}</td><td>{rupiah(line.unitPrice * line.qty)}</td></tr>)}</tbody>
              </table>
            </div>
            <div className="sales-payment-summary">
              <Detail label="Total">{rupiah(saleTotal(selectedSale))}</Detail>
              <Detail label="Jumlah dibayar">{rupiah(selectedSale.paid)}</Detail>
              {selectedSale.status === "Tertunda" && <Detail label="Sisa pembayaran">{rupiah(amountDue)}</Detail>}
              {selectedSale.status === "Selesai" && <Detail label="Kembalian">{rupiah(Math.max(0, selectedSale.paid - saleTotal(selectedSale)))}</Detail>}
            </div>
            {selectedSale.status === "Tertunda" && paymentInput !== "" && (
              <div className="sales-complete-panel">
                <label className="form-field"><span>Pembayaran diterima sekarang (Rp)</span><input inputMode="numeric" value={paymentInput} onChange={(event) => setPaymentInput(event.target.value)} /></label>
                {paymentError && <p className="form-error" role="alert">{paymentError}</p>}
                <button className="primary-button" type="button" onClick={() => void completeSale()}>Tandai selesai</button>
              </div>
            )}
          </section>
          {cancelPrompt && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCancelPrompt(false); }}><section className="product-modal sales-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="cancel-title"><div className="modal-header"><div><div className="eyebrow">KONFIRMASI</div><h2 id="cancel-title">Batalkan transaksi?</h2><p>Stok produk pada transaksi ini akan dikembalikan.</p></div><button className="icon-button modal-close" type="button" aria-label="Tutup" onClick={() => setCancelPrompt(false)}><Icon name="close" /></button></div><div className="modal-footer"><span /><div><button className="outline-button" type="button" onClick={() => setCancelPrompt(false)}>Kembali</button><button className="danger-button" type="button" onClick={() => { void onCancel(selectedSale.no).catch((error) => setPaymentError(error instanceof Error ? error.message : "Transaksi gagal dibatalkan.")); setCancelPrompt(false); }}>Batalkan transaksi</button></div></div></section></div>}
        </>
      )}

      {screen === "receipt" && selectedSale && (
        <section className="sales-receipt">
          <PageHeading eyebrow="NOTA PENJUALAN" title={selectedSale.no} onBack={() => setScreen("detail")} />
          <div className="sales-receipt-body">
            <header className="sales-receipt-header"><h2>BeYou Prestige Apparel</h2><p>Nota penjualan pelanggan</p></header>
            <div className="sales-receipt-meta">
              <Detail label="No. transaksi">{selectedSale.no}</Detail><Detail label="Tanggal">{formatSaleDate(selectedSale.date)}</Detail><Detail label="Pelanggan">{customerName(selectedSale.customerId)}</Detail><Detail label="Metode pembayaran">{selectedSale.method}</Detail>
            </div>
            <div className="table-wrap sales-receipt-items"><table className="sales-table"><thead><tr><th>PRODUK</th><th>QTY</th><th>SUBTOTAL</th></tr></thead><tbody>{selectedSale.lines.map((line) => <tr key={line.productId}><td>{line.name}<small className="sales-subtitle">{line.color} / {line.size}</small></td><td>{line.qty}</td><td>{rupiah(line.qty * line.unitPrice)}</td></tr>)}</tbody></table></div>
            <div className="sales-receipt-summary">
              <div><span>Total transaksi</span><strong>{rupiah(saleTotal(selectedSale))}</strong></div>
              <div><span>{selectedSale.method === "Tunai" ? "Uang diterima" : "Total dibayar"} · {selectedSale.method}</span><strong>{rupiah(selectedSale.paid)}</strong></div>
              {selectedSale.method === "Tunai" && <div className="sales-receipt-change"><span>Kembalian</span><strong>{rupiah(Math.max(0, selectedSale.paid - saleTotal(selectedSale)))}</strong></div>}
            </div>
            <div className="sales-form-actions no-print"><button className="outline-button" type="button" onClick={() => setScreen("detail")}>Kembali</button><button className="primary-button" type="button" onClick={() => window.print()}>Cetak nota</button></div>
          </div>
        </section>
      )}
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return <article className="sales-summary-card"><span>{label}</span><strong>{value}</strong><small>Data dari database</small></article>;
}

function Filter({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="sales-filter"><label>{label}</label>{children}</div>;
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><span>{label}</span><strong>{children}</strong></div>;
}

function PageHeading({ eyebrow, title, onBack }: { eyebrow: string; title: string; onBack: () => void }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1></div><button className="outline-button" type="button" onClick={onBack}>Kembali</button></div>;
}

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    down: <path d="m7 10 5 5 5-5" />,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    download: <><path d="M12 3v12m0 0 4-4m-4 4-4-4" /><path d="M4 17v4h16v-4" /></>,
    receipt: <><path d="M4 3h16v18l-3-2-3 2-4-2-3 2-3-2V3Z" /><path d="M8 8h8M8 12h8M8 16h4" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="2.8" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] ?? paths.receipt}</svg>;
}
