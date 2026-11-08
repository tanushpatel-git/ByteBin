import "server-only";

import { queryOne } from "@/server/db/connect";
import { isValidUuid } from "@/server/db/uuid";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  navyCode: string;
  merchantCode: string;
  avatarUrl: string;
  /** False for accounts created through Google/GitHub only, so settings can offer to set a password. */
  hasPassword: boolean;
};

/** A row of `users`, snake_case as Postgres stores it. The Mongo era's `_id` is now `id`. */
export type UserRow = {
  id: string;
  name: string;
  email: string;
  password: string;
  navy_code: string;
  role: string;
  merchant_code: string;
  firebase_uid: string;
  auth_provider: string;
  avatar_url: string;
  avatar_file_id: string;
  created_at: Date;
  updated_at: Date;
};

/** Everything needed to insert a user. `role` falls back to the column default, `student`. */
export type NewUser = {
  name: string;
  email: string;
  password?: string;
  role?: string;
  merchantCode: string;
  firebaseUid?: string;
  authProvider?: string;
};

const USER_COLUMNS = "id, name, email, password, navy_code, role, merchant_code, firebase_uid, auth_provider, avatar_url, avatar_file_id";

/** Roles a signed-in visitor may pick from the dashboard. Mirror of `AUTH_ROLES` on the client. */
const USER_ROLES = new Set(["student", "developer"]);

/** Postgres raises this from a unique index. It is the only constraint error these paths expect. */
const UNIQUE_VIOLATION = "23505";

export function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: string }).code === UNIQUE_VIOLATION;
}

export function toSessionUser(user: UserRow): SessionUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    navyCode: user.navy_code,
    merchantCode: user.merchant_code,
    avatarUrl: user.avatar_url,
    hasPassword: Boolean(user.password),
  };
}

export async function findUserByEmail(email: string): Promise<UserRow | null> {
  return queryOne<UserRow>(`SELECT ${USER_COLUMNS} FROM users WHERE email = $1`, [email]);
}

export async function findUserById(id: string): Promise<UserRow | null> {
  if (!isValidUuid(id)) return null;

  return queryOne<UserRow>(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [id]);
}

/**
 * Inserts a user, or returns null when the email is already taken. The unique index *is* the check:
 * a prior `findUserByEmail` would leave a window where two concurrent sign-ups both pass it and the
 * loser's insert fails with a constraint error the route would report as a 500.
 */
export async function createUser(user: NewUser): Promise<UserRow | null> {
  try {
    return await queryOne<UserRow>(
      `INSERT INTO users (name, email, password, role, merchant_code, firebase_uid, auth_provider)
       VALUES ($1, $2, COALESCE($3, ''), COALESCE($4, 'student'), $5, COALESCE($6, ''), COALESCE($7, 'password'))
       RETURNING ${USER_COLUMNS}`,
      [
        user.name,
        user.email,
        user.password ?? null,
        user.role ?? null,
        user.merchantCode,
        user.firebaseUid ?? null,
        user.authProvider ?? null,
      ],
    );
  } catch (error) {
    if (isUniqueViolation(error)) return null;
    throw error;
  }
}

/**
 * Permanently removes an account. `refresh_tokens.user_id` is `ON DELETE CASCADE`, so every
 * session row dies with the user and there is nothing left to revoke afterwards. Returns the
 * deleted id, or null when the id is malformed or the account no longer exists.
 */
export async function deleteUser(id: string): Promise<string | null> {
  if (!isValidUuid(id)) return null;

  const row = await queryOne<{ id: string }>(`DELETE FROM users WHERE id = $1 RETURNING id`, [id]);
  return row?.id ?? null;
}

/**
 * Updates the caller's role, returning the refreshed row or null when the id is malformed, the role
 * is not one the site offers, or there is no such account. The `updated_at` bounce keeps the row
 * honest even when the role is written to the same value.
 */
export async function updateUserRole(id: string, role: string): Promise<UserRow | null> {
  if (!isValidUuid(id)) return null;
  if (!USER_ROLES.has(role)) return null;

  return queryOne<UserRow>(
    `UPDATE users
        SET role = $2,
            updated_at = now()
      WHERE id = $1
      RETURNING ${USER_COLUMNS}`,
    [id, role],
  );
}

/**
 * Stores the caller's new avatar location, returning the refreshed row or null when the id is
 * malformed or the account no longer exists.
 */
export async function updateUserAvatar(
  id: string,
  avatar: { url: string; fileId: string },
): Promise<UserRow | null> {
  if (!isValidUuid(id)) return null;

  return queryOne<UserRow>(
    `UPDATE users
        SET avatar_url = $2,
            avatar_file_id = $3,
            updated_at = now()
      WHERE id = $1
      RETURNING ${USER_COLUMNS}`,
    [id, avatar.url, avatar.fileId],
  );
}

/**
 * Writes a new password hash for the caller, returning the refreshed row or null when the id is
 * malformed or the account no longer exists. Used both to change an existing password and to add
 * one to a Google/GitHub-only account.
 */
export async function updateUserPassword(id: string, passwordHash: string): Promise<UserRow | null> {
  if (!isValidUuid(id)) return null;

  return queryOne<UserRow>(
    `UPDATE users
        SET password = $2,
            updated_at = now()
      WHERE id = $1
      RETURNING ${USER_COLUMNS}`,
    [id, passwordHash],
  );
}

/**
 * Links a Firebase identity onto an account that already exists under the same email, so someone
 * who signed up with a password can later use Google. `role` is only written when one is supplied:
 * a plain sign-in must never quietly rewrite the role a person picked at registration.
 */
export async function attachFirebaseIdentity(
  userId: string,
  identity: { firebaseUid: string; authProvider: string; role?: string },
): Promise<UserRow | null> {
  if (!isValidUuid(userId)) return null;

  return queryOne<UserRow>(
    `UPDATE users
        SET firebase_uid = $2,
            auth_provider = $3,
            role = COALESCE($4, role),
            updated_at = now()
      WHERE id = $1
      RETURNING ${USER_COLUMNS}`,
    [userId, identity.firebaseUid, identity.authProvider, identity.role ?? null],
  );
}
