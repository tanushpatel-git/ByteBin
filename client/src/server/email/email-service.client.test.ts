import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isEmailConfigured, sendWelcomeEmail } from "./email-service.client";

const ENV_KEYS = ["EMAIL_SERVICE_URL", "EMAIL_SERVICE_API_KEY"] as const;
const saved: Record<string, string | undefined> = {};
const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);

  for (const key of ENV_KEYS) {
    saved[key] = process.env[key];
    delete process.env[key];
  }
});

afterEach(() => {
  vi.unstubAllGlobals();

  for (const key of ENV_KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

describe("sendWelcomeEmail", () => {
  it("skips without the shared service key", async () => {
    expect(isEmailConfigured()).toBe(false);

    const result = await sendWelcomeEmail({ userId: "user_1", to: "ada@example.com", name: "Ada" });

    expect(result).toMatchObject({ sent: false, skipped: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("posts the welcome request to the standalone email service", async () => {
    process.env.EMAIL_SERVICE_URL = "http://email-service:8012/";
    process.env.EMAIL_SERVICE_API_KEY = "shared-secret";
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ success: true, id: "email_123" }), {
        status: 202,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const result = await sendWelcomeEmail({ userId: "user_1", to: "ada@example.com", name: "Ada Lovelace" });

    expect(result).toEqual({ sent: true, id: "email_123" });
    expect(fetchMock).toHaveBeenCalledWith(
      "http://email-service:8012/api/email/welcome",
      expect.objectContaining({
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-internal-api-key": "shared-secret",
        },
        body: JSON.stringify({ userId: "user_1", to: "ada@example.com", name: "Ada Lovelace" }),
        signal: expect.any(AbortSignal),
      }),
    );
  });

  it("surfaces a rejected email service response", async () => {
    process.env.EMAIL_SERVICE_API_KEY = "shared-secret";
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ success: false, message: "Email service is not configured." }), {
        status: 503,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await expect(sendWelcomeEmail({ userId: "user_1", to: "ada@example.com", name: "Ada" })).rejects.toThrow(
      "Email service is not configured.",
    );
  });
});
