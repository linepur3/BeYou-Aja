import { request, ApiRequestError } from './client';

export { ApiRequestError } from './client';

export type AuthUser = {
  id_pengguna: string;
  username: string;
  email?: string | null;
  nama_lengkap: string;
  role: 'ADMIN' | 'SPG' | 'KASIR';
  roles?: Array<'ADMIN' | 'SPG' | 'KASIR'>;
  is_aktif: boolean;
};

type ApiResponse<T> = { success: true; data: T };
type LoginResponse = {
  user: AuthUser;
  requires_initial_setup?: boolean;
};

export const getCurrentUser = async (): Promise<AuthUser | null> => {
  try {
    const response = await request<ApiResponse<{ user: AuthUser }>>('/auth/me');
    return response.data.user;
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 401) return null;
    throw error;
  }
};

export const login = async (identifier: string, password: string): Promise<LoginResponse> => {
  const response = await request<ApiResponse<LoginResponse>>('/auth/login', {
    method: 'POST',
    data: { identifier, password, role: 'ADMIN' },
  });
  return response.data;
};

export const completeInitialSetup = async (
  original_password: string,
  username: string,
  email: string,
  password: string,
): Promise<AuthUser> => {
  const response = await request<ApiResponse<{ user: AuthUser }>>('/auth/initial-setup', {
    method: 'POST',
    data: { original_password, username, email, password },
  });
  return response.data.user;
};

export type PasswordResetRequestResult = {
  reset_url?: string;
  dev_otp?: string;
  message?: string;
};

export const requestPasswordReset = async (email: string): Promise<PasswordResetRequestResult> => {
  const response = await request<{ success: true; message?: string; data?: { reset_url?: string; dev_otp?: string } }>(
    '/auth/password/reset/request',
    {
      method: 'POST',
      data: { email },
    },
  );
  return {
    ...(response.data ?? {}),
    ...(response.message ? { message: response.message } : {}),
  };
};

export const resetPassword = async (
  payload: { token: string; password: string } | { email: string; otp: string; password: string },
): Promise<void> => {
  await request('/auth/password/reset', { method: 'POST', data: payload });
};

export const updateOwnEmail = async (email: string): Promise<AuthUser> => {
  const response = await request<ApiResponse<AuthUser>>('/auth/email', { method: 'PATCH', data: { email } });
  return response.data;
};

export const changeOwnPassword = async (current_password: string, new_password: string): Promise<AuthUser> => {
  const response = await request<ApiResponse<{ user: AuthUser; access_token: string }>>('/auth/password/change', {
    method: 'PATCH',
    data: { current_password, new_password },
  });
  return response.data.user;
};

export const logout = async (): Promise<void> => { await request('/auth/logout', { method: 'POST' }); };
