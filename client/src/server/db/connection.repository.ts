import "server-only";

import { query, queryOne, withTransaction } from "@/server/db/connect";
import { isValidUuid } from "@/server/db/uuid";

export type ConnectionStatus = "pending" | "accepted" | "rejected";

/** The public slice of the other party's account, shown on the request card. */
export type ConnectionProfile = {
  id: string;
  name: string;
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
    merchant_code: string;
    avatar_url: string;
    request_id: string | null;
    request_status: ConnectionStatus | null;
  }>(
    `SELECT u.id,
            u.name,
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
 * Creates the request, or reopens a previously declined one so the requester can try again. The
 * target lookup, self check and insert/upsert all happen in one statement: `outcome: "created"` is
 * the only case where a notification is owed, while `"existing"` means a pending or accepted request
 * already stands and the owner must not be notified twice.
 */
export async function createConnectionRequestByMerchantCode(
  fromUserId: string,
  merchantCode: string,
): Promise<CreateConnectionRequestResult> {
  const code = merchantCode.trim();
  if (!code || !isValidUuid(fromUserId)) return { outcome: "not_found" };

  const row = await queryOne<{
    outcome: "created" | "existing" | "self" | "not_found";
    request_id: string | null;
    request_status: ConnectionStatus | null;
    from_user_id: string | null;
    to_user_id: string | null;
    created_at: Date | null;
    updated_at: Date | null;
  }>(
    `WITH target AS (
       SELECT id FROM users WHERE merchant_code = $2
     ), upserted AS (
       INSERT INTO connection_requests (from_user_id, to_user_id)
       SELECT $1, id FROM target WHERE id <> $1
       ON CONFLICT (from_user_id, to_user_id) DO UPDATE
         SET status = 'pending',
             updated_at = now()
         WHERE connection_requests.status = 'rejected'
       RETURNING ${REQUEST_COLUMNS}
     ), existing AS (
       SELECT ${REQUEST_COLUMNS}
         FROM connection_requests
        WHERE from_user_id = $1
          AND to_user_id IN (SELECT id FROM target)
          AND to_user_id <> $1
          AND NOT EXISTS (SELECT 1 FROM upserted)
     )
     SELECT 'created' AS outcome,
            id, status, from_user_id, to_user_id, created_at, updated_at
       FROM upserted
     UNION ALL
     SELECT 'existing', id, status, from_user_id, to_user_id, created_at, updated_at
       FROM existing
     UNION ALL
     SELECT 'self', NULL, NULL, NULL, NULL, NULL, NULL
      WHERE EXISTS (SELECT 1 FROM target WHERE id = $1)
     UNION ALL
     SELECT 'not_found', NULL, NULL, NULL, NULL, NULL, NULL
      WHERE NOT EXISTS (SELECT 1 FROM target)
     LIMIT 1`,
    [fromUserId, code],
  );

  if (!row) return { outcome: "not_found" };
  if (row.outcome === "self" || row.outcome === "not_found") return { outcome: row.outcome };

  if (
    !row.request_id ||
    !row.request_status ||
    !row.from_user_id ||
    !row.to_user_id ||
    !row.created_at ||
    !row.updated_at
  ) {
    return { outcome: "not_found" };
  }

  return {
    outcome: row.outcome,
    request: {
      id: row.request_id,
      from_user_id: row.from_user_id,
      to_user_id: row.to_user_id,
      status: row.request_status,
      created_at: row.created_at,
      updated_at: row.updated_at,
    },
  };
}

/**
 * Both directions of the panel in one query: requests sent to `userId` (the merchant-code owner's
 * inbox) and requests `userId` sent. `direction` tags each row; the split and the inbox's
 * pending-first ordering happen here rather than in two separate round trips.
 */
export async function listConnectionRequests(
  userId: string,
): Promise<{ incoming: ConnectionRequest[]; outgoing: ConnectionRequest[] }> {
  if (!isValidUuid(userId)) return { incoming: [], outgoing: [] };

  const result = await query<JoinedRequestRow & { direction: "incoming" | "outgoing" }>(
    `SELECT 'incoming' AS direction,
            cr.id,
            cr.status,
            cr.created_at,
            cr.updated_at,
            u.id            AS user_id,
            u.name          AS user_name,
            u.merchant_code AS user_merchant_code,
            u.avatar_url    AS user_avatar_url
       FROM connection_requests cr
       JOIN users u ON u.id = cr.from_user_id
      WHERE cr.to_user_id = $1
     UNION ALL
     SELECT 'outgoing' AS direction,
            cr.id,
            cr.status,
            cr.created_at,
            cr.updated_at,
            u.id,
            u.name,
            u.merchant_code,
            u.avatar_url
       FROM connection_requests cr
       JOIN users u ON u.id = cr.to_user_id
      WHERE cr.from_user_id = $1`,
    [userId],
  );

  const incoming = result.rows.filter((row) => row.direction === "incoming");
  const outgoing = result.rows.filter((row) => row.direction === "outgoing");

  incoming.sort(
    (a, b) =>
      (a.status === "pending" ? 0 : 1) - (b.status === "pending" ? 0 : 1) ||
      b.created_at.getTime() - a.created_at.getTime(),
  );
  outgoing.sort((a, b) => b.created_at.getTime() - a.created_at.getTime());

  return { incoming: incoming.map(toRequest), outgoing: outgoing.map(toRequest) };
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

/**
 * Breaks an accepted connection. Scoped to the recipient (`to_user_id`) so only the merchant-code
 * owner can end it, and guarded by `status = 'accepted'` so a still-pending request stays the job of
 * accept/reject. The owner's per-repo overrides for this viewer are removed in the same transaction
 * so a later reconnect starts from the default (visible) state instead of resurrecting old toggles.
 */
export async function revokeConnectionRequest(
  id: string,
  toUserId: string,
): Promise<ConnectionRequestRow | null> {
  if (!isValidUuid(id) || !isValidUuid(toUserId)) return null;

  return withTransaction(async (client) => {
    const result = await client.query<ConnectionRequestRow>(
      `DELETE FROM connection_requests
        WHERE id = $1 AND to_user_id = $2 AND status = 'accepted'
        RETURNING ${REQUEST_COLUMNS}`,
      [id, toUserId],
    );

    const removed = result.rows[0] ?? null;
    if (!removed) return null;

    await client.query(
      `DELETE FROM repo_access ra
        USING projects p
        WHERE ra.project_id = p.id
          AND p.user_id = $1
          AND ra.viewer_id = $2`,
      [toUserId, removed.from_user_id],
    );

    return removed;
  });
}

/**
 * Everyone whose request the owner accepted — the accounts that can see the owner's repos. The owner
 * manages per-repo visibility against this list in Seeking Management.
 */
export async function listAcceptedViewers(
  ownerId: string,
): Promise<ConnectionProfile[]> {
  if (!isValidUuid(ownerId)) return [];

  const result = await query<{
    id: string;
    name: string;
    merchant_code: string;
    avatar_url: string;
  }>(
    `SELECT u.id,
            u.name,
            u.merchant_code,
            u.avatar_url
       FROM connection_requests cr
       JOIN users u ON u.id = cr.from_user_id
      WHERE cr.to_user_id = $1 AND cr.status = 'accepted'
      ORDER BY u.name ASC`,
    [ownerId],
  );

  return result.rows.map((row) => ({
    id: row.id,
    name: row.name,
    merchantCode: row.merchant_code,
    avatarUrl: row.avatar_url,
  }));
}

