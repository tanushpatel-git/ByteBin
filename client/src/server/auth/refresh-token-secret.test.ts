import { describe, expect, it } from "vitest";
import { generateRefreshToken, hashRefreshToken } from "./refresh-token-secret";

describe("refresh token secrets", () => {
  it("generates an unguessable, url-safe token", () => {
    const token = generateRefreshToken();

    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(token.length).toBeGreaterThanOrEqual(64);
  });

  it("never repeats a token", () => {
    const tokens = new Set(Array.from({ length: 500 }, generateRefreshToken));

    expect(tokens.size).toBe(500);
  });

  it("stores only a hash, never the token itself", () => {
    const token = generateRefreshToken();
    const hash = hashRefreshToken(token);

    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hash).not.toContain(token);
  });

  it("hashes deterministically so the record can be found by lookup", () => {
    expect(hashRefreshToken("same-token")).toBe(hashRefreshToken("same-token"));
    expect(hashRefreshToken("same-token")).not.toBe(hashRefreshToken("other-token"));
  });
});