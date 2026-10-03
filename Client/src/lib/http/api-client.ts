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

