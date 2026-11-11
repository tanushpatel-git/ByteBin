"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { broadcastQueryInvalidate } from "@/lib/cross-tab/sync";
import { getNotifications, markAllNotificationsRead, markNotificationRead, type ApiNotification } from "../api/notifications";

export const notificationsQueryKey = ["dashboard", "notifications"] as const;

export function useNotifications() {
  const queryClient = useQueryClient();
  const { data, isPending } = useQuery({
    queryKey: notificationsQueryKey,
    queryFn: () => getNotifications(),
  });

  const notifications: ApiNotification[] = data && data.success ? (data.notifications ?? []) : [];

  async function markRead(id: string) {
    const result = await markNotificationRead(id);
    if (!result.success) return;

    queryClient.setQueryData(notificationsQueryKey, (current: unknown) => {
      const c = current as { success?: boolean; notifications?: ApiNotification[] } | undefined;
      if (!c || !c.success) return current;
      return { ...c, notifications: (c.notifications ?? []).map((n) => (n.id === id ? { ...n, read: true } : n)) };
    });
    broadcastQueryInvalidate(notificationsQueryKey);
  }

  async function markAllRead() {
    const result = await markAllNotificationsRead();
    if (!result.success) return;

    queryClient.setQueryData(notificationsQueryKey, (current: unknown) => {
      const c = current as { success?: boolean; notifications?: ApiNotification[] } | undefined;
      if (!c || !c.success) return current;
      return { ...c, notifications: (c.notifications ?? []).map((n) => ({ ...n, read: true })) };
    });
    broadcastQueryInvalidate(notificationsQueryKey);
  }

  return { notifications, isPending, markRead, markAllRead };
}
