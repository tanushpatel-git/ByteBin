import "server-only";

import { query, queryOne } from "@/server/db/connect";
import { isValidUuid } from "@/server/db/uuid";

export type ConnectionStatus = "pending" | "accepted" | "rejected";

/** The public slice of the other party's account, shown on the request card. */
export type ConnectionProfile = {
  id: string;
  name: string;
  role: string;
  merchantCode: string;
  avatarUrl: string;
};

export type ConnectionRequest = {
  id: string;
  status: ConnectionStatus;
  createdAt: string;
  updatedAt: string;
  /** The requester in a received list, or the merchant-code owner in a sent list. */
  user: ConnectionProfile;
};

export type ConnectionRequestRow = {
  id: string;
  from_user_id: string;
  to_user_id: string;
  status: ConnectionStatus;
  created_at: Date;
  updated_at: Date;
};

/** A merchant-code owner plus the viewer's existing request to them, resolved in one query. */
export type MerchantProfileWithRequest = ConnectionProfile & {
  request: { id: string; status: ConnectionStatus } | null;
};

export type CreateConnectionRequestResult =
  | { outcome: "created" | "existing"; request: ConnectionRequestRow }
  | { outcome: "self" | "not_found" };

const REQUEST_COLUMNS = "id, from_user_id, to_user_id, status, created_at, updated_at";

type JoinedRequestRow = {
  id: string;
  status: ConnectionStatus;
  created_at: Date;
  updated_at: Date;
  user_id: string;
  user_name: string;
  user_role: string;
  user_merchant_code: string;
  user_avatar_url: string;
};

function toRequest(row: JoinedRequestRow): ConnectionRequest {
  return {
    id: row.id,
    status: row.status,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    user: {
      id: row.user_id,
      name: row.user_name,
      role: row.user_role,
      merchantCode: row.user_merchant_code,
      avatarUrl: row.user_avatar_url,
    },
  };
}

/**
 * Resolves a merchant code to its owner and, in the same row, the viewer's existing request to that
 * owner. The lookup page needs both, so a separate profile read followed by a request read would be
 * a needless second round trip.
 */
export async function findMerchantProfileWithRequest(
  viewerId: string,
  merchantCode: string,
): Promise<MerchantProfileWithRequest | null> {
  const code = merchantCode.trim();
  if (!code || !isValidUuid(viewerId)) return null;

  const row = await queryOne<{
    id: string;
    name: string;
    role: string;
    merchant_code: string;
    avatar_url: string;
    request_id: string | null;
    request_status: ConnectionStatus | null;
  }>(
    `SELECT u.id,
            u.name,
            u.role,
            u.merchant_code,
            u.avatar_url,
            cr.id     AS request_id,
            cr.status AS request_status
       FROM users u
       LEFT JOIN connection_requests cr
              ON cr.from_user_id = $1 AND cr.to_user_id = u.id
      WHERE u.merchant_code = $2`,
    [viewerId, code],
  );

  if (!row) return null;

  return {
    id: row.id,
    name: row.name,
    role: row.role,
    merchantCode: row.merchant_code,
    avatarUrl: row.avatar_url,
    request:
      row.request_id && row.request_status
        ? { id: row.request_id, status: row.request_status }
        : null,
  };
}

export async function findConnectionRequestById(id: string): Promise<ConnectionRequestRow | null> {
  if (!isValidUuid(id)) return null;

  return queryOne<ConnectionRequestRow>(
    `SELECT ${REQUEST_COLUMNS} FROM connection_requests WHERE id = $1`,
    [id],
  );
}

/**
 * Creates the request, or reopens a previously declined one so the requester can try again. Returns
 * `created: true` only when a notification is owed — a pending or accepted request is returned as-is
 * and the caller must not notify the code owner a second time.
 */
