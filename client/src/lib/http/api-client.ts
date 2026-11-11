import { getAccessToken, getAuthSnapshot, setAuthSnapshot } from "@/lib/auth/auth-store";
import {
  adoptPeerSnapshot,
  isTokenFresh,
  requestPeerToken,
  withRefreshLock,
} from "@/lib/cross-tab/sync";
import type { SessionUser } from "@/features/auth/types";

export type ApiSuccess<T> = { success: true } & T;
export type ApiFailure = { success: false; message: string };
export type ApiResponse<T = Record<string, never>> = ApiSuccess<T> | ApiFailure;

const REFRESH_ENDPOINT = "/api/auth/refresh";

/** Endpoints where a 401 is a real answer, not an expired access token worth refreshing over. */
const NO_REFRESH_PATHS = new Set(["/api/auth/login", "/api/auth/register", "/api/auth/refresh", "/api/auth/logout"]);
const inFlightRequests = new Map<string, Promise<ApiResponse<unknown>>>();

export function isApiFailure(response: ApiResponse): response is ApiFailure {
  return !response.success;
}

export function apiFetch<T>(path: string, init?: RequestInit): Promise<ApiResponse<T>> {
  const key = requestDedupeKey(path, init);
  if (!key) return performApiFetch<T>(path, init);

  const existing = inFlightRequests.get(key);
  if (existing) return existing as Promise<ApiResponse<T>>;

  const requestPromise = performApiFetch<T>(path, init);
  inFlightRequests.set(key, requestPromise as Promise<ApiResponse<unknown>>);
  void requestPromise.finally(() => {
    if (inFlightRequests.get(key) === requestPromise) inFlightRequests.delete(key);
  });
  return requestPromise;
}

/**
 * Makes identical requests share one network operation while it is pending. The key includes the
 * user token, request body, and fetch options so a different user or operation never shares a reply.
 * Streaming bodies and caller-abortable requests are excluded because they cannot safely be replayed.
 */
function requestDedupeKey(path: string, init?: RequestInit): string | null {
  if (init?.signal) return null;

  let body: string | null = "";
  if (typeof init?.body === "string") body = init.body;
  else if (init?.body instanceof URLSearchParams) body = init.body.toString();
  else if (init?.body != null) return null;

  const headers = Array.from(new Headers(init?.headers).entries()).sort(([left], [right]) => left.localeCompare(right));
  return JSON.stringify({
    path,
    method: (init?.method ?? "GET").toUpperCase(),
    body,
    token: getAccessToken(),
    headers,
    cache: init?.cache,
    credentials: init?.credentials,
    mode: init?.mode,
    redirect: init?.redirect,
  });
}

async function performApiFetch<T>(path: string, init?: RequestInit): Promise<ApiResponse<T>> {
  try {
    const rejectedToken = getAccessToken();
    const first = await request(path, init, rejectedToken);

    if (first.status !== 401 || NO_REFRESH_PATHS.has(path)) return await parse<T>(first);

    const accessToken = await refreshAccessToken(rejectedToken);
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
 * One in-flight refresh shared by every caller in this tab. Without this, three parallel requests
 * hitting 401 would each rotate the refresh token and two of them would race each other into a
 * false reuse-detection logout.
 */
let inFlight: Promise<string | null> | null = null;

function refreshAccessToken(rejectedToken: string | null): Promise<string | null> {
  if (!inFlight) {
    inFlight = performRefreshWithCoordination(rejectedToken).finally(() => {
      inFlight = null;
    });
  }

  return inFlight;
}

/**
 * Cross-tab coordination around the refresh cookie. A sibling tab that already refreshed answers
 * with its access token, so this tab can adopt it instead of rotating the cookie again. When no
 * peer can help, Web Locks serialize the refresh so two tabs never race the rotation.
 */
async function performRefreshWithCoordination(rejectedToken: string | null): Promise<string | null> {
  const peer = await requestPeerToken(rejectedToken);
  if (peer) {
    adoptPeerSnapshot(peer);
    return peer.accessToken;
  }

  return withRefreshLock(async () => {
    // The tab that held the lock before us may have refreshed and broadcast while we waited.
    const current = getAuthSnapshot();
    if (current && current.accessToken !== rejectedToken && isTokenFresh(current.accessToken)) {
      return current.accessToken;
    }

    const latePeer = await requestPeerToken(rejectedToken);
    if (latePeer) {
      adoptPeerSnapshot(latePeer);
      return latePeer.accessToken;
    }

    return performRefresh();
  });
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

      // Only an explicit session-ending answer (401) may clear the snapshot. A 5xx or a malformed
      // body is transient, and broadcasting null would sign every other tab out with it.
      if (response.status === 401) setAuthSnapshot(null);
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
  // A client-side remount can inherit a snapshot that is still valid; do not rotate the cookie for
  // it. A full reload starts from null and either adopts a sibling tab's token or refreshes.
  const existing = getAuthSnapshot();
  if (existing && isTokenFresh(existing.accessToken)) return existing.user;

  const accessToken = await refreshAccessToken(existing?.accessToken ?? null);
  if (!accessToken) return null;

  // /api/auth/refresh already validates the cookie, reloads the account, and writes its user into
  // this snapshot. Avoid a second network trip to /api/auth/me before the navbar can render.
  const snapshot = getAuthSnapshot();
  return snapshot?.accessToken === accessToken ? snapshot.user : null;
}
