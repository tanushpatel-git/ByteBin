"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { apiFetch, bootstrapSession } from "@/lib/http/api-client";
import { setAuthSnapshot, subscribeToAuth, type AuthSnapshot } from "@/lib/auth/auth-store";
import type { AuthRole, SessionUser } from "../types";

export type AuthStatus = "loading" | "authenticated" | "anonymous";

export type Credentials = { email: string; password: string };
export type Registration = Credentials & { name: string; role: AuthRole };

export type AuthResult = { success: true; user: SessionUser } | { success: false; message: string };

type AuthContextValue = {
  user: SessionUser | null;
  accessToken: string | null;
  status: AuthStatus;
  signIn: (credentials: Credentials) => Promise<AuthResult>;
  signUp: (registration: Registration) => Promise<AuthResult>;
  signInWithIdToken: (idToken: string, role?: AuthRole) => Promise<AuthResult>;
  signOut: (scope?: "current" | "all") => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<AuthSnapshot>(null);
  const [ready, setReady] = useState(false);

  // The token store is the single source of truth; the context mirrors it so React re-renders.
  useEffect(() => subscribeToAuth(setSnapshot), []);

  useEffect(() => {
    let active = true;

    bootstrapSession().finally(() => {
      if (active) setReady(true);
    });

    return () => {
      active = false;
    };
  }, []);

  const status: AuthStatus = !ready ? "loading" : snapshot ? "authenticated" : "anonymous";

  const adopt = useCallback((user: SessionUser, accessToken: string) => {
    setAuthSnapshot({ accessToken, user });
    return { success: true, user } as AuthResult;
  }, []);

  const signIn = useCallback(
    async ({ email, password }: Credentials): Promise<AuthResult> => {
      const result = await apiFetch<{ accessToken: string; user: SessionUser }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), password }),
      });

      if (!result.success) return { success: false, message: result.message };

      return adopt(result.user, result.accessToken);
    },
    [adopt],
  );

  const signUp = useCallback(
    async ({ name, email, password, role }: Registration): Promise<AuthResult> => {
      const result = await apiFetch<{ accessToken: string; user: SessionUser }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ name: name.trim(), email: email.trim(), password, role }),
      });

      if (!result.success) return { success: false, message: result.message };

      return adopt(result.user, result.accessToken);
    },
    [adopt],
  );

  const signInWithIdToken = useCallback(
    async (idToken: string, role?: AuthRole): Promise<AuthResult> => {
      const result = await apiFetch<{ accessToken: string; user: SessionUser }>("/api/firebase/session", {
        method: "POST",
        body: JSON.stringify({ idToken, ...(role ? { role } : {}) }),
      });

      if (!result.success) return { success: false, message: result.message };

      return adopt(result.user, result.accessToken);
    },
    [adopt],
  );

  const signOut = useCallback(async (scope: "current" | "all" = "current") => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST", body: JSON.stringify({ scope }) });
    } finally {
      // Drop the access token even if the network call failed; the cookie is cleared server-side.
      setAuthSnapshot(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: snapshot?.user ?? null,
      accessToken: snapshot?.accessToken ?? null,
      status,
      signIn,
      signUp,
      signInWithIdToken,
      signOut,
    }),
    [snapshot, status, signIn, signUp, signInWithIdToken, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");

  return context;
}