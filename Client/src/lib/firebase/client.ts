import { FirebaseApp, getApp, getApps, initializeApp } from "firebase/app";
import { Auth, getAuth } from "firebase/auth";
import { isFirebaseClientConfigured, publicEnv } from "@/lib/env";

let cachedAuth: Auth | null = null;

export function getFirebaseAuth(): Auth {
  if (cachedAuth) return cachedAuth;

  if (!isFirebaseClientConfigured) {
    throw new Error("Firebase client config is missing. Check NEXT_PUBLIC_FIREBASE_* env variables.");
  }

  const app: FirebaseApp = getApps().length ? getApp() : initializeApp(publicEnv.firebase);
  cachedAuth = getAuth(app);
  return cachedAuth;
}

export { isFirebaseClientConfigured };
