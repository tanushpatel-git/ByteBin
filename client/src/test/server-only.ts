/**
 * Vitest-only stand-in for the `server-only` marker package, which throws when imported outside a
 * React Server Component. It is aliased in `vitest.config.mts` so server modules can be unit-tested;
 * Next still enforces the real guard at build time.
 */
export {};
