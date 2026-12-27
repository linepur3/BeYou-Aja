import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import DashboardScreen from "./DashboardScreen";
import SalesScreen from "./SalesScreen";
import ReportsScreen from "./ReportsScreen";
import CustomersScreen from "./CustomersScreen";
import UsersScreen from "./UsersScreen";
import Icon from "../components/Icon";
import ProductGlyph from "../components/ProductGlyph";
import StatusFilter from "../components/StatusFilter";
import ProductDetailScreen from "./ProductDetailScreen";
import { formatRupiah } from "../utils/format";
import { type Sale, type SaleCustomer } from "../utils/salesData";
import { getSales, updateSaleStatus } from "../api/salesApi";
import { createCustomer, deleteCustomer, getCustomers, updateCustomer } from "../api/customerApi";
import { createProduct as createApiProduct, deleteProduct, getProducts, updateProduct as updateApiProduct, updateProductStatus, type Product } from "../api/productApi";
import { downloadCsv } from "../utils/csv";
import type { AuthUser } from "../api/authApi";

type ProductForm = Omit<Product, "id">;
type DashboardScreen = "dashboard" | "products" | "product-detail" | "customers" | "sales" | "reports" | "users";

const getScreenFromUrl = (): DashboardScreen => {
  const screen = new URLSearchParams(window.location.search).get("screen");
  return ["dashboard", "products", "product-detail", "customers", "sales", "reports", "users"].includes(screen ?? "")
    ? screen as DashboardScreen
    : "dashboard";
};

const emptyForm: ProductForm = {
  sku: "",
  nama_produk: "",
  kategori: "Kaos",
  warna: "",
  ukuran: "M",
  harga_jual: 0,
  stok: 0,
  is_aktif: true,
};

const productColorOptions = ["Hitam", "Putih", "Abu-abu", "Navy", "Cream", "Olive", "Sand"];

const suggestProductSku = (form: ProductForm) => {
  const model = form.nama_produk.trim().split(/\s+/).filter(Boolean).map((word) => word[0]).join("").slice(0, 3);
  const color = form.warna.trim().replace(/[^a-zA-Z0-9]/g, "").slice(0, 3);
  const size = form.ukuran === "All Size" ? "ALL" : form.ukuran.trim();
  return model && color && size ? `${model}-${color}-${size}`.toUpperCase() : "";
};

const parseIntegerInput = (value: string) => {
  const normalized = value.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  return normalized === "" ? 0 : Number(normalized);
};