export async function createConnectionRequest(
  fromUserId: string,
  toUserId: string,
): Promise<{ request: ConnectionRequestRow; created: boolean } | null> {
  if (!isValidUuid(fromUserId) || !isValidUuid(toUserId)) return null;

  const inserted = await queryOne<ConnectionRequestRow>(
    `INSERT INTO connection_requests (from_user_id, to_user_id)
     VALUES ($1, $2)
     ON CONFLICT (from_user_id, to_user_id) DO NOTHING
     RETURNING ${REQUEST_COLUMNS}`,
    [fromUserId, toUserId],
  );

  if (inserted) return { request: inserted, created: true };

  const existing = await findConnectionRequestBetween(fromUserId, toUserId);
  if (!existing) return null;
  if (existing.status !== "rejected") return { request: existing, created: false };

  const reopened = await queryOne<ConnectionRequestRow>(
    `UPDATE connection_requests
        SET status = 'pending',
            updated_at = now()
      WHERE id = $1 AND status = 'rejected'
      RETURNING ${REQUEST_COLUMNS}`,
    [existing.id],
  );

  return { request: reopened ?? existing, created: Boolean(reopened) };
}

/** Everyone who has asked to connect with `userId` (the merchant-code owner's inbox), pending first. */
export async function listIncomingConnectionRequests(userId: string): Promise<ConnectionRequest[]> {
  if (!isValidUuid(userId)) return [];

  const result = await query<JoinedRequestRow>(
    `SELECT cr.id,
            cr.status,
            cr.created_at,
            cr.updated_at,
            u.id            AS user_id,
            u.name          AS user_name,
            u.role          AS user_role,
            u.merchant_code AS user_merchant_code,
            u.avatar_url    AS user_avatar_url
       FROM connection_requests cr
       JOIN users u ON u.id = cr.from_user_id
      WHERE cr.to_user_id = $1
      ORDER BY CASE WHEN cr.status = 'pending' THEN 0 ELSE 1 END, cr.created_at DESC`,
    [userId],
  );

  return result.rows.map(toRequest);
}

/** Everyone `userId` (the requester) has asked to connect with, so the panel can show each status. */
export async function listOutgoingConnectionRequests(userId: string): Promise<ConnectionRequest[]> {
  if (!isValidUuid(userId)) return [];

  const result = await query<JoinedRequestRow>(
    `SELECT cr.id,
            cr.status,
            cr.created_at,
            cr.updated_at,
            u.id            AS user_id,
            u.name          AS user_name,
            u.role          AS user_role,
            u.merchant_code AS user_merchant_code,
            u.avatar_url    AS user_avatar_url
       FROM connection_requests cr
       JOIN users u ON u.id = cr.to_user_id
      WHERE cr.from_user_id = $1
      ORDER BY cr.created_at DESC`,
    [userId],
  );

  return result.rows.map(toRequest);
}

/**
 * Accepts or rejects a pending request. Scoped to the recipient so a request id cannot be resolved
 * by anyone else, and guarded by `status = 'pending'` so an already-handled request stays final.
 */
export async function respondToConnectionRequest(
  id: string,
  toUserId: string,
  status: Extract<ConnectionStatus, "accepted" | "rejected">,
): Promise<ConnectionRequestRow | null> {
  if (!isValidUuid(id) || !isValidUuid(toUserId)) return null;

  return queryOne<ConnectionRequestRow>(
    `UPDATE connection_requests
        SET status = $3,
            updated_at = now()
      WHERE id = $1 AND to_user_id = $2 AND status = 'pending'
      RETURNING ${REQUEST_COLUMNS}`,
    [id, toUserId, status],
  );
}

/** Accounts whose merchant codes the viewer has an accepted connection to (i.e. can view their libraries). */
export async function listAcceptedOwners(viewerId: string): Promise<{ id: string; name: string }[]> {
  if (!isValidUuid(viewerId)) return [];

  const result = await query<{ id: string; name: string }>(
    `SELECT u.id, u.name
       FROM connection_requests cr
       JOIN users u ON u.id = cr.to_user_id
      WHERE cr.from_user_id = $1 AND cr.status = 'accepted'`,
    [viewerId],
  );

  return result.rows;
}

/** True when `viewerId` has an accepted connection to `ownerId`. */
export async function hasAcceptedConnection(viewerId: string, ownerId: string): Promise<boolean> {
  if (!isValidUuid(viewerId) || !isValidUuid(ownerId)) return false;

  const row = await queryOne<{ id: string }>(
    `SELECT id FROM connection_requests
      WHERE from_user_id = $1 AND to_user_id = $2 AND status = 'accepted'`,
    [viewerId, ownerId],
  );

  return Boolean(row);
}
