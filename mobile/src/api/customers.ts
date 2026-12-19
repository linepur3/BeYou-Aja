import { allPages, request } from './client';
import type { ApiEnvelope, Customer } from './types';

export const getCustomers = () => allPages<Customer>('/pelanggan');

export async function createCustomer(input: {
  nama_pelanggan: string;
  no_telepon?: string;
  alamat?: string;
}): Promise<Customer> {
  const result = await request<ApiEnvelope<Customer>>('/pelanggan', {
    method: 'POST',
    data: input,
  });
  return result.data;
}

export async function updateCustomer(id: string, input: { nama_pelanggan: string; no_telepon?: string; alamat?: string }): Promise<Customer> {
  const result = await request<ApiEnvelope<Customer>>(`/pelanggan/${encodeURIComponent(id)}`, { method: 'PUT', data: input });
  return result.data;
}
