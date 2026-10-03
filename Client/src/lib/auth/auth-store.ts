import type { SessionUser } from "@/features/auth/types";

export type AuthSnapshot = { accessToken: string; user: SessionUser } | null;

/**
 * The access token lives here and nowhere else: a module-scoped variable, so a full page reload
 * wipes it and an XSS payload cannot read it back out of localStorage. The refresh token is never
 * in JS at all — it stays in an httpOnly cookie the browser attaches on its own.
 */
let snapshot: AuthSnapshot = null;

const listeners = new Set<(next: AuthSnapshot) => void>();
