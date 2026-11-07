"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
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
    await markNotificationRead(id);
    queryClient.setQueryData(notificationsQueryKey, (current: unknown) => {
      const c = current as { success?: boolean; notifications?: ApiNotification[] } | undefined;
      if (!c || !c.success) return current;
      return { ...c, notifications: (c.notifications ?? []).map((n) => (n.id === id ? { ...n, read: true } : n)) };
    });
  }

  async function markAllRead() {
    await markAllNotificationsRead();
    queryClient.setQueryData(notificationsQueryKey, (current: unknown) => {
      const c = current as { success?: boolean; notifications?: ApiNotification[] } | undefined;
      if (!c || !c.success) return current;
      return { ...c, notifications: (c.notifications ?? []).map((n) => ({ ...n, read: true })) };
    });
  }

  return { notifications, isPending, markRead, markAllRead };
}
