import { apiFetch } from "@/lib/http/api-client";

export type ApiNotification = {
  id: string;
  title: string;
  message: string;
  source: "ByteBin" | "User";
  createdAt: string;
  read: boolean;
};

export async function getNotifications(): Promise<{ success: boolean; notifications?: ApiNotification[]; message?: string }> {
  return apiFetch("/api/notifications");
}

export async function markNotificationRead(id: string): Promise<{ success: boolean; message?: string }> {
  return apiFetch(`/api/notifications/${id}`, { method: "PATCH" });
}

export async function markAllNotificationsRead(): Promise<{ success: boolean; message?: string }> {
  return apiFetch("/api/notifications", { method: "PATCH", body: JSON.stringify({ all: true }) });
}
