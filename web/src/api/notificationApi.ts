import { request } from './client';

export type NotificationCategory = 'auth' | 'users' | 'orders' | 'sales' | 'products' | 'stock' | 'customers' | 'system';
export type AppNotification = {
  id_notifikasi: string;
  category: NotificationCategory;
  type: string;
  title: string;
  message: string;
  entity_type: string | null;
  entity_id: string | null;
  is_read: number;
  created_at: string;
  actor_name: string | null;
};
export type NotificationPreference = { category: NotificationCategory; enabled: boolean };
export type NotificationListResponse = { success: boolean; data: AppNotification[]; unread_count: number };

export const getNotifications = () => request<NotificationListResponse>('notifikasi?limit=60');
export const getNotificationPreferences = () => request<{ success: boolean; data: NotificationPreference[] }>('notifikasi/preferences');
export const saveNotificationPreferences = (preferences: Partial<Record<NotificationCategory, boolean>>) =>
  request<{ success: boolean; data: NotificationPreference[] }>('notifikasi/preferences', { method: 'PUT', data: { preferences } });
export const markNotificationRead = (id: string) => request<{ success: boolean }>(`notifikasi/${encodeURIComponent(id)}/read`, { method: 'PATCH' });
export const markAllNotificationsRead = () => request<{ success: boolean }>('notifikasi/read-all', { method: 'PATCH' });
export const deleteNotification = (id: string) => request<{ success: boolean }>(`notifikasi/${encodeURIComponent(id)}`, { method: 'DELETE' });
