import { afterEach, describe, expect, it, vi } from "vitest";
import { apiFetch } from "./api-client";

function mockResponse(payload: unknown, ok = true) {
  return {
    ok,
    json: async () => payload,
  } as unknown as Response;
}

afterEach(() => vi.restoreAllMocks());

describe("apiFetch", () => {
  it("returns the parsed payload on success", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(mockResponse({ success: true, user: { id: "1" } })));

    const result = await apiFetch<{ user: { id: string } }>("/api/auth/login", { method: "POST" });

    expect(result.success).toBe(true);
  });

  it("sends a JSON content type header", async () => {
    const fetchMock = vi.fn().mockResolvedValue(mockResponse({ success: true }));
    vi.stubGlobal("fetch", fetchMock);

    await apiFetch("/api/me");

    expect(fetchMock.mock.calls[0][1].headers).toMatchObject({ "Content-Type": "application/json" });
  });

  it("falls back to a friendly message when the body is not JSON", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => Promise.reject(new Error("bad json")) }));

    const result = await apiFetch<never>("/api/me");

    expect(result).toEqual({ success: false, message: "Something went wrong. Please try again." });
  });

  it("reports a network failure instead of throwing", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

    const result = await apiFetch<never>("/api/me");

    expect(result.success).toBe(false);
    expect((result as { message: string }).message).toMatch(/couldn’t reach the server/i);
  });
});
