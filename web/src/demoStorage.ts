import type { Sale } from "./salesData";

export type DemoState = {
  sales: Sale[];
};

type StoredDemoState = DemoState;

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
  if (!isRecord(value) || !Array.isArray(value.sales)) return false;
  if (!value.sales.every(isSale)) return false;

  const saleNumbers = value.sales.map((sale) => sale.no);
  return new Set(saleNumbers).size === saleNumbers.length;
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
    state: { sales: stored.sales },
    issue: null,
  };
};

export const saveDemoState = (state: DemoState) => {
  window.localStorage.setItem(storageKey, JSON.stringify(state));
};
