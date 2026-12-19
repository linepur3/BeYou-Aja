import axios, {
  type AxiosProgressEvent,
  type AxiosRequestConfig,
} from 'axios';
import * as SecureStore from 'expo-secure-store';
import type { ApiEnvelope } from './types';

declare const process: {
  env: { EXPO_PUBLIC_API_BASE_URL?: string };
};

const API_URL = (process.env.EXPO_PUBLIC_API_BASE_URL || 'http://10.0.2.2:3000/api').replace(/\/+$/, '');
const TOKEN_KEY = 'beyou.access_token';

let tokenExpiredHandler: (() => void) | undefined;

export const onTokenExpired = (handler: () => void) => {
  tokenExpiredHandler = handler;
};

export const getToken = () => SecureStore.getItemAsync(TOKEN_KEY);
export const saveToken = (token: string) => SecureStore.setItemAsync(TOKEN_KEY, token);
export const clearToken = () => SecureStore.deleteItemAsync(TOKEN_KEY);

export type TransferProgress = {
  loaded: number;
  total?: number;
  percentage?: number;
  rate?: number;
};

export type ApiRequestConfig = Omit<AxiosRequestConfig, 'onUploadProgress' | 'onDownloadProgress'> & {
  onUploadProgress?: (progress: TransferProgress) => void;
  onDownloadProgress?: (progress: TransferProgress) => void;
};

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
    this.name = 'ApiError';
  }
}

type ApiErrorPayload = {
  error?: {
    code?: string;
    message?: string;
    details?: Array<{ message?: string }>;
  };
};

const axiosClient = axios.create({
  baseURL: `${API_URL}/`,
  timeout: 15000,
  headers: { Accept: 'application/json' },
});

axiosClient.interceptors.request.use(async (config) => {
  const accessToken = await getToken();
  config.headers.set('Accept', 'application/json');
  if (accessToken) config.headers.set('Authorization', `Bearer ${accessToken}`);
  else config.headers.delete('Authorization');
  return config;
});

axiosClient.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (axios.isCancel(error)) return Promise.reject(error);
    if (!axios.isAxiosError<ApiErrorPayload>(error)) return Promise.reject(error);

    const status = error.response?.status ?? 0;
    if (status === 401) {
      await clearToken();
      tokenExpiredHandler?.();
    }

    const payload = error.response?.data;
    const detail = payload?.error?.details?.find((item) => item.message)?.message;
    let message = detail ?? payload?.error?.message;
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      message = `API tidak merespons dalam 15 detik (${API_URL}). Periksa server dan alamat API.`;
    } else if (!error.response) {
      message = `Tidak tersambung ke API (${API_URL}). Periksa server dan alamat API.`;
    } else if (!message) {
      message = `Permintaan gagal (${status}).`;
    }

    return Promise.reject(new ApiError(message, status, payload?.error?.code ?? error.code));
  },
);

const mapProgress = (callback?: (progress: TransferProgress) => void) => (
  event: AxiosProgressEvent,
) => callback?.({
  loaded: event.loaded,
  ...(event.total === undefined ? {} : { total: event.total }),
  ...(event.progress === undefined ? {} : { percentage: Math.round(event.progress * 100) }),
  ...(event.rate === undefined ? {} : { rate: event.rate }),
});

export async function request<T>(path: string, config: ApiRequestConfig = {}): Promise<T> {
  const { onUploadProgress, onDownloadProgress, ...axiosConfig } = config;
  const response = await axiosClient.request<T>({
    ...axiosConfig,
    url: path,
    ...(onUploadProgress ? { onUploadProgress: mapProgress(onUploadProgress) } : {}),
    ...(onDownloadProgress ? { onDownloadProgress: mapProgress(onDownloadProgress) } : {}),
  });
  return response.data;
}

export async function allPages<T>(path: string): Promise<T[]> {
  const querySeparator = path.includes('?') ? '&' : '?';
  const first = await request<ApiEnvelope<T[]> & { meta?: { total_pages: number } }>(
    `${path}${querySeparator}page=1&limit=100`,
  );
  const results = [...first.data];

  for (let page = 2; page <= (first.meta?.total_pages ?? 1); page += 1) {
    const next = await request<ApiEnvelope<T[]>>(`${path}${querySeparator}page=${page}&limit=100`);
    results.push(...next.data);
  }

  return results;
}
