import { clearToken, request, saveToken } from './client';
import type { ApiEnvelope, User } from './types';

export async function login(username: string, password: string): Promise<User> {
  const result = await request<ApiEnvelope<{ user: User; access_token: string }>>('/auth/login', {
    method: 'POST',
    data: { username, password },
  });

  await saveToken(result.data.access_token);
  if (result.data.user.role !== 'SPG') {
    await clearToken();
    throw new Error('Aplikasi ini hanya dapat digunakan oleh akun SPG.');
  }

  return result.data.user;
}

export async function currentSession(): Promise<User> {
  return (await request<ApiEnvelope<{ user: User }>>('/auth/me')).data.user;
}

export const me = currentSession;

export async function logout(): Promise<void> {
  try {
    await request('/auth/logout', { method: 'POST' });
  } finally {
    await clearToken();
  }
}


export async function updateOwnEmail(email: string): Promise<User> {
  return (await request<ApiEnvelope<User>>('/auth/email', {
    method: 'PATCH',
    data: { email },
  })).data;
}

export async function changeOwnPassword(current_password: string, new_password: string): Promise<User> {
  const result = await request<ApiEnvelope<{ user: User; access_token: string }>>('/auth/password/change', {
    method: 'PATCH',
    data: { current_password, new_password },
  });
  await saveToken(result.data.access_token);
  return result.data.user;
}
