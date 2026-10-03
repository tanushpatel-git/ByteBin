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
