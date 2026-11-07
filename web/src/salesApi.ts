import type { Product } from "./productApi";
import type { PaymentMethod, Sale, SaleLine, SaleStatus } from "./salesData";

type ApiSale = {
  id_penjualan: string;
  no_penjualan: string;
  id_pelanggan: string;
  tanggal_penjualan: string;
  metode_bayar: PaymentMethod;
  status: SaleStatus;
  total_penjualan: number;
  jumlah_bayar: number;
};

type ApiDetail = {
  id_detail: string;
  id_penjualan: string;
  id_produk: string;
  qty: number;
  harga_satuan: number;
  subtotal: number;
};

type ApiSaleWithDetail = ApiSale & { detail: ApiDetail[] };
type SaleListResponse = { success: true; data: ApiSale[] };
type SaleResponse = { success: true; data: ApiSaleWithDetail };
type UpdateSaleStatusRequest = {
  status: SaleStatus;
  jumlah_bayar_tambahan?: number;
};

type ApiErrorResponse = { error?: { message?: string; details?: Array<{ message?: string }> } };

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000/api").replace(/\/+$/, "");

const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      ...init,
      headers: {
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...init?.headers,
      },
    });
  } catch {
    throw new Error("Tidak dapat terhubung ke API. Pastikan server berjalan.");
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error("API mengirim respons yang tidak dapat dibaca.");
  }

  if (!response.ok) {
    const error = body as ApiErrorResponse;
    const detail = error.error?.details?.find((item) => item.message)?.message;
    throw new Error(detail ?? error.error?.message ?? `Permintaan API gagal (${response.status}).`);
  }
  return body as T;
};

const toLine = (detail: ApiDetail, products: Product[]): SaleLine => {
  const product = products.find((item) => item.id === detail.id_produk);
  return {
    productId: detail.id_produk,
    sku: product?.sku ?? "—",
    name: product?.nama_produk ?? "Produk",
    category: product?.kategori ?? "—",
    color: product?.warna ?? "—",
    size: product?.ukuran ?? "—",
    unitPrice: detail.harga_satuan,
    qty: detail.qty,
  };
};

const toSale = (sale: ApiSaleWithDetail, products: Product[]): Sale => ({
  id: sale.id_penjualan,
  no: sale.no_penjualan,
  date: sale.tanggal_penjualan,
  customerId: sale.id_pelanggan,
  method: sale.metode_bayar,
  status: sale.status,
  paid: sale.jumlah_bayar,
  lines: sale.detail.map((detail) => toLine(detail, products)),
});

export const getSales = async (products: Product[]): Promise<Sale[]> => {
  const list = await request<SaleListResponse>("/penjualan");
  const detailed = await Promise.all(
    list.data.map((sale) => request<SaleResponse>(`/penjualan/${encodeURIComponent(sale.id_penjualan)}`)),
  );
  return detailed.map((result) => toSale(result.data, products));
};

export const createSale = async (
  customerId: string,
  method: PaymentMethod,
  status: "Tertunda" | "Selesai",
  paid: number,
  date: string,
  lines: SaleLine[],
): Promise<Sale> => {
  const result = await request<SaleResponse>("/penjualan", {
    method: "POST",
    body: JSON.stringify({
      id_pelanggan: customerId,
      tanggal_penjualan: date,
      metode_bayar: method,
      status,
      jumlah_bayar: paid,
      detail: lines.map((line) => ({ id_produk: line.productId, qty: line.qty })),
    }),
  });
  return toSale(result.data, []);
};

/**
 * Complete a pending sale by sending the additional cash received now.
 * Cancellation does not send a payment amount.
 */
export const updateSaleStatus = async (
  id: string,
  status: SaleStatus,
  additionalPayment?: number,
): Promise<Sale> => {
  const body: UpdateSaleStatusRequest = { status };

  if (status === "Selesai") {
    if (
      typeof additionalPayment !== "number" ||
      !Number.isInteger(additionalPayment) ||
      additionalPayment < 0
    ) {
      throw new Error("Pembayaran tambahan harus berupa bilangan bulat minimal Rp0.");
    }
    body.jumlah_bayar_tambahan = additionalPayment;
  } else if (additionalPayment !== undefined) {
    throw new Error("Pembayaran tambahan hanya boleh dikirim saat menyelesaikan transaksi.");
  }

  const result = await request<SaleResponse>(`/penjualan/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
  return toSale(result.data, []);
};
