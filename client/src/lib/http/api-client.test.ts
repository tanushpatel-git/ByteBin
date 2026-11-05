import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiFetch, bootstrapSession } from "./api-client";
import { getAccessToken, setAuthSnapshot } from "../auth/auth-store";

const USER = { id: "u1", name: "Tanu", email: "t@example.com", role: "admin", navyCode: "", merchantCode: "abc", avatarUrl: "", hasPassword: true };

function mockResponse(payload: unknown, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => payload } as unknown as Response;
}

function headersOf(call: unknown[]) {
  return new Headers((call[1] as RequestInit).headers);
}

beforeEach(() => setAuthSnapshot(null));
afterEach(() => vi.restoreAllMocks());

describe("apiFetch", () => {
  it("returns the parsed payload on success", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(mockResponse({ success: true, user: USER })));

    const result = await apiFetch<{ user: typeof USER }>("/api/auth/login", { method: "POST" });

    expect(result.success).toBe(true);
  });

  it("sends a JSON content type header", async () => {
    const fetchMock = vi.fn().mockResolvedValue(mockResponse({ success: true }));
    vi.stubGlobal("fetch", fetchMock);

    await apiFetch("/api/auth/me");

    expect(headersOf(fetchMock.mock.calls[0]).get("Content-Type")).toBe("application/json");
  });

  it("leaves the content type unset for FormData uploads", async () => {
    const fetchMock = vi.fn().mockResolvedValue(mockResponse({ success: true }));
    vi.stubGlobal("fetch", fetchMock);

    const body = new FormData();
    body.append("file", new Blob(["avatar"], { type: "image/png" }), "avatar.png");

    await apiFetch("/api/profile/avatar", { method: "POST", body });

    expect(headersOf(fetchMock.mock.calls[0]).get("Content-Type")).toBeNull();
  });

  it("sends the in-memory access token as a bearer header", async () => {
    setAuthSnapshot({ accessToken: "access-123", user: USER });
    const fetchMock = vi.fn().mockResolvedValue(mockResponse({ success: true }));
    vi.stubGlobal("fetch", fetchMock);

    await apiFetch("/api/blogs");

    expect(headersOf(fetchMock.mock.calls[0]).get("Authorization")).toBe("Bearer access-123");
  });

  it("omits the authorization header when there is no session", async () => {
    const fetchMock = vi.fn().mockResolvedValue(mockResponse({ success: true }));
    vi.stubGlobal("fetch", fetchMock);

    await apiFetch("/api/blogs");

    expect(headersOf(fetchMock.mock.calls[0]).get("Authorization")).toBeNull();
  });

  it("falls back to a friendly message when the body is not JSON", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200, json: () => Promise.reject(new Error("bad")) }));

    const result = await apiFetch<never>("/api/blogs");

    expect(result).toEqual({ success: false, message: "Something went wrong. Please try again." });
  });

  it("reports a network failure instead of throwing", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

    const result = await apiFetch<never>("/api/blogs");

    expect(result.success).toBe(false);
    expect((result as { message: string }).message).toMatch(/couldn’t reach the server/i);
  });
});

