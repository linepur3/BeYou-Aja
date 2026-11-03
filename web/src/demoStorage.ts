import { demoCustomers, type Sale, type SaleCustomer } from "./salesData";

export type DemoProduct = {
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

export type DemoState = {
  customers: SaleCustomer[];
  products: DemoProduct[];
  sales: Sale[];
};

type StoredDemoState = Omit<DemoState, "customers"> & {
  customers?: SaleCustomer[];
};

export type StorageIssue = "read" | "invalid" | "write";

export type DemoStateLoad = {
  state: DemoState;
  issue: StorageIssue | null;
};

const storageKey = "beyou-admin-demo-state-v1";
const saleStatuses = ["Tertunda", "Selesai", "Dibatalkan"];
const paymentMethods = ["Tunai", "Debit", "Kredit", "QRIS"];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const isIntegerAtLeast = (value: unknown, minimum: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= minimum;

const isDemoProduct = (value: unknown): value is DemoProduct =>
  isRecord(value) &&
  isNonEmptyString(value.id) &&
  isNonEmptyString(value.sku) &&
  isNonEmptyString(value.nama_produk) &&
  isNonEmptyString(value.kategori) &&
  isNonEmptyString(value.warna) &&
  isNonEmptyString(value.ukuran) &&
  isIntegerAtLeast(value.harga_jual, 0) &&
  isIntegerAtLeast(value.stok, 0) &&
  typeof value.is_aktif === "boolean";

const isSaleLine = (value: unknown) =>
  isRecord(value) &&
  isNonEmptyString(value.productId) &&
  isNonEmptyString(value.sku) &&
  isNonEmptyString(value.name) &&
  isNonEmptyString(value.category) &&
  isNonEmptyString(value.color) &&
  isNonEmptyString(value.size) &&
  isIntegerAtLeast(value.unitPrice, 0) &&
  isIntegerAtLeast(value.qty, 1);

const isSaleCustomer = (value: unknown): value is SaleCustomer =>
  isRecord(value) &&
  isNonEmptyString(value.id) &&
  isNonEmptyString(value.name) &&
  typeof value.phone === "string" &&
  typeof value.address === "string";

const isSale = (value: unknown): value is Sale =>
  isRecord(value) &&
  isNonEmptyString(value.no) &&
  isNonEmptyString(value.date) &&
  !Number.isNaN(Date.parse(value.date)) &&
  isNonEmptyString(value.customerId) &&
  paymentMethods.includes(String(value.method)) &&
  saleStatuses.includes(String(value.status)) &&
  isIntegerAtLeast(value.paid, 0) &&
  Array.isArray(value.lines) &&
  value.lines.length > 0 &&
  value.lines.every(isSaleLine);

const isDemoState = (value: unknown): value is StoredDemoState => {
  if (!isRecord(value) || !Array.isArray(value.products) || !Array.isArray(value.sales)) {
    return false;
  }
  if (!value.products.every(isDemoProduct) || !value.sales.every(isSale)) return false;
  if (value.customers !== undefined &&
    (!Array.isArray(value.customers) || !value.customers.every(isSaleCustomer))) return false;

  const productIds = value.products.map((product) => product.id);
  const skus = value.products.map((product) => product.sku.toLowerCase());
  const saleNumbers = value.sales.map((sale) => sale.no);
  const customers = value.customers ?? demoCustomers;
  const customerIds = customers.map((customer) => customer.id);
  return new Set(productIds).size === productIds.length &&
    new Set(skus).size === skus.length &&
    new Set(saleNumbers).size === saleNumbers.length &&
    new Set(customerIds).size === customerIds.length &&
    value.sales.every((sale) =>
      customerIds.includes(sale.customerId) &&
      sale.lines.every((line) => productIds.includes(line.productId)),
    );
};

export const loadDemoState = (initialState: DemoState): DemoStateLoad => {
  let serialized: string | null;
  try {
    serialized = window.localStorage.getItem(storageKey);
  } catch {
    return { state: initialState, issue: "read" };
  }
  if (serialized === null) return { state: initialState, issue: null };

  let stored: unknown;
  try {
    stored = JSON.parse(serialized);
  } catch {
    return { state: initialState, issue: "invalid" };
  }
  if (!isDemoState(stored)) return { state: initialState, issue: "invalid" };
  return {
    state: {
      customers: stored.customers ?? demoCustomers,
      products: stored.products,
      sales: stored.sales,
    },
    issue: null,
  };
};

export const saveDemoState = (state: DemoState) => {
  window.localStorage.setItem(storageKey, JSON.stringify(state));
};
