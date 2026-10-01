export type ApiSuccess<T> = { success: true } & T;
export type ApiFailure = { success: false; message: string };
export type ApiResponse<T = Record<string, never>> = ApiSuccess<T> | ApiFailure;

export function isApiFailure(response: ApiResponse): response is ApiFailure {
  return !response.success;
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<ApiResponse<T>> {
  try {
    const response = await fetch(path, {
      ...init,
      headers: { "Content-Type": "application/json", ...init?.headers },
    });

    const payload = (await response.json().catch(() => null)) as ApiResponse<T> | null;
    if (!payload) return { success: false, message: "Something went wrong. Please try again." };

    return payload;
  } catch {
    return { success: false, message: "We couldn’t reach the server. Check your connection and try again." };
  }
}
