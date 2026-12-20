function read(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function readOptional(name: string) {
  return process.env[name] ?? "";
}

/** Positive integer override with a fallback, so a malformed rate-limit value can never zero a guard. */
function readInt(name: string, fallback: number) {
  const raw = process.env[name];
  if (!raw) return fallback;

  const value = Number.parseInt(raw, 10);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

/**
 * Server-only secrets. Importing this module from a client component throws at runtime.
 */
export const serverEnv = {
  get DATABASE_URL() {
    return read("DATABASE_URL");
  },
  get JWT_SECRET() {
    return read("JWT_SECRET");
  },
  get UPSTASH_REDIS_REST_URL() {
    return readOptional("UPSTASH_REDIS_REST_URL");
  },
  get UPSTASH_REDIS_REST_TOKEN() {
    return readOptional("UPSTASH_REDIS_REST_TOKEN");
  },
  /** Comma-separated broker list for the chat-history pipeline (`host:port[,host:port…]`). */
  get KAFKA_BROKERS() {
    return readOptional("KAFKA_BROKERS") || "localhost:9092";
  },
  /** API gateway origin used for server-to-server calls (repo service, etc.). */
  get BACKEND_URL() {
    return readOptional("BACKEND_URL") || readOptional("NEXT_PUBLIC_BACKEND_URL");
  },
  /** Server-only shared key for authenticated repo API routes calling the private repo services. */
  get REPO_SERVICE_API_KEY() {
    return read("REPO_SERVICE_API_KEY");
  },
  /** Standalone email-service origin. */
  get EMAIL_SERVICE_URL() {
    return readOptional("EMAIL_SERVICE_URL") || "http://localhost:8012";
  },
  /** Shared secret for server-to-server calls to email-service. */
  get EMAIL_SERVICE_API_KEY() {
    return readOptional("EMAIL_SERVICE_API_KEY");
  },
  /** ImageKit server-side private key. Uploads are disabled when this is unset. */
  get IMAGEKIT_PRIVATE_KEY() {
    return readOptional("IMAGEKIT_PRIVATE_KEY");
  },
  /** Folder that receives every avatar upload. */
  get IMAGEKIT_AVATAR_FOLDER() {
    return readOptional("IMAGEKIT_AVATAR_FOLDER") || "/bytebin/avatars";
  },
  /** Emergency switch: when `"true"`, every token bucket allows the request unconditionally. */
  get RATE_LIMIT_DISABLED() {
    return readOptional("RATE_LIMIT_DISABLED") === "true";
  },
  /**
   * When `"true"`, a missing shared cache is a hard error instead of a silent per-instance fallback.
   * Set this in production so a misconfigured deploy fails loudly rather than enforcing one budget
   * per replica.
   */
  get RATE_LIMIT_REQUIRE_SHARED_STORE() {
    return readOptional("RATE_LIMIT_REQUIRE_SHARED_STORE") === "true";
  },
  // Token-bucket capacities (requests per window). See `@/server/auth/rate-limit` for the windows.
  get RATE_LIMIT_LOGIN_IP() {
    return readInt("RATE_LIMIT_LOGIN_IP", 10);
  },
  get RATE_LIMIT_LOGIN_EMAIL() {
    return readInt("RATE_LIMIT_LOGIN_EMAIL", 10);
  },
  get RATE_LIMIT_REGISTER_IP() {
    return readInt("RATE_LIMIT_REGISTER_IP", 5);
  },
  get RATE_LIMIT_REGISTER_EMAIL() {
    return readInt("RATE_LIMIT_REGISTER_EMAIL", 5);
  },
  get RATE_LIMIT_REFRESH_IP() {
    return readInt("RATE_LIMIT_REFRESH_IP", 60);
  },
  get RATE_LIMIT_FIREBASE_IP() {
    return readInt("RATE_LIMIT_FIREBASE_IP", 20);
  },
  /** Vercel API token fallback. OIDC (`VERCEL_OIDC_TOKEN`) takes precedence when present. */
  get VERCEL_TOKEN() {
    return readOptional("VERCEL_TOKEN");
  },
  get VERCEL_TEAM_ID() {
    return readOptional("VERCEL_TEAM_ID") || readOptional("VERCEL_ORG_ID");
  },
  get VERCEL_PROJECT_ID() {
    return readOptional("VERCEL_PROJECT_ID");
  },
  /** Sandbox quota guards. Values are clamped by the preview runner before use. */
  get VERCEL_SANDBOX_VCPUS() {
    return readInt("VERCEL_SANDBOX_VCPUS", 1);
  },
  get VERCEL_SANDBOX_TIMEOUT_MS() {
    return readInt("VERCEL_SANDBOX_TIMEOUT_MS", 30 * 60_000);
  },
  get VERCEL_SANDBOX_MAX_PER_USER() {
    return readInt("VERCEL_SANDBOX_MAX_PER_USER", 2);
  },
  get VERCEL_SANDBOX_MAX_ACTIVE() {
    return readInt("VERCEL_SANDBOX_MAX_ACTIVE", 10);
  },
  get VERCEL_SANDBOX_CREATIONS_PER_MONTH() {
    return readInt("VERCEL_SANDBOX_CREATIONS_PER_MONTH", 100);
  },
};

/**
 * Values that are safe to ship to the browser (all `NEXT_PUBLIC_*`).
 */
export const publicEnv = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? "",
  backendUrl: process.env.NEXT_PUBLIC_BACKEND_URL ?? "",
  firebase: {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  },
} as const;

export const isFirebaseClientConfigured = Boolean(
  publicEnv.firebase.apiKey && publicEnv.firebase.authDomain && publicEnv.firebase.projectId && publicEnv.firebase.appId,
);
