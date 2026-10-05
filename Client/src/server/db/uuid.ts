/**
 * Postgres ids are `uuid`, and `gen_random_uuid()` produces the canonical hyphenated form. Validating
 * before interpolating anything into a query keeps a malformed id from reaching the driver as a
 * `uuid` parse error — and it replaces the old `mongoose.isValidObjectId` guard on the session routes.
 *
 * Deliberately not `server-only`: this is a pure string check with no database access, and keeping it
 * importable is what lets `uuid.test.ts` cover it.
 */
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string | undefined | null): boolean {
  return typeof value === "string" && UUID_PATTERN.test(value);
}
