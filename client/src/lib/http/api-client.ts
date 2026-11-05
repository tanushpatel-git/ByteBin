import { getAccessToken, getAuthSnapshot, setAuthSnapshot } from "@/lib/auth/auth-store";
import type { SessionUser } from "@/features/auth/types";

export type ApiSuccess<T> = { success: true } & T;
export type ApiFailure = { success: false; message: string };
export type ApiResponse<T = Record<string, never>> = ApiSuccess<T> | ApiFailure;

const REFRESH_ENDPOINT = "/api/auth/refresh";

/** Endpoints where a 401 is a real answer, not an expired access token worth refreshing over. */
const NO_REFRESH_PATHS = new Set(["/api/auth/login", "/api/auth/register", "/api/auth/refresh", "/api/auth/logout"]);

export function isApiFailure(response: ApiResponse): response is ApiFailure {
  return !response.success;
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<ApiResponse<T>> {
  try {
    const first = await request(path, init, getAccessToken());

    if (first.status !== 401 || NO_REFRESH_PATHS.has(path)) return await parse<T>(first);

    const accessToken = await refreshAccessToken();
    if (!accessToken) {
      return { success: false, message: "Your session has ended. Please sign in again." };
    }

    return await parse<T>(await request(path, init, accessToken));
  } catch {
    return { success: false, message: "We couldn’t reach the server. Check your connection and try again." };
  }
}

function request(path: string, init: RequestInit | undefined, accessToken: string | null): Promise<Response> {
  const headers = new Headers(init?.headers);
  const isFormData = typeof FormData !== "undefined" && init?.body instanceof FormData;
  if (!isFormData) headers.set("Content-Type", "application/json");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);

  return fetch(path, {
    ...init,
    headers,
    // Same-origin by default; the refresh cookie has to ride along on /api/auth/refresh.
    credentials: "same-origin",
  });
}

async function parse<T>(response: Response): Promise<ApiResponse<T>> {
  const payload = (await response.json().catch(() => null)) as ApiResponse<T> | null;
  if (!payload) return { success: false, message: "Something went wrong. Please try again." };

  return payload;
}

/**
 * One in-flight refresh shared by every caller. Without this, three parallel requests hitting 401
 * would each rotate the refresh token and two of them would race each other into a false
 * reuse-detection logout.
 */
let inFlight: Promise<string | null> | null = null;

function refreshAccessToken(): Promise<string | null> {
  if (!inFlight) {
    inFlight = performRefresh().finally(() => {
      inFlight = null;
    });
  }

  return inFlight;
}

type RefreshPayload =
  | { success: true; accessToken: string; user: SessionUser }
  | { success: false; message: string; code?: string };

async function performRefresh(attempt = 0): Promise<string | null> {
  try {
    const response = await fetch(REFRESH_ENDPOINT, { method: "POST", credentials: "same-origin" });
    const payload = (await response.json().catch(() => null)) as RefreshPayload | null;

    if (!payload?.success) {
      // Two refreshes slipped past the single-flight guard (another tab, say). The cookie now holds
      // the replacement token, so one more attempt lands on a fresh one instead of failing the user.
      if (payload?.code === "refresh_retry" && attempt < 1) return await performRefresh(attempt + 1);

      // Throttled, not rejected. Keep the current token so a later request can retry the refresh
      // instead of forcing a sign-out for what is only a transient 429.
      if (payload?.code === "rate_limited") return getAccessToken();

      setAuthSnapshot(null);
      return null;
    }

    setAuthSnapshot({ accessToken: payload.accessToken, user: payload.user });
    return payload.accessToken;
  } catch {
    // Offline: keep whatever token we had so a transient network blip does not log anyone out.
    return getAccessToken();
  }
}

/** Re-establish the session after a page reload from the user returned by the server refresh. */
export async function bootstrapSession(): Promise<SessionUser | null> {
  const accessToken = await refreshAccessToken();
  if (!accessToken) return null;

  // /api/auth/refresh already validates the cookie, reloads the account, and writes its user into
  // this snapshot. Avoid a second network trip to /api/auth/me before the navbar can render.
  const snapshot = getAuthSnapshot();
  return snapshot?.accessToken === accessToken ? snapshot.user : null;
}
