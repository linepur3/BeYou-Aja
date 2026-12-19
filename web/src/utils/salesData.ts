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
  id?: string;
  no: string;
  date: string;
  customerId: string;
  method: PaymentMethod;
  status: SaleStatus;
  paid: number;
  lines: SaleLine[];
};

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
