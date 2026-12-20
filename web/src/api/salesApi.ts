import { request } from './client';
import type { Product } from "./productApi";
import type { PaymentMethod, Sale, SaleLine, SaleStatus } from "../utils/salesData";

type ApiSale = {
  id_penjualan: string;
  no_penjualan: string;
  id_pelanggan: string | null;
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
  customerId: sale.id_pelanggan ?? "",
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
export const updateSaleStatus = async (
  id: string,
  status: "Dibatalkan",
): Promise<Sale> => {
  const result = await request<SaleResponse>(`/penjualan/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    data: { status },
  });
  return toSale(result.data, []);
};
