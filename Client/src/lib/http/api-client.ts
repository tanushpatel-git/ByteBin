import { getAccessToken, setAuthSnapshot } from "@/lib/auth/auth-store";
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
  headers.set("Content-Type", "application/json");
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
