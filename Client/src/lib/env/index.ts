function read(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function readOptional(name: string) {
  return process.env[name] ?? "";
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
