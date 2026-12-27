import { request } from './client';

export type ManagedUser = {
  id_pengguna: string;
  username: string;
  email: string | null;
  nama_lengkap: string;
  role: 'ADMIN' | 'SPG' | 'KASIR';
  roles?: Array<'ADMIN' | 'SPG' | 'KASIR'>;
  is_aktif: boolean;
  dibuat_pada?: string;
};

type ApiResponse<T> = { success: true; data: T };

export const getUsers = async (signal?: AbortSignal): Promise<ManagedUser[]> => {
  const response = await request<ApiResponse<ManagedUser[]>>('/pengguna', { signal });
  return response.data;
};

export const registerUser = async (input: {
  username: string;
  email: string;
  password: string;
  roles: ManagedUser['role'][];
}): Promise<ManagedUser> => {
  const response = await request<ApiResponse<ManagedUser>>('/pengguna', {
    method: 'POST',
    data: input,
  });
  return response.data;
};

export const updateUserRoles = async (id: string, roles: ManagedUser['role'][]): Promise<ManagedUser> => {
  const response = await request<ApiResponse<ManagedUser>>(`/pengguna/${encodeURIComponent(id)}/roles`, {
    method: 'PATCH',
    data: { roles },
  });
  return response.data;
};

export const updateUserEmail = async (id: string, email: string): Promise<ManagedUser> => {
  const response = await request<ApiResponse<ManagedUser>>(`/pengguna/${encodeURIComponent(id)}/email`, { method: 'PATCH', data: { email } });
  return response.data;
};

export const updateUserPassword = async (id: string, password: string): Promise<void> => {
  await request(`/pengguna/${encodeURIComponent(id)}/password`, { method: 'PATCH', data: { password } });
};

export const updateUserStatus = async (id: string, isActive: boolean): Promise<ManagedUser> => {
  const response = await request<ApiResponse<ManagedUser>>(`/pengguna/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    data: { is_aktif: isActive },
  });
  return response.data;
};