describe("apiFetch token refresh", () => {
  it("exchanges the cookie for a new access token and replays the failed request", async () => {
    setAuthSnapshot({ accessToken: "stale", user: USER });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(mockResponse({ success: false, message: "Not authenticated" }, 401))
      .mockResolvedValueOnce(mockResponse({ success: true, accessToken: "fresh", user: USER }))
      .mockResolvedValueOnce(mockResponse({ success: true, user: USER }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await apiFetch<{ user: typeof USER }>("/api/blogs");

    expect(result.success).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1][0]).toBe("/api/auth/refresh");
    expect(fetchMock.mock.calls[2][0]).toBe("/api/blogs");
    expect(headersOf(fetchMock.mock.calls[2]).get("Authorization")).toBe("Bearer fresh");
    expect(getAccessToken()).toBe("fresh");
  });

  it("shares a single refresh between requests that fail at the same time", async () => {
    setAuthSnapshot({ accessToken: "stale", user: USER });

    const fetchMock = vi.fn().mockImplementation((path: string) => {
      if (path === "/api/auth/refresh") return Promise.resolve(mockResponse({ success: true, accessToken: "fresh", user: USER }));
      if (getAccessToken() === "fresh") return Promise.resolve(mockResponse({ success: true, data: path }));
      return Promise.resolve(mockResponse({ success: false, message: "Not authenticated" }, 401));
    });
    vi.stubGlobal("fetch", fetchMock);

    const results = await Promise.all([apiFetch("/api/a"), apiFetch("/api/b"), apiFetch("/api/c")]);

    expect(results.every((result) => result.success)).toBe(true);
    expect(fetchMock.mock.calls.filter(([path]) => path === "/api/auth/refresh")).toHaveLength(1);
  });

  it("does not try to refresh a failed login", async () => {
    const fetchMock = vi.fn().mockResolvedValue(mockResponse({ success: false, message: "Invalid credentials" }, 401));
    vi.stubGlobal("fetch", fetchMock);

    const result = await apiFetch("/api/auth/login", { method: "POST" });

    expect(result.success).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("retries only once when the new access token is also rejected", async () => {
    setAuthSnapshot({ accessToken: "stale", user: USER });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(mockResponse({ success: false }, 401))
      .mockResolvedValueOnce(mockResponse({ success: true, accessToken: "fresh", user: USER }))
      .mockResolvedValueOnce(mockResponse({ success: false, message: "Still not authenticated" }, 401));
    vi.stubGlobal("fetch", fetchMock);

    const result = await apiFetch("/api/blogs");

    expect(result.success).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("drops the session when the refresh cookie is gone", async () => {
    setAuthSnapshot({ accessToken: "stale", user: USER });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(mockResponse({ success: false }, 401))
      .mockResolvedValueOnce(mockResponse({ success: false, message: "No active session." }, 401));
    vi.stubGlobal("fetch", fetchMock);

    const result = await apiFetch("/api/blogs");

    expect(result.success).toBe(false);
    expect(getAccessToken()).toBeNull();
  });

  it("retries once when the server reports a concurrent refresh", async () => {
    setAuthSnapshot({ accessToken: "stale", user: USER });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(mockResponse({ success: false }, 401))
      .mockResolvedValueOnce(mockResponse({ success: false, message: "Refreshing session.", code: "refresh_retry" }, 409))
      .mockResolvedValueOnce(mockResponse({ success: true, accessToken: "fresh", user: USER }))
      .mockResolvedValueOnce(mockResponse({ success: true, user: USER }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await apiFetch("/api/blogs");

    expect(result.success).toBe(true);
    expect(getAccessToken()).toBe("fresh");
    expect(headersOf(fetchMock.mock.calls[3]).get("Authorization")).toBe("Bearer fresh");
  });

  it("gives up instead of looping when the server keeps reporting a concurrent refresh", async () => {
    setAuthSnapshot({ accessToken: "stale", user: USER });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(mockResponse({ success: false }, 401))
      .mockResolvedValue(mockResponse({ success: false, code: "refresh_retry" }, 409));
    vi.stubGlobal("fetch", fetchMock);

    const result = await apiFetch("/api/blogs");

    expect(result.success).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("keeps the session when a refresh is rate limited", async () => {
    setAuthSnapshot({ accessToken: "stale", user: USER });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(mockResponse({ success: false }, 401))
      .mockResolvedValueOnce(mockResponse({ success: false, message: "Too many attempts.", code: "rate_limited" }, 429))
      .mockResolvedValueOnce(mockResponse({ success: false, message: "Not authenticated" }, 401));
    vi.stubGlobal("fetch", fetchMock);

    const result = await apiFetch("/api/blogs");

    expect(result.success).toBe(false);
    expect(getAccessToken()).toBe("stale");
  });
});

describe("bootstrapSession", () => {
  it("refreshes first and answers from the snapshot that refresh returned", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(mockResponse({ success: true, accessToken: "fresh", user: USER }));
    vi.stubGlobal("fetch", fetchMock);

    const user = await bootstrapSession();

    // The refresh payload already carries the user, so bootstrapping must not spend a second trip.
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/auth/refresh");
    expect(user?.id).toBe("u1");
  });

  it("stays anonymous when there is no refresh cookie", async () => {
    const fetchMock = vi.fn().mockResolvedValue(mockResponse({ success: false, message: "No active session." }, 401));
    vi.stubGlobal("fetch", fetchMock);

    expect(await bootstrapSession()).toBeNull();
    expect(getAccessToken()).toBeNull();
  });
});