import { request, ApiRequestError } from './client';

export { ApiRequestError } from './client';

export type AuthUser = {
  id_pengguna: string;
  username: string;
  email?: string | null;
  nama_lengkap: string;
  role: 'ADMIN' | 'SPG' | 'KASIR';
  is_aktif: boolean;
};

type ApiResponse<T> = { success: true; data: T };

export const getCurrentUser = async (): Promise<AuthUser | null> => {
  try {
    const response = await request<ApiResponse<{ user: AuthUser }>>('/auth/me');
    return response.data.user;
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 401) return null;
    throw error;
  }
};

export const login = async (identifier: string, password: string): Promise<AuthUser> => {
  const response = await request<ApiResponse<{ user: AuthUser }>>('/auth/login', {
    method: 'POST',
    data: { identifier, password },
  });
  return response.data.user;
};

export const requestPasswordReset = async (email: string): Promise<void> => {
  await request('/auth/password/forgot', { method: 'POST', data: { email } });
};

export const resetPassword = async (token: string, password: string): Promise<void> => {
  await request('/auth/password/reset', { method: 'POST', data: { token, password } });
};

export const logout = async (): Promise<void> => {
  await request('/auth/logout', { method: 'POST' });
};