export default function AdminDashboard({ user, onLogout, onUserUpdated }: { user: AuthUser; onLogout: () => void; onUserUpdated: (user: AuthUser) => void }) {
  const [screen, setScreen] = useState<DashboardScreen>(getScreenFromUrl);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarTooltip, setSidebarTooltip] = useState<{ label: string; left: number; top: number } | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [productApiError, setProductApiError] = useState<string | null>(null);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(() => new URLSearchParams(window.location.search).get("productId"));
  const [customers, setCustomers] = useState<SaleCustomer[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(true);
  const [customerApiError, setCustomerApiError] = useState<string | null>(null);
  const [sales, setSales] = useState<Sale[]>([]);
  const [loadingSales, setLoadingSales] = useState(true);
  const [salesApiError, setSalesApiError] = useState<string | null>(null);
  const [pendingSaleNo, setPendingSaleNo] = useState<string>();
  const [query, setQuery] = useState("");
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [category, setCategory] = useState("Semua kategori");
  const [status, setStatus] = useState("Semua status");
  const [stock, setStock] = useState("Semua stok");
  const [color, setColor] = useState("Semua warna");
  const [size, setSize] = useState("Semua ukuran");
  const [productSort, setProductSort] = useState<{ key: keyof Product; direction: "asc" | "desc" } | null>(null);
  const [page, setPage] = useState(1);
  const [productViewMode, setProductViewMode] = useState<"list" | "grid">("list");
  const [modalOpen, setModalOpen] = useState(false);
  const [productDeleteRequest, setProductDeleteRequest] = useState<{ ids: string[]; bulk: boolean } | null>(null);
  const [productEditConfirmationOpen, setProductEditConfirmationOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductForm>(emptyForm);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const imageReadId = useRef(0);
  const [formError, setFormError] = useState("");
  const [savingProduct, setSavingProduct] = useState(false);
  const [productUploadProgress, setProductUploadProgress] = useState<number | null>(null);
  const [toast, setToast] = useState("");
  const selectedProduct = products.find((product) => product.id === selectedProductId);
  const skuSuggestion = suggestProductSku(form);

  const filteredProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return products.filter((product) => {
      const matchesQuery = !normalizedQuery || [product.nama_produk, product.sku, product.warna, product.kategori].some((value) => value.toLowerCase().includes(normalizedQuery));
      const matchesCategory = category === "Semua kategori" || product.kategori === category;
      const matchesStatus = status === "Semua status" || (status === "Aktif" ? product.is_aktif : !product.is_aktif);
      const matchesStock = stock === "Semua stok" || (stock === "Stok tersedia" ? product.stok > 0 : stock === "Stok menipis" ? product.stok > 0 && product.stok <= 5 : product.stok === 0);
      const matchesColor = color === "Semua warna" || product.warna === color;
      const matchesSize = size === "Semua ukuran" || product.ukuran === size;
      return matchesQuery && matchesCategory && matchesStatus && matchesStock && matchesColor && matchesSize;
    });
  }, [products, query, category, status, stock, color, size]);

  const sortedProducts = useMemo(() => {
    if (!productSort) return filteredProducts;
    const direction = productSort.direction === "asc" ? 1 : -1;
    return [...filteredProducts].sort((left, right) => {
      const leftValue = left[productSort.key];
      const rightValue = right[productSort.key];
      const comparison = typeof leftValue === "number" && typeof rightValue === "number"
        ? leftValue - rightValue
        : String(leftValue).localeCompare(String(rightValue), "id");
      return comparison * direction;
    });
  }, [filteredProducts, productSort]);

  const pageSize = 6;
  const totalPages = Math.max(1, Math.ceil(sortedProducts.length / pageSize));
  const visibleProducts = sortedProducts.slice((page - 1) * pageSize, page * pageSize);
  const allVisibleProductsSelected = visibleProducts.length > 0 &&
    visibleProducts.every((product) => selectedProductIds.includes(product.id));
  const requestedProducts = products.filter((product) => productDeleteRequest?.ids.includes(product.id));
  const lowStockCount = products.filter((product) => product.stok > 0 && product.stok <= 5).length;
  const outOfStockCount = products.filter((product) => product.stok === 0).length;
  const totalStock = products.reduce((total, product) => total + product.stok, 0);

  useEffect(() => {
    const syncScreenFromUrl = () => {
      setScreen(getScreenFromUrl());
      setSelectedProductId(new URLSearchParams(window.location.search).get("productId"));
    };
    window.addEventListener("popstate", syncScreenFromUrl);
    return () => window.removeEventListener("popstate", syncScreenFromUrl);
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (screen === "dashboard") url.searchParams.delete("screen");
    else url.searchParams.set("screen", screen);
    if (screen === "product-detail" && selectedProductId) url.searchParams.set("productId", selectedProductId);
    else url.searchParams.delete("productId");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }, [screen, selectedProductId]);

  const sortBy = (key: keyof Product) => {
    setProductSort((current) => ({
      key,
      direction: current?.key === key && current.direction === "asc" ? "desc" : "asc",
    }));
    setPage(1);
  };

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 3500);
  };

  const showSidebarTooltip = (label: string, target: HTMLButtonElement) => {
    if (!sidebarCollapsed || window.innerWidth <= 760) return;
    const bounds = target.getBoundingClientRect();
    const tooltipWidth = Math.min(220, label.length * 7 + 20);
    const centeredLeft = bounds.left + bounds.width / 2;
    const left = Math.max(
      tooltipWidth / 2 + 8,
      Math.min(window.innerWidth - tooltipWidth / 2 - 8, centeredLeft),
    );
    setSidebarTooltip({ label, left, top: bounds.top - 8 });
  };

  useEffect(() => {
    let active = true;
    getProducts()
      .then((loadedProducts) => {
        if (!active) return;
        setProducts(loadedProducts);
        setProductApiError(null);
      })
      .catch((error: unknown) => {
        if (active) {
          setProductApiError(error instanceof Error ? error.message : "Produk gagal dimuat dari API.");
        }
      })
      .finally(() => {
        if (active) setLoadingProducts(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const reloadProducts = async () => {
    setLoadingProducts(true);
    try {
      setProducts(await getProducts());
      setProductApiError(null);
    } catch (error) {
      setProductApiError(error instanceof Error ? error.message : "Produk gagal dimuat dari API.");
    } finally {
      setLoadingProducts(false);
    }
  };

  useEffect(() => {
    let active = true;
    getCustomers()
      .then((loadedCustomers) => {
        if (!active) return;
        setCustomers(loadedCustomers);
        setCustomerApiError(null);
      })
      .catch((error: unknown) => {
        if (active) setCustomerApiError(error instanceof Error ? error.message : "Pelanggan gagal dimuat dari API.");
      })
      .finally(() => {
        if (active) setLoadingCustomers(false);
      });
    return () => { active = false; };
  }, []);

  const reloadCustomers = async () => {
    setLoadingCustomers(true);
    try {
      setCustomers(await getCustomers());
      setCustomerApiError(null);
    } catch (error) {
      setCustomerApiError(error instanceof Error ? error.message : "Pelanggan gagal dimuat dari API.");
    } finally {
      setLoadingCustomers(false);
    }
  };

  const reloadSales = async () => {
    setLoadingSales(true);
    try {
      setSales(await getSales(products));
      setSalesApiError(null);
    } catch (error) {
      setSalesApiError(error instanceof Error ? error.message : "Penjualan gagal dimuat dari API.");
    } finally {
      setLoadingSales(false);
    }
  };

  useEffect(() => {
    if (products.length === 0) return;
    void reloadSales();
  }, [products]);

  const saveCustomer = async (customer: Omit<SaleCustomer, "id">, id?: string) => {
    if (id) {
      await updateCustomer(id, customer);
      await reloadCustomers();
      notify("Data pelanggan diperbarui.");
      return;
    }
    await createCustomer(customer);
    await reloadCustomers();
    notify("Pelanggan berhasil ditambahkan.");
  };

  const deleteCustomers = async (customerIds: string[]) => {
    if (customerIds.length === 0) return;

    const results = await Promise.allSettled(
      customerIds.map((id) => deleteCustomer(id)),
    );
    const deletedCount = results.filter((result) => result.status === "fulfilled").length;
    const firstFailure = results.find((result) => result.status === "rejected");

    await reloadCustomers();

    if (firstFailure?.status === "rejected") {
      const message = firstFailure.reason instanceof Error
        ? firstFailure.reason.message
        : "Sebagian pelanggan gagal dihapus.";
      notify(
        deletedCount > 0
          ? `${deletedCount} pelanggan berhasil dihapus. ${message}`
          : message,
      );
      return;
    }

    notify(
      deletedCount === 1
        ? "Pelanggan berhasil dihapus."
        : `${deletedCount} pelanggan berhasil dihapus.`,
    );
  };

  const cancelSale = async (no: string) => {
    const sale = sales.find((item) => item.no === no);
    if (!sale?.id || sale.status === "Dibatalkan") return;
    await updateSaleStatus(sale.id, "Dibatalkan");
    await Promise.all([reloadSales(), reloadProducts()]);
    notify(`Transaksi ${no} dibatalkan.`);
  };

  const openCreate = () => {
    imageReadId.current += 1;
    setEditing(null);
    setForm(emptyForm);
    setImagePreview(null);
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (product: Product) => {
    imageReadId.current += 1;
    setEditing(product);
    setForm({ sku: product.sku, nama_produk: product.nama_produk, kategori: product.kategori, warna: product.warna, ukuran: product.ukuran, harga_jual: product.harga_jual, stok: product.stok, is_aktif: product.is_aktif });
    setImagePreview(product.gambar_url ?? null);
    setFormError("");
    setModalOpen(true);
  };

  const closeProductModal = () => {
    imageReadId.current += 1;
    setModalOpen(false);
    setProductEditConfirmationOpen(false);
    setImagePreview(null);
    setProductUploadProgress(null);
  };

  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    const readId = ++imageReadId.current;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setFormError("Pilih gambar berformat JPG, PNG, atau WebP.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setFormError("Ukuran gambar maksimal 2 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (readId !== imageReadId.current) return;
      if (typeof reader.result !== "string") {
        setFormError("Gambar tidak dapat dibaca. Coba pilih file lain.");
        return;
      }
      setImagePreview(reader.result);
      setFormError("");
    };
    reader.onerror = () => {
      if (readId === imageReadId.current) setFormError("Gambar tidak dapat dibaca. Coba pilih file lain.");
    };
    reader.readAsDataURL(file);
  };

  const openProductDetail = (product: Product) => {
    setSelectedProductId(product.id);
    setScreen("product-detail");
  };

  const openSaleFromProduct = (saleNo: string) => {
    setPendingSaleNo(saleNo);
    setScreen("sales");
  };

  const persistProduct = async () => {
    setSavingProduct(true);
    setProductUploadProgress(null);
    setFormError("");

    const fields = {
      sku: form.sku.trim().toUpperCase(),
      nama_produk: form.nama_produk.trim(),
      kategori: form.kategori,
      warna: form.warna.trim(),
      ukuran: form.ukuran.trim(),
      gambar_url: imagePreview,
      harga_jual: form.harga_jual,
    };

    try {
      let savedProduct: Product;

      if (editing) {
        savedProduct = await updateApiProduct(editing.id, fields, {
          onUploadProgress: (progress) => setProductUploadProgress(progress.percentage ?? null),
        });

        if (form.is_aktif !== editing.is_aktif) {
          savedProduct = await updateProductStatus(
            editing.id,
            form.is_aktif
          );
        }

        setProducts((current) =>
          current.map((product) =>
            product.id === savedProduct.id ? savedProduct : product
          )
        );

        notify("Perubahan produk berhasil disimpan.");
      } else {
        savedProduct = await createApiProduct({
          ...fields,
          stok: form.stok,
        }, {
          onUploadProgress: (progress) => setProductUploadProgress(progress.percentage ?? null),
        });

        if (!form.is_aktif) {
          savedProduct = await updateProductStatus(
            savedProduct.id,
            false
          );
        }

        setProducts((current) => [savedProduct, ...current]);
        setPage(1);

        notify("Produk berhasil ditambahkan.");
      }

      setProductApiError(null);
      closeProductModal();

    } catch (error) {
      setProductEditConfirmationOpen(false);

      setFormError(
        error instanceof Error
          ? error.message
          : "Produk gagal disimpan ke server."
      );

    } finally {
      setSavingProduct(false);
      setProductUploadProgress(null);
    }
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const sku = form.sku.trim().toUpperCase();
    const name = form.nama_produk.trim();

    if (
      !sku ||
      !name ||
      !form.kategori ||
      !form.warna.trim() ||
      !form.ukuran.trim()
    ) {
      setFormError("Lengkapi semua informasi produk yang wajib diisi.");
      return;
    }

    if (
      !Number.isInteger(form.harga_jual) ||
      form.harga_jual < 0 ||
      (!editing && (!Number.isInteger(form.stok) || form.stok < 0))
    ) {
      setFormError(editing ? "Harga harus berupa bilangan bulat minimal 0." : "Harga dan stok awal harus berupa bilangan bulat minimal 0.");
      return;
    }

    setFormError("");

    if (editing) {
      setProductEditConfirmationOpen(true);
      return;
    }

    await persistProduct();
  };

  const toggleStatus = async (product: Product) => {
    try {
      const updatedProduct = await updateProductStatus(product.id, !product.is_aktif);
      setProducts((current) => current.map((item) => item.id === product.id ? updatedProduct : item));
      notify(
        updatedProduct.is_aktif
          ? `${product.nama_produk} berhasil diaktifkan.`
          : `${product.nama_produk} berhasil dinonaktifkan.`
      );
      setProductApiError(null);
      if (product.is_aktif) {
        setSelectedProductIds((current) => current.filter((id) => id !== product.id));
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Status produk gagal diubah.";
      setProductApiError(message);
      notify(message);
    }
  };

  const confirmProductDeletion = async () => {
    if (!productDeleteRequest || requestedProducts.length === 0) return;

    const requestedIds = requestedProducts.map((product) => product.id);
    setProductApiError(null);

    const results = await Promise.allSettled(
      requestedIds.map((id) => deleteProduct(id)),
    );

    const deletedIds = requestedIds.filter((_, index) => results[index].status === "fulfilled");
    const failedResults = results.filter(
      (result): result is PromiseRejectedResult => result.status === "rejected",
    );

    if (deletedIds.length > 0) {
      setProducts((current) => current.filter((product) => !deletedIds.includes(product.id)));
      setSelectedProductIds((current) => current.filter((id) => !deletedIds.includes(id)));
    }

    setPage(1);
    setProductDeleteRequest(null);

    if (failedResults.length === 0) {
      notify(
        deletedIds.length === 1
          ? "Produk berhasil dihapus."
          : `${deletedIds.length} produk berhasil dihapus.`,
      );
      return;
    }

    const firstError = failedResults[0].reason;
    const message = firstError instanceof Error
      ? firstError.message
      : "Sebagian produk gagal dihapus.";

    let refreshError = "";
    try {
      setProducts(await getProducts());
    } catch (reloadError) {
      refreshError = reloadError instanceof Error
        ? ` ${reloadError.message}`
        : " Daftar produk gagal dimuat ulang.";
    }

    setProductApiError(
      `${message} ${failedResults.length} produk gagal dihapus. Produk yang berhasil dihapus sudah dikeluarkan dari daftar.${refreshError}`,
    );
    notify(
      deletedIds.length > 0
        ? `${deletedIds.length} produk dihapus, ${failedResults.length} gagal.`
        : "Produk gagal dihapus.",
    );
  };

  const resetFilters = () => {
    setQuery("");
    setCategory("Semua kategori");
    setStatus("Semua status");
    setStock("Semua stok");
    setColor("Semua warna");
    setSize("Semua ukuran");
    setPage(1);
  };

  const sortHeading = (label: string, key: keyof Product) => (
    <th aria-sort={productSort?.key === key ? productSort.direction === "asc" ? "ascending" : "descending" : "none"}>
      <button className="sortable-heading" type="button" onClick={() => sortBy(key)}>
        {label}<span aria-hidden="true">{productSort?.key === key ? productSort.direction === "asc" ? " ↑" : " ↓" : " ↕"}</span>
      </button>
    </th>
  );

  return (
    <div className="app-shell">
      {menuOpen && <button className="sidebar-overlay" type="button" aria-label="Tutup menu" onClick={() => setMenuOpen(false)} />}
      <aside className={"sidebar" + (menuOpen ? " sidebar-open" : "") + (sidebarCollapsed ? " sidebar-collapsed" : "")}>
        <div className="sidebar-brand-row">
          <div className="brand">
            <span className="brand-mark"><Icon name="tag" size={19} /></span>
            <span className="brand-copy"><strong>BeYou</strong><small>Prestige Apparel</small></span>
          </div>
          <button
            className="sidebar-toggle"
            type="button"
            aria-label={sidebarCollapsed ? "Lebarkan sidebar" : "Ciutkan sidebar"}
            aria-expanded={!sidebarCollapsed}
            onClick={() => {
              setSidebarTooltip(null);
              setSidebarCollapsed((collapsed) => !collapsed);
            }}
          >
            <Icon name="chevron" size={16} />
          </button>
        </div>

        <div className="sidebar-label">MENU UTAMA</div>
        <nav className="side-nav" aria-label="Navigasi utama" onClick={() => setMenuOpen(false)}>
          <button className={"nav-item" + (screen === "dashboard" ? " active" : "")} type="button" aria-label="Dashboard" onMouseEnter={(event) => showSidebarTooltip("Dashboard", event.currentTarget)} onMouseLeave={() => setSidebarTooltip(null)} onFocus={(event) => showSidebarTooltip("Dashboard", event.currentTarget)} onBlur={() => setSidebarTooltip(null)} onClick={() => setScreen("dashboard")}><Icon name="grid" /><span>Dashboard</span>{screen === "dashboard" && <span className="nav-indicator" />}</button>
          <button className={"nav-item" + (screen === "products" || screen === "product-detail" ? " active" : "")} aria-label="Pengelolaan Produk" onMouseEnter={(event) => showSidebarTooltip("Pengelolaan Produk", event.currentTarget)} onMouseLeave={() => setSidebarTooltip(null)} onFocus={(event) => showSidebarTooltip("Pengelolaan Produk", event.currentTarget)} onBlur={() => setSidebarTooltip(null)} aria-current={screen === "products" || screen === "product-detail" ? "page" : undefined} type="button" onClick={() => setScreen("products")}><Icon name="box" /><span>Pengelolaan Produk</span>{(screen === "products" || screen === "product-detail") && <span className="nav-indicator" />}</button>
          <button className={"nav-item" + (screen === "customers" ? " active" : "")} aria-label="Pelanggan" onMouseEnter={(event) => showSidebarTooltip("Pelanggan", event.currentTarget)} onMouseLeave={() => setSidebarTooltip(null)} onFocus={(event) => showSidebarTooltip("Pelanggan", event.currentTarget)} onBlur={() => setSidebarTooltip(null)} type="button" onClick={() => setScreen("customers")} aria-current={screen === "customers" ? "page" : undefined}><Icon name="users" /><span>Pelanggan</span>{screen === "customers" && <span className="nav-indicator" />}</button>
          <button className={"nav-item" + (screen === "sales" ? " active" : "")} aria-label="Penjualan" onMouseEnter={(event) => showSidebarTooltip("Penjualan", event.currentTarget)} onMouseLeave={() => setSidebarTooltip(null)} onFocus={(event) => showSidebarTooltip("Penjualan", event.currentTarget)} onBlur={() => setSidebarTooltip(null)} type="button" onClick={() => setScreen("sales")} aria-current={screen === "sales" ? "page" : undefined}><Icon name="receipt" /><span>Penjualan</span>{screen === "sales" && <span className="nav-indicator" />}</button>
          <button className={"nav-item" + (screen === "reports" ? " active" : "")} aria-label="Laporan Penjualan" onMouseEnter={(event) => showSidebarTooltip("Laporan Penjualan", event.currentTarget)} onMouseLeave={() => setSidebarTooltip(null)} onFocus={(event) => showSidebarTooltip("Laporan Penjualan", event.currentTarget)} onBlur={() => setSidebarTooltip(null)} type="button" onClick={() => setScreen("reports")} aria-current={screen === "reports" ? "page" : undefined}><Icon name="chart" /><span>Laporan Penjualan</span>{screen === "reports" && <span className="nav-indicator" />}</button>
          <button className={"nav-item" + (screen === "users" ? " active" : "")} aria-label="Pengguna" onMouseEnter={(event) => showSidebarTooltip("Pengguna", event.currentTarget)} onMouseLeave={() => setSidebarTooltip(null)} onFocus={(event) => showSidebarTooltip("Pengguna", event.currentTarget)} onBlur={() => setSidebarTooltip(null)} type="button" onClick={() => setScreen("users")} aria-current={screen === "users" ? "page" : undefined}><Icon name="user-circle" /><span>Pengguna</span>{screen === "users" && <span className="nav-indicator" />}</button>
        </nav>

        <div className="sidebar-bottom">
          <div className="profile">
            <div className="avatar">{user.nama_lengkap.slice(0, 2).toUpperCase()}</div>
            <div className="profile-copy"><strong>{user.nama_lengkap}</strong><span>Admin</span></div>
          </div>
          <p className="sidebar-footnote">Beyou Prestige Apparel</p>
        </div>
      </aside>
      {sidebarCollapsed && sidebarTooltip && window.innerWidth > 760 && <div className="sidebar-tooltip" style={{ left: sidebarTooltip.left, top: sidebarTooltip.top }} role="tooltip">{sidebarTooltip.label}</div>}

      <main className="main-area" id="produk">
        <header className="topbar">
          <button className="icon-button mobile-menu-button" type="button" aria-label={menuOpen ? "Tutup menu" : "Buka menu"} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}><Icon name={menuOpen ? "close" : "menu"} size={19} /></button>
          <div className="breadcrumbs"><span>BeYou</span><Icon name="chevron" size={14} /><strong>{screen === "dashboard" ? "Dashboard" : screen === "customers" ? "Pelanggan" : screen === "sales" ? "Penjualan" : screen === "reports" ? "Laporan Penjualan" : screen === "users" ? "Pengguna" : screen === "product-detail" ? "Detail Produk" : "Pengelolaan Produk"}</strong></div>
          <div className="topbar-actions">
            <span className="today-label">{new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short", year: "numeric" })}</span>
            <button className="icon-button" type="button" aria-label={screen === "customers" ? "Fokus ke pencarian pelanggan" : "Fokus ke pencarian"} onClick={() => document.getElementById(screen === "customers" ? "customer-search" : screen === "sales" ? "sales-search" : screen === "reports" ? "reports-period" : "product-search")?.focus()}><Icon name="search" size={18} /></button>
            <button className="icon-button notification-button" type="button" aria-label="Notifikasi" onClick={() => notify("Tidak ada notifikasi baru.")}><Icon name="bell" size={19} /><span /></button>
            <button className="icon-button topbar-logout" type="button" aria-label="Keluar dari akun" title="Keluar dari akun" onClick={onLogout}><Icon name="logout" size={18} /></button>
          </div>
        </header>

        {productApiError && <div className="storage-notice" role="alert">
          <div><strong>Masalah koneksi produk</strong><span>{productApiError}</span></div>
          <button type="button" onClick={() => void reloadProducts()}>Coba lagi</button>
        </div>}
        {customerApiError && <div className="storage-notice" role="alert">
          <div><strong>Masalah koneksi pelanggan</strong><span>{customerApiError}</span></div>
          <button type="button" onClick={() => void reloadCustomers()}>Coba lagi</button>
        </div>}
        {salesApiError && <div className="storage-notice" role="alert">
          <div><strong>Masalah koneksi penjualan</strong><span>{salesApiError}</span></div>
          <button type="button" onClick={() => void reloadSales()}>Coba lagi</button>
        </div>}

        {screen === "dashboard" ? <DashboardScreen onOpenProducts={() => setScreen("products")} onOpenSales={() => setScreen("sales")} products={products} loadingProducts={loadingProducts} sales={sales} /> : screen === "customers" ? <CustomersScreen customers={customers} sales={sales} loading={loadingCustomers} onSave={saveCustomer} onDelete={deleteCustomers} /> : screen === "sales" ? <SalesScreen customers={customers} sales={sales} loading={loadingSales} onCancel={cancelSale} initialSelectedNo={pendingSaleNo} onInitialSelectionHandled={() => setPendingSaleNo(undefined)} /> : screen === "reports" ? <ReportsScreen sales={sales} /> : screen === "users" ? <UsersScreen currentUserId={user.id_pengguna} onUserUpdated={onUserUpdated} /> : screen === "product-detail" && selectedProduct ? <ProductDetailScreen product={selectedProduct} image={selectedProduct.gambar_url ?? undefined} sales={sales} onBack={() => setScreen("products")} onEdit={() => openEdit(selectedProduct)} onOpenSale={openSaleFromProduct} onStockUpdated={(updatedProduct) => { setProducts((current) => current.map((item) => item.id === updatedProduct.id ? updatedProduct : item)); setProductApiError(null); notify("Stok dan riwayat produk berhasil diperbarui."); }} /> : <div className="content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">KATALOG</div>
              <h1>Pengelolaan Produk</h1>
              <p className="page-description">Kelola informasi produk, harga jual, dan ketersediaan stok.</p>
            </div>
            <button className="primary-button" onClick={openCreate} type="button"><Icon name="plus" size={18} />Tambah produk</button>
          </div>

          <section className="summary-grid" aria-label="Ringkasan produk">
            <article className="summary-card">
              <div className="summary-top"><span>Total produk</span><span className="summary-icon blue"><Icon name="box" size={18} /></span></div>
              <div className="summary-value">{products.length.toLocaleString("id-ID")}</div>
              <div className="summary-foot"><span className="foot-neutral">Seluruh katalog</span></div>
            </article>
            <article className="summary-card">
              <div className="summary-top"><span>Total stok</span><span className="summary-icon green"><Icon name="package" size={18} /></span></div>
              <div className="summary-value">{totalStock.toLocaleString("id-ID")} pcs</div>
              <div className="summary-foot"><span className="foot-green"><span className="mini-dot" />Unit di seluruh katalog</span></div>
            </article>
            <article className="summary-card">
              <div className="summary-top"><span>Stok menipis</span><span className="summary-icon amber"><Icon name="package" size={18} /></span></div>
              <div className="summary-value">{lowStockCount.toLocaleString("id-ID")}</div>
              <div className="summary-foot"><span className="foot-amber">Stok 1–5 unit</span></div>
            </article>
            <article className="summary-card">
              <div className="summary-top"><span>Stok habis</span><span className="summary-icon red"><Icon name="box" size={18} /></span></div>
              <div className="summary-value">{outOfStockCount.toLocaleString("id-ID")}</div>
              <div className="summary-foot"><span className="foot-red">Perlu pengisian stok</span></div>
            </article>
          </section>

          <section className="product-panel">
            <div className="panel-heading">
              <div>
                <h2>Daftar produk</h2>
                <p>Informasi produk dan status ketersediaan di toko.</p>
              </div>
              <button className="outline-button export-button" type="button" disabled={filteredProducts.length === 0} onClick={() => {
                const headers = ["SKU", "Nama Produk", "Kategori", "Warna", "Ukuran", "Harga Jual", "Stok", "Status"];
                const rows = filteredProducts.map((p) => [p.sku, p.nama_produk, p.kategori, p.warna, p.ukuran, p.harga_jual, p.stok, p.is_aktif ? "Aktif" : "Nonaktif"]);
                downloadCsv([headers, ...rows], "daftar-produk.csv");
              }}><Icon name="arrow" size={16} />Ekspor CSV</button>
            </div>

            <div className="filter-toolbar">
              <label className="search-field">
                <Icon name="search" size={18} />
                <input id="product-search" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Cari nama produk atau SKU" aria-label="Cari nama produk atau SKU" />
                {query && <button type="button" aria-label="Hapus pencarian" onClick={() => { setQuery(""); setPage(1); }}><Icon name="close" size={15} /></button>}
              </label>
              <div className="select-wrap">
                <Icon name="filter" size={16} />
                <select aria-label="Filter kategori" value={category} onChange={(event) => { setCategory(event.target.value); setPage(1); }}>
                  <option>Semua kategori</option>{[...new Set(products.map((product) => product.kategori))].sort().map((item) => <option key={item}>{item}</option>)}
                </select>
                <Icon name="down" size={14} />
              </div>
              <div className="select-wrap">
                <select aria-label="Filter warna" value={color} onChange={(event) => { setColor(event.target.value); setPage(1); }}>
                  <option>Semua warna</option>{[...new Set(products.map((product) => product.warna))].sort().map((item) => <option key={item}>{item}</option>)}
                </select>
                <Icon name="down" size={14} />
              </div>
              <div className="select-wrap">
                <select aria-label="Filter ukuran" value={size} onChange={(event) => { setSize(event.target.value); setPage(1); }}>
                  <option>Semua ukuran</option>{[...new Set(products.map((product) => product.ukuran))].sort().map((item) => <option key={item}>{item}</option>)}
                </select>
                <Icon name="down" size={14} />
              </div>
              <StatusFilter value={status} options={[
                { value: "Semua status", label: "Semua status" },
                { value: "Aktif", label: "Aktif" },
                { value: "Nonaktif", label: "Nonaktif" },
              ]} onChange={(value) => { setStatus(value); setPage(1); }} />
              <div className="select-wrap">
                <select aria-label="Filter stok" value={stock} onChange={(event) => { setStock(event.target.value); setPage(1); }}>
                  <option>Semua stok</option><option>Stok tersedia</option><option>Stok menipis</option><option>Stok habis</option>
                </select>
                <Icon name="down" size={14} />
              </div>
              {(query || category !== "Semua kategori" || status !== "Semua status" || stock !== "Semua stok" || color !== "Semua warna" || size !== "Semua ukuran") && <button className="clear-filter" type="button" onClick={resetFilters}>Reset</button>}
            </div>

            <div className="product-layout-toggle" role="group" aria-label="Tampilan katalog">
              <span>Tampilan</span>
              <button type="button" aria-pressed={productViewMode === "list"} className={productViewMode === "list" ? "active" : ""} onClick={() => setProductViewMode("list")}><Icon name="list" size={15} />Daftar</button>
              <button type="button" aria-pressed={productViewMode === "grid"} className={productViewMode === "grid" ? "active" : ""} onClick={() => setProductViewMode("grid")}><Icon name="grid" size={15} />Grid</button>
            </div>

            <div className="product-selection-toolbar product-selection-toolbar-products">
              {selectedProductIds.length > 0 ? <>
                <span><strong>{selectedProductIds.length}</strong> produk dipilih</span>
                <div>
                  <button className="selection-action selection-action-danger" type="button" onClick={() => setProductDeleteRequest({ ids: selectedProductIds, bulk: true })}><Icon name="trash" size={15} />Hapus produk</button>
                  <button className="selection-action" type="button" onClick={() => setSelectedProductIds([])}>Batal pilih</button>
                </div>
              </> : <span>Menampilkan <strong>{filteredProducts.length}</strong> dari {products.length} produk</span>}
            </div>

            {productViewMode === "list" ? <div className="table-wrap">
              <table>
                <thead><tr><th><input type="checkbox" aria-label="Pilih semua produk di halaman ini" checked={allVisibleProductsSelected} disabled={visibleProducts.length === 0} onChange={() => setSelectedProductIds((current) => allVisibleProductsSelected
                  ? current.filter((id) => !visibleProducts.some((product) => product.id === id))
                  : [...new Set([...current, ...visibleProducts.map((product) => product.id)])])} /></th>{sortHeading("PRODUK", "nama_produk")}{sortHeading("KATEGORI", "kategori")}{sortHeading("WARNA", "warna")}{sortHeading("UKURAN", "ukuran")}{sortHeading("HARGA JUAL", "harga_jual")}{sortHeading("STOK", "stok")}<th>STATUS</th><th><span className="sr-only">Aksi</span></th></tr></thead>
                <tbody>
                  {visibleProducts.map((product) => (
                    <tr key={product.id} className={selectedProductIds.includes(product.id) ? "product-row-selected" : undefined}>
                      <td><input type="checkbox" aria-label={"Pilih " + product.nama_produk} checked={selectedProductIds.includes(product.id)} onChange={() => setSelectedProductIds((current) => current.includes(product.id)
                        ? current.filter((id) => id !== product.id)
                        : [...current, product.id])} /></td>
                      <td><div className="product-cell"><ProductGlyph category={product.kategori} image={product.gambar_url ?? undefined} /><div className="product-info"><strong><button className="product-detail-link" type="button" onClick={() => openProductDetail(product)}>{product.nama_produk}</button></strong><span>{product.sku}</span></div></div></td>
                      <td><span className="category-label">{product.kategori}</span></td>
                      <td><div className="variant-cell"><span className={"color-dot color-" + product.warna.toLowerCase().replaceAll(" ", "-")} /><span>{product.warna}</span></div></td>
                      <td>{product.ukuran}</td>
                      <td className="price-cell">{formatRupiah(product.harga_jual)}</td>
                      <td><span className={"stock-value" + (product.stok === 0 ? " stock-empty" : product.stok <= 5 ? " stock-low" : "")}>{product.stok}</span><span className="stock-unit"> unit</span></td>
                      <td><button type="button" role="switch" aria-checked={product.is_aktif} className={"product-status-switch" + (product.is_aktif ? " is-on" : "")} onClick={() => toggleStatus(product)} aria-label={`${product.is_aktif ? "Nonaktifkan" : "Aktifkan"} ${product.nama_produk}`}><span /></button></td>
                      <td><div className="row-actions"><button type="button" className="row-action" onClick={() => openProductDetail(product)} aria-label={"Lihat detail " + product.nama_produk} title="Lihat detail"><Icon name="eye" size={16} /></button><button type="button" className="row-action" onClick={() => openEdit(product)} aria-label={"Edit " + product.nama_produk} title="Edit produk"><Icon name="edit" size={16} /></button><button type="button" className="row-action row-action-danger" onClick={() => setProductDeleteRequest({ ids: [product.id], bulk: false })} aria-label={"Hapus " + product.nama_produk} title="Hapus produk"><Icon name="trash" size={16} /></button></div></td>
                    </tr>
                  ))}
                  {visibleProducts.length === 0 && <tr><td colSpan={9}><div className="empty-state">{loadingProducts ? <strong>Memuat produk…</strong> : <><div className="empty-icon"><Icon name="search" size={22} /></div><strong>{products.length ? "Produk tidak ditemukan" : "Belum ada produk"}</strong><p>{products.length ? "Coba ubah kata kunci atau filter pencarian." : "Tambahkan produk untuk mulai mengelola katalog."}</p>{products.length > 0 && <button className="text-button" type="button" onClick={resetFilters}>Hapus semua filter</button>}</>}</div></td></tr>}
                </tbody>
              </table>
            </div> : <div className="product-grid">
              {visibleProducts.map((product) => (
                <article key={product.id} className={"product-grid-card" + (selectedProductIds.includes(product.id) ? " selected" : "")}>
                  <div className="product-grid-card-top">
                    <input type="checkbox" aria-label={"Pilih " + product.nama_produk} checked={selectedProductIds.includes(product.id)} onChange={() => setSelectedProductIds((current) => current.includes(product.id)
                      ? current.filter((id) => id !== product.id)
                      : [...current, product.id])} />
                    <button className="product-grid-image" type="button" onClick={() => openProductDetail(product)} aria-label={"Lihat detail " + product.nama_produk}>
                      <ProductGlyph category={product.kategori} image={product.gambar_url ?? undefined} />
                    </button>
                    <button type="button" role="switch" aria-checked={product.is_aktif} className={"product-status-switch" + (product.is_aktif ? " is-on" : "")} onClick={() => toggleStatus(product)} aria-label={`${product.is_aktif ? "Nonaktifkan" : "Aktifkan"} ${product.nama_produk}`}><span /></button>
                  </div>
                  <button className="product-grid-name" type="button" onClick={() => openProductDetail(product)}>{product.nama_produk}</button>
                  <span className="product-grid-sku">{product.sku}</span>
                  <div className="product-grid-details">
                    <span>{product.kategori} · {product.warna} · {product.ukuran}</span>
                    <span className={product.stok === 0 ? "stock-empty" : product.stok <= 5 ? "stock-low" : ""}>{product.stok} unit tersedia</span>
                  </div>
                  <div className="product-grid-card-footer">
                    <strong>{formatRupiah(product.harga_jual)}</strong>
                    <div className="row-actions">
                      <button type="button" className="row-action" onClick={() => openProductDetail(product)} aria-label={"Lihat detail " + product.nama_produk} title="Lihat detail"><Icon name="eye" size={16} /></button>
                      <button type="button" className="row-action" onClick={() => openEdit(product)} aria-label={"Edit " + product.nama_produk} title="Edit produk"><Icon name="edit" size={16} /></button>
                      <button type="button" className="row-action row-action-danger" onClick={() => setProductDeleteRequest({ ids: [product.id], bulk: false })} aria-label={"Hapus " + product.nama_produk} title="Hapus produk"><Icon name="trash" size={16} /></button>
                    </div>
                  </div>
                </article>
              ))}
              {visibleProducts.length === 0 && <div className="empty-state">{loadingProducts ? <strong>Memuat produk…</strong> : <><div className="empty-icon"><Icon name="search" size={22} /></div><strong>{products.length ? "Produk tidak ditemukan" : "Belum ada produk"}</strong><p>{products.length ? "Coba ubah kata kunci atau filter pencarian." : "Tambahkan produk untuk mulai mengelola katalog."}</p>{products.length > 0 && <button className="text-button" type="button" onClick={resetFilters}>Hapus semua filter</button>}</>}</div>}
            </div>}

            <div className="table-footer">
              <span>Menampilkan <strong>{filteredProducts.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, filteredProducts.length)}</strong> dari <strong>{filteredProducts.length}</strong> produk</span>
              <div className="pagination">
                <button type="button" className="page-button" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))} aria-label="Halaman sebelumnya"><Icon name="chevron" size={15} /></button>
                {Array.from({ length: totalPages }, (_, index) => <button key={index + 1} type="button" className={"page-button" + (page === index + 1 ? " current" : "")} onClick={() => setPage(index + 1)}>{index + 1}</button>)}
                <button type="button" className="page-button next-page" disabled={page >= totalPages} onClick={() => setPage((current) => Math.min(totalPages, current + 1))} aria-label="Halaman berikutnya"><Icon name="chevron" size={15} /></button>
              </div>
            </div>
          </section>
          <footer className="page-footer"><span>BeYou Prestige Apparel</span><span>Manajemen katalog produk</span></footer>
        </div>}
      </main>

      {modalOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeProductModal(); }}>
        <section className="product-modal product-modal-wide" role="dialog" aria-modal="true" aria-labelledby="product-modal-title">
          <div className="modal-header"><div><span className="eyebrow">{editing ? "PERBARUI KATALOG" : "KATALOG PRODUK"}</span><h2 id="product-modal-title">{editing ? "Edit produk" : "Tambah produk"}</h2><p>{editing ? "Perbarui informasi produk yang dipilih." : "Isi informasi berikut untuk menambahkan produk ke katalog."}</p></div><button className="icon-button modal-close" type="button" onClick={closeProductModal} aria-label="Tutup"><Icon name="close" size={19} /></button></div>
          <form className="product-modal-form" onSubmit={handleSave}>
            <div className="form-grid product-form-grid">
              <label className="form-field full-field"><span>Nama produk <b>*</b></span><input autoFocus value={form.nama_produk} onChange={(event) => setForm({ ...form, nama_produk: event.target.value })} placeholder="Contoh: Essential Cotton Tee" required /></label>
              <div className="form-field full-field">
                <span>Gambar produk <small>(opsional)</small></span>
                <div className="product-image-upload">
                  <div className="product-image-preview">{imagePreview ? <img src={imagePreview} alt="Pratinjau gambar produk" /> : <><Icon name="box" size={24} /><span>Belum ada gambar</span></>}</div>
                  <div className="product-image-actions">
                    <label className="outline-button" htmlFor="product-image-input">{imagePreview ? "Ganti gambar" : "Pilih gambar"}</label>
                    <input id="product-image-input" className="product-image-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={handleImageChange} />
                    {imagePreview && <button className="clear-filter" type="button" onClick={() => { imageReadId.current += 1; setImagePreview(null); setFormError(""); }}>Hapus gambar</button>}
                    <small>JPG, PNG, atau WebP · Maks. 2 MB. Gambar tersimpan bersama data produk.</small>
                  </div>
                </div>
              </div>
              <label className="form-field"><span>Kategori <b>*</b></span><select value={form.kategori} onChange={(event) => setForm({ ...form, kategori: event.target.value })}><option>Kaos</option><option>Hoodie</option><option>Kemeja</option><option>Jaket</option><option>Aksesori</option></select></label>
              {editing && <div className="form-field"><span>Status produk</span><div className="product-status-options" role="group" aria-label="Status produk"><button type="button" aria-pressed={form.is_aktif} className={form.is_aktif ? "selected" : ""} onClick={() => setForm({ ...form, is_aktif: true })}>Aktif</button><button type="button" aria-pressed={!form.is_aktif} className={!form.is_aktif ? "selected" : ""} onClick={() => setForm({ ...form, is_aktif: false })}>Nonaktif</button></div></div>}
              <label className="form-field"><span>Warna <b>*</b></span><select value={form.warna} onChange={(event) => setForm({ ...form, warna: event.target.value })} required><option value="">Pilih warna</option>{Array.from(new Set([...productColorOptions, ...(form.warna && !productColorOptions.includes(form.warna) ? [form.warna] : [])])).map((colorOption) => <option key={colorOption}>{colorOption}</option>)}</select></label>
              <label className="form-field"><span>Ukuran <b>*</b></span><select value={form.ukuran} onChange={(event) => setForm({ ...form, ukuran: event.target.value })}><option>XS</option><option>S</option><option>M</option><option>L</option><option>XL</option><option>XXL</option><option>All Size</option></select></label>
              <div className="form-field full-field">
                <span>SKU <b>*</b></span>
                <div className="product-sku-input-row">
                  <div className="product-sku-field"><input value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value.toUpperCase() })} placeholder="Contoh: ESS-HIT-M" required /><small>Format: kode model-warna-ukuran. SKU harus unik.</small></div>
                  {skuSuggestion && skuSuggestion !== form.sku && <button className="outline-button sku-suggestion-button" type="button" onClick={() => { setForm({ ...form, sku: skuSuggestion }); setFormError(""); }}>Gunakan {skuSuggestion}</button>}
                </div>
              </div>
              <label className="form-field"><span>Harga jual (Rp) <b>*</b></span><input type="text" inputMode="numeric" pattern="[0-9]*" minLength={1} value={String(form.harga_jual)} onChange={(event) => setForm({ ...form, harga_jual: parseIntegerInput(event.target.value) })} required /></label>
              {!editing && <label className="form-field"><span>Stok awal <b>*</b></span><input type="text" inputMode="numeric" pattern="[0-9]*" minLength={1} value={String(form.stok)} onChange={(event) => setForm({ ...form, stok: parseIntegerInput(event.target.value) })} required /></label>}
            </div>
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <div className="modal-footer"><span className="product-upload-status" role={productUploadProgress !== null ? "status" : undefined}>{productUploadProgress !== null ? `Mengirim data produk ${productUploadProgress}%` : <><b>*</b> Wajib diisi</>}</span><div><button className="outline-button" type="button" onClick={closeProductModal} disabled={savingProduct}>Batal</button><button className="primary-button" type="submit" disabled={savingProduct}>{savingProduct ? "Menyimpan…" : editing ? "Simpan perubahan" : "Simpan produk"}</button></div></div>
          </form>
        </section>
      </div>}

      {productEditConfirmationOpen && editing && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setProductEditConfirmationOpen(false);
            }
          }}
        >
          <section
            className="product-modal confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="product-edit-confirm-title"
          >
            <div className="modal-header">
              <div>
                <span className="eyebrow">KONFIRMASI PERUBAHAN</span>

                <h2 id="product-edit-confirm-title">
                  Simpan perubahan produk?
                </h2>

                <p>
                  Perubahan informasi produk {editing.nama_produk} akan
                  disimpan ke database. Pastikan seluruh informasi sudah benar.
                </p>
              </div>

              <button
                className="icon-button modal-close"
                type="button"
                onClick={() => setProductEditConfirmationOpen(false)}
                aria-label="Tutup"
              >
                <Icon name="close" size={19} />
              </button>
            </div>

            <div className="modal-footer">
              <span>Periksa kembali sebelum menyimpan.</span>

              <div>
                <button
                  className="outline-button"
                  type="button"
                  onClick={() => setProductEditConfirmationOpen(false)}
                  disabled={savingProduct}
                >
                  Kembali
                </button>

                <button
                  className="primary-button"
                  type="button"
                  onClick={() => void persistProduct()}
                  disabled={savingProduct}
                >
                  {savingProduct ? "Menyimpan..." : "Ya, simpan perubahan"}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {productDeleteRequest && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setProductDeleteRequest(null); }}>
        <section className="product-modal confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="product-delete-title">
          <div className="modal-header">
            <div>
              <span className="eyebrow">KONFIRMASI HAPUS PRODUK</span>
              <h2 id="product-delete-title">
                {requestedProducts.length
                  ? productDeleteRequest.bulk
                    ? "Hapus produk terpilih?"
                    : `Hapus "${requestedProducts[0]?.nama_produk}"?`
                  : "Produk tidak ditemukan"}
              </h2>
              <p>
                {productDeleteRequest.bulk
                  ? `${requestedProducts.length} produk akan dihapus permanen dari katalog. Riwayat transaksi yang sudah ada tidak ikut dihapus.`
                  : requestedProducts.length
                    ? "Produk akan dihapus permanen dari katalog. Tindakan ini tidak dapat dibatalkan."
                    : "Produk yang dipilih tidak lagi tersedia di daftar produk."}
              </p>
            </div>
            <button className="icon-button modal-close" type="button" onClick={() => setProductDeleteRequest(null)} aria-label="Tutup"><Icon name="close" size={19} /></button>
          </div>
          <div className="modal-footer">
            <span>Jika produk sudah digunakan dalam transaksi, produk tidak dapat dihapus.</span>
            <div>
              <button className="outline-button" type="button" onClick={() => setProductDeleteRequest(null)}>Batal</button>
              {requestedProducts.length
                ? <button className="danger-button" type="button" onClick={confirmProductDeletion}>
                  <Icon name="trash" size={15} />Hapus
                </button>
                : <button className="primary-button" type="button" onClick={() => setProductDeleteRequest(null)}>Mengerti</button>}
            </div>
          </div>
        </section>
      </div>}

      {toast && <div className="toast" role="status"><span className="toast-check">✓</span>{toast}</div>}
    </div>
  );
}
