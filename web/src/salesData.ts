export type SaleStatus = "Tertunda" | "Selesai" | "Dibatalkan";
export type PaymentMethod = "Tunai" | "Debit" | "Kredit" | "QRIS";

export type SaleCustomer = {
  id: string;
  name: string;
  phone: string;
  address: string;
};

export type SaleLine = {
  productId: string;
  sku: string;
  name: string;
  category: string;
  color: string;
  size: string;
  unitPrice: number;
  qty: number;
};

export type Sale = {
  no: string;
  date: string;
  customerId: string;
  method: PaymentMethod;
  status: SaleStatus;
  paid: number;
  lines: SaleLine[];
};

export const demoCustomers: SaleCustomer[] = [
  { id: "CUS-001", name: "Rizky Pratama", phone: "0812-3456-7890", address: "Bandung" },
  { id: "CUS-002", name: "Nadia Putri", phone: "0813-2211-4455", address: "Bandung" },
  { id: "CUS-003", name: "Fajar Nugroho", phone: "0857-9012-3344", address: "Bandung" },
  { id: "CUS-004", name: "Salsa Amelia", phone: "0821-6677-8899", address: "Bandung" },
  { id: "CUS-005", name: "Bima Saputra", phone: "0878-1122-3300", address: "Bandung" },
];

const line = (
  productId: string,
  sku: string,
  name: string,
  category: string,
  color: string,
  size: string,
  unitPrice: number,
  qty: number,
): SaleLine => ({ productId, sku, name, category, color, size, unitPrice, qty });

export const demoSales: Sale[] = [
  {
    no: "PJ-00006",
    date: "2026-11-03T14:32:00+07:00",
    customerId: "CUS-001",
    method: "Tunai",
    status: "Selesai",
    paid: 180000,
    lines: [line("PRD-001", "TSH-BLK-M", "Essential Cotton Tee", "Kaos", "Hitam", "M", 89000, 1)],
  },
  {
    no: "PJ-00005",
    date: "2026-11-02T13:05:00+07:00",
    customerId: "CUS-002",
    method: "QRIS",
    status: "Selesai",
    paid: 89000,
    lines: [line("PRD-002", "TSH-WHT-L", "Essential Cotton Tee", "Kaos", "Putih", "L", 89000, 1)],
  },
  {
    no: "PJ-00004",
    date: "2026-11-01T18:47:00+07:00",
    customerId: "CUS-003",
    method: "Debit",
    status: "Selesai",
    paid: 249000,
    lines: [line("PRD-003", "HDY-GRY-L", "Heavyweight Hoodie", "Hoodie", "Abu-abu", "L", 249000, 1)],
  },
  {
    no: "PJ-00003",
    date: "2026-10-30T16:10:00+07:00",
    customerId: "CUS-004",
    method: "Tunai",
    status: "Dibatalkan",
    paid: 0,
    lines: [line("PRD-004", "OVS-NVY-M", "Oversized Box Shirt", "Kemeja", "Navy", "M", 179000, 1)],
  },
  {
    no: "PJ-00002",
    date: "2026-10-29T11:22:00+07:00",
    customerId: "CUS-005",
    method: "QRIS",
    status: "Selesai",
    paid: 158000,
    lines: [line("PRD-005", "TSH-CRM-S", "Daily Relaxed Tee", "Kaos", "Cream", "S", 79000, 2)],
  },
  {
    no: "PJ-00001",
    date: "2026-10-28T15:18:00+07:00",
    customerId: "CUS-004",
    method: "Tunai",
    status: "Tertunda",
    paid: 0,
    lines: [line("PRD-006", "JKT-BLK-XL", "Utility Coach Jacket", "Jaket", "Hitam", "XL", 329000, 1)],
  },
];

export const saleTotal = (sale: Sale) =>
  sale.lines.reduce((total, item) => total + item.unitPrice * item.qty, 0);

export const rupiah = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);

export const saleDateKey = (date: string) => {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(date));
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  if (!year || !month || !day) throw new Error("Unable to read the Jakarta transaction date.");
  return `${year}-${month}-${day}`;
};

export const todayDateKey = () => saleDateKey(new Date().toISOString());

export const shiftDateKey = (dateKey: string, days: number) => {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
};

export const formatSaleDate = (date: string) =>
  new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
