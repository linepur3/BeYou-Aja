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

type ApiErrorResponse = {
  error?: {
    message?: string;
    details?: Array<{ field?: string; message?: string }>;
  };
};

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000/api")
  .replace(/\/+$/, "");

const toProduct = ({ id_produk, ...product }: ApiProduct): Product => ({
  ...product,
  id: id_produk,
});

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

export const getProducts = async (): Promise<Product[]> => {
  const firstPage = await request<ProductListResponse>("/produk?page=1&limit=100");
  const products = [...firstPage.data];

  for (let page = 2; page <= firstPage.meta.total_pages; page += 1) {
    const result = await request<ProductListResponse>(`/produk?page=${page}&limit=100`);
    products.push(...result.data);
  }

  return products.map(toProduct);
};

export const createProduct = async (fields: ProductFields): Promise<Product> => {
  const result = await request<ProductResponse>("/produk", {
    method: "POST",
    body: JSON.stringify(fields),
  });
  return toProduct(result.data);
};

export const updateProduct = async (
  id: string,
  fields: Partial<ProductFields>,
): Promise<Product> => {
  const result = await request<ProductResponse>(`/produk/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(fields),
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
      body: JSON.stringify({ is_aktif: isActive }),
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
