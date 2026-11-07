export type Customer = {
  id: string;
  name: string;
  phone: string;
  address: string;
};

type ApiCustomer = {
  id_pelanggan: string;
  nama_pelanggan: string;
  no_telepon: string | null;
  alamat: string | null;
};

type CustomerListResponse = {
  success: true;
  data: ApiCustomer[];
  meta: { page: number; limit: number; total: number; total_pages: number };
};

type CustomerResponse = { success: true; data: ApiCustomer };

type ApiErrorResponse = {
  error?: {
    message?: string;
    details?: Array<{ field?: string; message?: string }>;
  };
};

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000/api")
  .replace(/\/+$/, "");

const toCustomer = (customer: ApiCustomer): Customer => ({
  id: customer.id_pelanggan,
  name: customer.nama_pelanggan,
  phone: customer.no_telepon ?? "",
  address: customer.alamat ?? "",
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

export const getCustomers = async (): Promise<Customer[]> => {
  const firstPage = await request<CustomerListResponse>("/pelanggan?page=1&limit=100");
  const customers = [...firstPage.data];
  for (let page = 2; page <= firstPage.meta.total_pages; page += 1) {
    const result = await request<CustomerListResponse>(`/pelanggan?page=${page}&limit=100`);
    customers.push(...result.data);
  }
  return customers.map(toCustomer);
};

export const createCustomer = async (customer: Omit<Customer, "id">): Promise<Customer> => {
  const result = await request<CustomerResponse>("/pelanggan", {
    method: "POST",
    body: JSON.stringify({
      nama_pelanggan: customer.name,
      no_telepon: customer.phone || null,
      alamat: customer.address || null,
    }),
  });
  return toCustomer(result.data);
};

export const updateCustomer = async (
  id: string,
  customer: Omit<Customer, "id">,
): Promise<Customer> => {
  const result = await request<CustomerResponse>(`/pelanggan/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify({
      nama_pelanggan: customer.name,
      no_telepon: customer.phone || null,
      alamat: customer.address || null,
    }),
  });
  return toCustomer(result.data);
};


export const deleteCustomer = async (id: string): Promise<void> => {
  await request<{ success: true; message: string; data: { id_pelanggan: string } }>(
    `/pelanggan/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  );
};
