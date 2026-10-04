"use client";

import { useState } from "react";
import { GithubAuthProvider, GoogleAuthProvider, getIdToken, signInWithPopup } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase/client";
import { useAppDispatch } from "@/lib/store/hooks";
import { signInWithIdTokenThunk } from "@/lib/store/auth-slice";
import { SOCIAL_ERRORS } from "../lib/messages";
import type { AuthRole, AuthMode, SessionUser, SocialProviderKey } from "../types";

export function useSocialAuth(mode: AuthMode, role: AuthRole) {
  const [pending, setPending] = useState<SocialProviderKey | null>(null);
  const [error, setError] = useState("");
  const dispatch = useAppDispatch();

  async function signIn(providerKey: SocialProviderKey): Promise<{ success: true; user: SessionUser } | { success: false }> {
    if (pending) return { success: false };

    setPending(providerKey);
    setError("");

    try {
      let idToken: string;

      try {
        const firebaseAuth = getFirebaseAuth();
        const provider = providerKey === "google" ? new GoogleAuthProvider() : new GithubAuthProvider();
        const credential = await signInWithPopup(firebaseAuth, provider);
        idToken = await getIdToken(credential.user, true);
      } catch (signInError) {
        const code = (signInError as { code?: string })?.code ?? "firebase_not_configured";
        throw new Error(SOCIAL_ERRORS[code] ?? "Sign-in failed. Please try again.");
      }

      const result = await dispatch(
        signInWithIdTokenThunk({ idToken, ...(mode === "register" ? { role } : {}) }),
      ).unwrap();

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
