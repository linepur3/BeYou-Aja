import { request } from './client';
import type { ApiEnvelope, Draft } from './types';

export const getDrafts = async () => (await request<ApiEnvelope<Draft[]>>('/pesanan-sementara')).data;

export const createDraft = async (customerId: string) => (
  await request<ApiEnvelope<Draft>>('/pesanan-sementara', {
    method: 'POST',
    data: { id_pelanggan: customerId, items: [] },
  })
).data;

export const getDraft = async (id: string) => (
  await request<ApiEnvelope<Draft>>(`/pesanan-sementara/${encodeURIComponent(id)}`)
).data;

export const addDraftItem = async (id: string, productId: string) => (
  await request<ApiEnvelope<Draft>>(`/pesanan-sementara/${encodeURIComponent(id)}/items`, {
    method: 'POST',
    data: { id_produk: productId, qty: 1 },
  })
).data;

export const updateDraftItem = async (id: string, detailId: string, qty: number) => (
  await request<ApiEnvelope<Draft>>(
    `/pesanan-sementara/${encodeURIComponent(id)}/items/${encodeURIComponent(detailId)}`,
    { method: 'PUT', data: { qty } },
  )
).data;

export const removeDraftItem = async (id: string, detailId: string) => (
  await request<ApiEnvelope<Draft>>(
    `/pesanan-sementara/${encodeURIComponent(id)}/items/${encodeURIComponent(detailId)}`,
    { method: 'DELETE' },
  )
).data;

export const updateDraft = async (id: string, values: { id_pelanggan?: string | null; catatan?: string | null }) => (
  await request<ApiEnvelope<Draft>>(`/pesanan-sementara/${encodeURIComponent(id)}`, {
    method: 'PUT',
    data: values,
  })
).data;

export const sendDraft = async (id: string) => (
  await request<ApiEnvelope<Draft>>(`/pesanan-sementara/${encodeURIComponent(id)}/kirim`, { method: 'PUT' })
).data;

export const cancelDraft = async (id: string) => (
  await request<ApiEnvelope<Draft>>(`/pesanan-sementara/${encodeURIComponent(id)}/batal`, {
    method: 'PUT',
    data: { alasan_batal: 'Dibatalkan oleh SPG' },
  })
).data;

export const deleteDraft = async (id: string) => request<ApiEnvelope<{ id_pesanan_sementara: string }>>(`/pesanan-sementara/${encodeURIComponent(id)}`, { method: 'DELETE' });
