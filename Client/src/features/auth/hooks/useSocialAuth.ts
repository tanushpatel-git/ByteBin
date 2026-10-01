"use client";

import { useState } from "react";
import { GithubAuthProvider, GoogleAuthProvider, getIdToken, signInWithPopup } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase/client";
import { apiFetch } from "@/lib/http/api-client";
import type { AuthRole, AuthMode, SessionUser, SocialProviderKey } from "../types";

export const SOCIAL_ERRORS: Record<string, string> = {
  firebase_not_configured: "Google and GitHub sign-in need Firebase to be set up on this environment.",
  "auth/popup-closed-by-user": "Sign-in was cancelled. Nothing was changed.",
  "auth/popup-blocked": "Your browser blocked the sign-in window. Allow popups and try again.",
  "auth/cancelled-popup-request": "Another sign-in window is already open.",
  "auth/account-exists-with-different-credential": "That email is already registered with a different sign-in method.",
  "auth/operation-not-allowed": "That provider is disabled in Firebase console settings.",
  "auth/unauthorized-domain": "This domain isn’t authorised in Firebase yet.",
  "auth/network-request-failed": "Network error while reaching the sign-in provider.",
};

export function useSocialAuth(mode: AuthMode, role: AuthRole) {
  const [pending, setPending] = useState<SocialProviderKey | null>(null);
  const [error, setError] = useState("");

  async function signIn(providerKey: SocialProviderKey): Promise<{ success: true; user: SessionUser } | { success: false }> {
    if (pending) return { success: false };

    setPending(providerKey);
    setError("");

    try {
      let idToken: string;

      try {
        const auth = getFirebaseAuth();
        const provider = providerKey === "google" ? new GoogleAuthProvider() : new GithubAuthProvider();
        const credential = await signInWithPopup(auth, provider);
        idToken = await getIdToken(credential.user, true);
      } catch (signInError) {
        const code = (signInError as { code?: string })?.code ?? "firebase_not_configured";
        throw new Error(SOCIAL_ERRORS[code] ?? "Sign-in failed. Please try again.");
      }

      const result = await apiFetch<{ user: SessionUser }>("/api/firebase/session", {
        method: "POST",
        body: JSON.stringify({ idToken, ...(mode === "register" ? { role } : {}) }),
      });

      if (!result.success) {
        setError(result.message);
        return { success: false };
      }

      return { success: true, user: result.user };
    } catch (signInError) {
      setError(signInError instanceof Error ? signInError.message : "Sign-in failed. Please try again.");
      return { success: false };
    } finally {
      setPending(null);
    }
  }

  return { pending, error, signIn };
}