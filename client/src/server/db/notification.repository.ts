import "server-only";

import { query, queryOne } from "@/server/db/connect";
import { isValidUuid } from "@/server/db/uuid";

export type NotificationRow = {
  id: string;
  user_id: string;
  title: string;
  message: string;
  source: "bytebin" | "user";
  read: boolean;
  created_at: Date;
};

export type Notification = {
  id: string;
  title: string;
  message: string;
  source: "ByteBin" | "User";
  createdAt: string;
  read: boolean;
};

export function toNotification(row: NotificationRow): Notification {
  return {
    id: row.id,
    title: row.title,
    message: row.message,
    source: row.source === "bytebin" ? "ByteBin" : "User",
    createdAt: row.created_at.toISOString(),
    read: row.read,
  };
}

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export async function pruneOldNotifications(userId?: string): Promise<void> {
  if (userId && isValidUuid(userId)) {
    await query(`DELETE FROM notifications WHERE user_id = $1 AND created_at < now() - interval '30 days'`, [userId]);
  } else {
    await query(`DELETE FROM notifications WHERE created_at < now() - interval '30 days'`);
  }
}

export async function listNotifications(userId: string): Promise<Notification[]> {
  if (!isValidUuid(userId)) return [];
  await pruneOldNotifications(userId);
  const result = await query<NotificationRow>(
    `SELECT id, user_id, title, message, source, read, created_at
       FROM notifications
      WHERE user_id = $1 AND created_at >= now() - interval '30 days'
      ORDER BY created_at DESC`,
    [userId],
  );
  return result.rows.map(toNotification);
}

export async function createNotification(input: {
  userId: string;
  title: string;
  message: string;
  source?: "bytebin" | "user";
}): Promise<Notification | null> {
  if (!isValidUuid(input.userId)) return null;
  await pruneOldNotifications(input.userId);
  const row = await queryOne<NotificationRow>(
    `INSERT INTO notifications (user_id, title, message, source)
     VALUES ($1, $2, $3, $4)
     RETURNING id, user_id, title, message, source, read, created_at`,
    [input.userId, input.title, input.message, input.source ?? "bytebin"],
  );
  return row ? toNotification(row) : null;
}

export async function markNotificationRead(id: string, userId: string): Promise<boolean> {
  if (!isValidUuid(id) || !isValidUuid(userId)) return false;
  const row = await queryOne<{ id: string }>(
    `UPDATE notifications SET read = true WHERE id = $1 AND user_id = $2 RETURNING id`,
    [id, userId],
  );
  return Boolean(row);
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  if (!isValidUuid(userId)) return;
  await query(`UPDATE notifications SET read = true WHERE user_id = $1`, [userId]);
}
