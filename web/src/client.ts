import axios, {
  type AxiosProgressEvent,
  type AxiosRequestConfig,
  type AxiosResponse,
} from 'axios';

type ApiErrorPayload = {
  error?: {
    code?: string;
    message?: string;
    details?: Array<{ message?: string }>;
  };
};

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

export type ApiTransferOptions = Pick<ApiRequestConfig, 'signal' | 'onUploadProgress' | 'onDownloadProgress'>;

export class ApiRequestError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api').replace(/\/+$/, '');

export const apiClient = axios.create({
  baseURL: `${apiBaseUrl}/`,
  timeout: 30000,
  withCredentials: true,
  headers: { Accept: 'application/json' },
});

apiClient.interceptors.request.use((config) => {
  config.headers.set('Accept', 'application/json');
  return config;
});

apiClient.interceptors.response.use(
  (response: AxiosResponse) => response,
  (error: unknown) => {
    if (axios.isCancel(error)) return Promise.reject(error);
    if (!axios.isAxiosError<ApiErrorPayload>(error)) return Promise.reject(error);

    const status = error.response?.status ?? 0;
    if (status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('beyou-auth-expired'));
    }

    const payload = error.response?.data;
    const detail = payload?.error?.details?.find((item) => item.message)?.message;
    let message = detail ?? payload?.error?.message;
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      message = 'API tidak merespons dalam 30 detik. Coba lagi.';
    } else if (!error.response) {
      message = 'Tidak dapat terhubung ke API. Pastikan server berjalan.';
    } else if (!message) {
      message = `Permintaan API gagal (${status}).`;
    }

    return Promise.reject(new ApiRequestError(message, status, payload?.error?.code ?? error.code));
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
  const response = await apiClient.request<T>({
    ...axiosConfig,
    url: path,
    ...(onUploadProgress ? { onUploadProgress: mapProgress(onUploadProgress) } : {}),
    ...(onDownloadProgress ? { onDownloadProgress: mapProgress(onDownloadProgress) } : {}),
  });
  return response.data;
}
