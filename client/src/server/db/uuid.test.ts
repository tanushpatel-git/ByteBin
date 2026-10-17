import { describe, expect, it } from "vitest";
import { isValidUuid } from "./uuid";

/**
 * `revokeSession` and `findUserById` take ids that ultimately came from a client. Postgres rejects a
 * malformed value with a cast error, which a route would surface as a 500, so both guard first.
 * These are the shapes `gen_random_uuid()` actually emits.
 */
describe("isValidUuid", () => {
  it("accepts a uuid from the database", () => {
    expect(isValidUuid("01bec2d6-abd4-4dbb-9194-6796b949f6c5")).toBe(true);
  });

  it("is case-insensitive, since Postgres and the driver both normalise to lowercase", () => {
    expect(isValidUuid("01BEC2D6-ABD4-4DBB-9194-6796B949F6C5")).toBe(true);
  });

  it("rejects a Mongo ObjectId left over from the pre-Postgres schema", () => {
    expect(isValidUuid("65f1c2a9b4d1e8f0a3c5d7e2")).toBe(false);
  });

  it("rejects an empty or missing id instead of letting it reach the query", () => {
    expect(isValidUuid("")).toBe(false);
    expect(isValidUuid(undefined)).toBe(false);
    expect(isValidUuid(null)).toBe(false);
  });

  it("rejects near-misses that a looser check would wave through", () => {
    expect(isValidUuid("not-a-uuid")).toBe(false);
    expect(isValidUuid("01bec2d6-abd4-4dbb-9194-6796b949f6c")).toBe(false); // too short
    expect(isValidUuid("01bec2d6-abd4-4dbb-9194-6796b949f6c55")).toBe(false); // too long
    expect(isValidUuid("01bec2d6-abd4-4dbb-9194-6796b949f6g5")).toBe(false); // not hex
  });

  it("rejects a uuid with a stray prefix, which would otherwise reach Postgres and throw", () => {
    expect(isValidUuid("Bearer 01bec2d6-abd4-4dbb-9194-6796b949f6c5")).toBe(false);
  });
});
