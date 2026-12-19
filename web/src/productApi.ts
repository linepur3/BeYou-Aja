import { request, type ApiTransferOptions } from './api/client';

export type Product = {
  id: string;
  sku: string;
  nama_produk: string;
  kategori: string;
  warna: string;
  ukuran: string;
  gambar_url?: string | null;
  harga_jual: number;
  stok: number;
  is_aktif: boolean;
};

export type ProductFields = Omit<Product, "id" | "is_aktif">;

export type StockHistoryEntry = {
  id_riwayat: string;
  jenis: "PENJUALAN" | "PEMBATALAN" | "PENYESUAIAN";
  qty_perubahan: number;
  stok_sebelum: number;
  stok_sesudah: number;
  keterangan: string | null;
  waktu: string;
  id_penjualan: string | null;
  no_penjualan: string | null;
  nama_pengguna: string | null;
};

type ApiProduct = Omit<Product, "id"> & { id_produk: string };

type ProductListResponse = {
  success: true;
  data: ApiProduct[];
  meta: {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
  };
};

type ProductResponse = {
  success: true;
  data: ApiProduct;
};

const toProduct = ({ id_produk, ...product }: ApiProduct): Product => ({
  ...product,
  id: id_produk,
});

export const getProducts = async (): Promise<Product[]> => {
  const firstPage = await request<ProductListResponse>("/produk?page=1&limit=100");
  const products = [...firstPage.data];

  for (let page = 2; page <= firstPage.meta.total_pages; page += 1) {
    const result = await request<ProductListResponse>(`/produk?page=${page}&limit=100`);
    products.push(...result.data);
  }

  return products.map(toProduct);
};

export const createProduct = async (fields: ProductFields, transfer?: ApiTransferOptions): Promise<Product> => {
  const result = await request<ProductResponse>("/produk", {
    method: "POST",
    data: fields,
    ...transfer,
  });
  return toProduct(result.data);
};

export const updateProduct = async (
  id: string,
  fields: Partial<ProductFields>,
  transfer?: ApiTransferOptions,
): Promise<Product> => {
  const result = await request<ProductResponse>(`/produk/${encodeURIComponent(id)}`, {
    method: "PUT",
    data: fields,
    ...transfer,
  });
  return toProduct(result.data);
};

export const updateProductStatus = async (
  id: string,
  isActive: boolean,
): Promise<Product> => {
  const result = await request<ProductResponse>(
    `/produk/${encodeURIComponent(id)}/status`,
    {
      method: "PATCH",
      data: { is_aktif: isActive },
    },
  );
  return toProduct(result.data);
};

export const getProductStockHistory = async (
  id: string,
  transfer?: ApiTransferOptions,
): Promise<StockHistoryEntry[]> => {
  const result = await request<{ success: true; data: StockHistoryEntry[] }>(
    `/persediaan/${encodeURIComponent(id)}/riwayat`,
    transfer,
  );
  return result.data;
};

export const adjustProductStock = async (
  id: string,
  stokBaru: number,
  keterangan: string,
): Promise<Product> => {
  const result = await request<ProductResponse>(
    `/persediaan/${encodeURIComponent(id)}`,
    {
      method: "PUT",
      data: { stok_baru: stokBaru, keterangan },
    },
  );
  return toProduct(result.data);
};

export const deleteProduct = async (id: string): Promise<void> => {
  await request<{ success: true; message: string; data: { id_produk: string } }>(
    `/produk/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    },
  );
};
