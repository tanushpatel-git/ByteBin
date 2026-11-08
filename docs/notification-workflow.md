# Notification System Workflow

## Overview
ByteBin notifications are persisted per user in Postgres (`notifications` table). Each notification stores title, message, source (`bytebin` or `user`), read state, and creation time. Rows older than 30 days are pruned lazily on read and insert, so only the last 30 days of activity are retained.

## Data Flow
1. A notification is created via `POST /api/notifications` (system or another user targeting themselves).
2. On `GET /api/notifications`, the server prunes rows older than 30 days and returns the remaining notifications ordered newest-first in **one round trip**: the prune is a data-modifying CTE (`WITH pruned AS (DELETE …) SELECT …`) inside `listNotifications`.
3. The client (`useNotifications`) caches results with TanStack Query and exposes `markRead` / `markAllRead`.
4. The dashboard bell icon switches to `BellRing` with an indicator when any unread notification exists.
5. Clicking the bell opens a modal showing the 5 latest notifications.
6. The `/dashboard/notifications` page shows all notifications within the 30-day window, with filters (All, Unread, ByteBin, User) and mark-all-read.

## Retention
- `notifications` rows with `created_at < now() - 30 days` are deleted lazily on list and create.
- The prune is folded into the same statement as the read/write: `listNotifications` uses `WITH pruned AS (DELETE …) SELECT …`, and `createNotification` uses `WITH pruned AS (DELETE …) INSERT …`. There is no separate `pruneOldNotifications()` call or extra round trip.
- No background job is required; pruning happens on the request path.

## API
- `GET /api/notifications` — list current user's notifications.
- `POST /api/notifications` — create `{ title, message, source?, userId? }` (self only).
- `PATCH /api/notifications` — `{ all: true }` marks all read.
- `PATCH /api/notifications/:id` — marks one read.

## Files
- `client/src/server/db/schema.ts` — `notifications` table.
- `client/src/server/db/notification.repository.ts` — repository; the 30-day prune is a CTE inside `listNotifications` and `createNotification`.
- `client/src/app/api/notifications/route.ts` — list/create/mark-all.
- `client/src/app/api/notifications/[id]/route.ts` — mark one.
- `client/src/features/dashboard/api/notifications.ts` — client API.
- `client/src/features/dashboard/hooks/useNotifications.ts` — React Query hook.
- `client/src/features/dashboard/components/NotificationModal.tsx` — bell modal (5 latest).
- `client/src/features/dashboard/components/NotificationsPanel.tsx` — full page.
- `client/src/features/dashboard/notifications.ts` — legacy mock data (unused).
