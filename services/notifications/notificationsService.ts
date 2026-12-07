import { readAppConfig } from '../../constants/config';
import { ptAO } from '../../locales/pt-AO';
import { getSupabaseClient } from '../supabase/client';
import { useAuthStore } from '../../store/useAuthStore';
import {
  demoFetchMyNotifications,
  demoMarkNotificationRead,
} from '../demo/demoService';

export interface NotificationCapabilityState {
  enabled: boolean;
  reason: string;
  token: string | null;
}

export function getNotificationCapabilityState(): NotificationCapabilityState {
  const config = readAppConfig();
  return {
    enabled: config.isNotificationsConfigured,
    reason: config.isNotificationsConfigured
      ? ptAO.profile.pushNotifications.readyLabel
      : ptAO.profile.pushNotifications.pendingLabel,
    token: null,
  };
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  type: string;
  is_read: boolean;
  created_at: string;
}

export async function fetchMyNotifications(): Promise<{
  ok: boolean;
  notifications: AppNotification[];
  message?: string;
}> {
  if (useAuthStore.getState().isDemoMode) {
    return demoFetchMyNotifications();
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, notifications: [], message: 'Supabase não configurado.' };
  }

  const { data, error } = await supabase
    .from('notifications')
    .select('id,title,body,type,is_read,created_at')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) {
    return { ok: false, notifications: [], message: error.message };
  }
  return { ok: true, notifications: (data ?? []) as AppNotification[] };
}

export async function markNotificationRead(
  notificationId: string
): Promise<{ ok: boolean; message?: string }> {
  if (useAuthStore.getState().isDemoMode) {
    return demoMarkNotificationRead(notificationId);
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, message: 'Supabase não configurado.' };
  }

  const { data, error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId)
    .select('id');
  if (error) return { ok: false, message: error.message };
  if (!data?.length) {
    return { ok: false, message: 'Notificação não encontrada ou sem permissão.' };
  }
  return { ok: true };
}
